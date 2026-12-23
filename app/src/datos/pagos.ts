import { ErrorContable } from '../dominio/contabilidad'
import { MONTO_MAXIMO } from '../dominio/dinero'
import { diaEnMes, hoy, mesDe, sumarMeses, type Mes } from '../dominio/fechas'
import { clavePago } from '../dominio/plan'
import { PRINCIPAL, type PagoFijo } from '../dominio/tipos'
import { anotar, bd, enTransaccion } from './bd'
import { insertar } from './movimientos'

export type DatosPago = Pick<PagoFijo, 'nombre' | 'monto' | 'dia' | 'categoria' | 'metodo'>

/** Si el día de este mes ya pasó, el pago empieza a contar el mes que viene. */
export const primerMes = (dia: number, h = hoy()): Mes => (diaEnMes(mesDe(h), dia) < h ? sumarMeses(mesDe(h), 1) : mesDe(h))

export function guardarPago(d: DatosPago, id?: string): Promise<string> {
  return enTransaccion(async () => {
    if (!d.nombre.trim()) throw new ErrorContable('Escribe el nombre del pago.')
    if (!Number.isSafeInteger(d.monto) || d.monto <= 0 || d.monto > MONTO_MAXIMO) throw new ErrorContable('Escribe un monto mayor que cero.')
    if (!Number.isInteger(d.dia) || d.dia < 1 || d.dia > 31) throw new ErrorContable('El día debe estar entre 1 y 31.')
    const antes = id ? await bd.pagos.get(id) : undefined
    const pago: PagoFijo = {
      ...d, nombre: d.nombre.trim(), id: antes?.id ?? crypto.randomUUID(),
      desde: antes?.desde ?? primerMes(d.dia), creado: antes?.creado ?? new Date().toISOString(),
    }
    await bd.pagos.put(pago)
    await anotar(pago.id, `Gasto fijo ${antes ? 'editado' : 'creado'}: ${pago.nombre}`, antes, pago)
    return pago.id
  })
}

/** Los gastos ya registrados se quedan: solo deja de repetirse. */
export function eliminarPago(id: string, eliminar = true): Promise<void> {
  return enTransaccion(async () => {
    const p = await bd.pagos.get(id)
    if (!p || !!p.eliminado === eliminar) return
    const { eliminado: _, ...vivo } = p
    await bd.pagos.put(eliminar ? { ...p, eliminado: new Date().toISOString() } : vivo)
    await anotar(id, `Gasto fijo ${eliminar ? 'eliminado' : 'recuperado'}: ${p.nombre}`)
  })
}

/** "Ya lo pagué": crea el gasto de ese mes. No se puede pagar dos veces. */
export function pagar(id: string, mes: Mes = mesDe(hoy())): Promise<string> {
  return enTransaccion(async () => {
    const p = await bd.pagos.get(id)
    if (!p || p.eliminado) throw new ErrorContable('Ese pago ya no existe.')
    const pagoId = clavePago(id, mes)
    if (await bd.movimientos.filter((m) => m.pagoId === pagoId && !m.eliminado).count()) throw new ErrorContable('Ese pago ya estaba registrado.')
    return insertar({ tipo: 'gasto', monto: p.monto, fecha: hoy(), descripcion: p.nombre, categoria: p.categoria, tipoGasto: 'Fijo', metodo: p.metodo, origen: PRINCIPAL, pagoId })
  })
}
