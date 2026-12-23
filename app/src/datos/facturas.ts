import { ErrorContable } from '../dominio/contabilidad'
import { hoy } from '../dominio/fechas'
import type { Factura, FacturaRecibida } from '../dominio/factura'
import type { GastoDeRecibo } from '../dominio/recibo'
import { nombreCategoria } from '../dominio/tipos'
import { anotar, bd, enTransaccion } from './bd'
import { crearMovimiento } from './movimientos'

/** Guarda la factura como borrador. Todavía no toca el balance. */
export function recibirFactura(f: FacturaRecibida): Promise<string> {
  return enTransaccion(async () => {
    // Misma factura si repite su identificador, o si coinciden NCF y total (la leíste dos veces en la PC).
    const repetida = (await bd.facturas.get(f.id)) ?? (f.ncf ? await bd.facturas.filter((x) => x.ncf === f.ncf && x.totalCentavos === f.totalCentavos).first() : undefined)
    if (repetida?.estado === 'registrada') throw new ErrorContable('Esta factura ya está registrada.')
    if (repetida) {
      await bd.facturas.update(repetida.id, { estado: 'pendiente' })
      return repetida.id
    }
    const nueva: Factura = { ...f, recibida: new Date().toISOString(), estado: 'pendiente' }
    await bd.facturas.add(nueva)
    await anotar(f.id, `Factura recibida: ${f.comercio}`, undefined, { monto: f.totalCentavos })
    return f.id
  })
}

export function descartarFactura(id: string): Promise<void> {
  return enTransaccion(async () => {
    const f = await bd.facturas.get(id)
    if (f?.estado !== 'pendiente') return
    await bd.facturas.update(id, { estado: 'descartada' })
    await anotar(id, `Factura descartada: ${f.comercio}`)
  })
}

export interface GastoDeFactura { categoria: string; monto: number; detalle: string }

/** Junta las líneas que tienen la misma categoría. */
export function agruparLineas(f: FacturaRecibida, categorias: string[]): GastoDeFactura[] {
  const grupos = new Map<string, GastoDeFactura>()
  f.lineas.forEach((l, i) => {
    const categoria = categorias[i] ?? 'Otros'
    const g = grupos.get(categoria) ?? { categoria, monto: 0, detalle: '' }
    g.monto += l.totalCentavos
    g.detalle += (g.detalle ? ', ' : '') + l.descripcion
    grupos.set(categoria, g)
  })
  return [...grupos.values()].sort((a, b) => b.monto - a.monto)
}

export function registrarFactura(id: string, gastos: GastoDeFactura[], metodo: string): Promise<string[]> {
  return enTransaccion(async () => {
    const f = await bd.facturas.get(id)
    if (!f) throw new ErrorContable('Esa factura ya no existe.')
    if (f.estado === 'registrada') throw new ErrorContable('Esta factura ya está registrada.')
    if (gastos.reduce((s, g) => s + g.monto, 0) !== f.totalCentavos) throw new ErrorContable('Los gastos no suman el total de la factura.')
    if (gastos.some((g) => g.monto <= 0)) throw new ErrorContable('Un descuento quedó solo en su categoría. Ponlo junto al producto descontado.')
    const ids: string[] = []
    for (const g of gastos) {
      ids.push(await crearMovimiento({
        tipo: 'gasto', monto: g.monto, fecha: f.fecha > hoy() ? hoy() : f.fecha, descripcion: f.comercio,
        categoria: g.categoria, tipoGasto: 'Variable', metodo, notas: g.detalle.slice(0, 500), facturaId: id,
      }))
    }
    await bd.facturas.update(id, { estado: 'registrada' })
    return ids
  })
}

/** Guarda lo leído de una foto: un gasto por categoría. Se guardan todos o ninguno. */
export function registrarRecibo(gastos: GastoDeRecibo[], d: { comercio: string; fecha: string; metodo: string; ncf?: string }): Promise<string[]> {
  return enTransaccion(async () => {
    const ids: string[] = []
    for (const { categoria, monto, productos } of gastos) {
      ids.push(await crearMovimiento({
        tipo: 'gasto', monto, fecha: d.fecha, descripcion: d.comercio.trim() || nombreCategoria(categoria), categoria, tipoGasto: 'Variable', metodo: d.metodo,
        ...(d.ncf && { notas: `NCF ${d.ncf}` }), ...(productos?.length && { productos }),
      }))
    }
    return ids
  })
}
