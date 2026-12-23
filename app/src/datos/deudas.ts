import { ErrorContable } from '../dominio/contabilidad'
import { MONTO_MAXIMO } from '../dominio/dinero'
import { hoy } from '../dominio/fechas'
import { abonado } from '../dominio/plan'
import { PRINCIPAL, type Deuda } from '../dominio/tipos'
import { anotar, bd, enTransaccion } from './bd'
import { insertar } from './movimientos'

export type DatosDeuda = Pick<Deuda, 'nombre' | 'nota' | 'lado' | 'total'>

/**
 * @param mueveDinero true si el dinero se prestó hoy: prestar lo resta de tu disponible
 *   y que te presten lo suma. false si la deuda ya existía antes de usar la app.
 */
export function guardarDeuda(d: DatosDeuda, mueveDinero = false, id?: string): Promise<string> {
  return enTransaccion(async () => {
    if (!d.nombre.trim()) throw new ErrorContable('Escribe el nombre de la persona.')
    if (!Number.isSafeInteger(d.total) || d.total <= 0 || d.total > MONTO_MAXIMO) throw new ErrorContable('Escribe un monto mayor que cero.')
    const antes = id ? await bd.deudas.get(id) : undefined
    if (antes && abonado(antes, await bd.movimientos.toArray()) > d.total) throw new ErrorContable('El total no puede ser menor que lo ya pagado.')
    const deuda: Deuda = { ...d, nombre: d.nombre.trim(), id: antes?.id ?? crypto.randomUUID(), creado: antes?.creado ?? new Date().toISOString() }
    await bd.deudas.put(deuda)
    await anotar(deuda.id, `Deuda ${antes ? 'editada' : 'creada'}: ${deuda.nombre}`, antes && { ...antes, monto: antes.total }, { ...deuda, monto: deuda.total })
    if (mueveDinero && !antes) {
      const presto = d.lado === 'cobrar'
      await insertar({ tipo: 'deuda', monto: d.total, fecha: hoy(), descripcion: `Préstamo ${presto ? 'a' : 'de'} ${deuda.nombre}`, deudaId: deuda.id, ...(presto ? { origen: PRINCIPAL } : { destino: PRINCIPAL }) })
    }
    return deuda.id
  })
}

/** Un abono mueve tu dinero, pero no es ingreso ni gasto. */
export function abonar(id: string, monto: number): Promise<string> {
  return enTransaccion(async () => {
    const d = await bd.deudas.get(id)
    if (!d || d.eliminado) throw new ErrorContable('Esa deuda ya no existe.')
    if (monto > d.total - abonado(d, await bd.movimientos.toArray())) throw new ErrorContable('El abono es mayor que lo que falta.')
    const cobro = d.lado === 'cobrar'
    return insertar({ tipo: 'deuda', monto, fecha: hoy(), descripcion: `Abono ${cobro ? 'de' : 'a'} ${d.nombre}`, deudaId: id, ...(cobro ? { destino: PRINCIPAL } : { origen: PRINCIPAL }) })
  })
}

/** El dinero que ya se movió se queda como está: solo desaparece de la lista. */
export function eliminarDeuda(id: string, eliminar = true): Promise<void> {
  return enTransaccion(async () => {
    const d = await bd.deudas.get(id)
    if (!d || !!d.eliminado === eliminar) return
    const { eliminado: _, ...viva } = d
    await bd.deudas.put(eliminar ? { ...d, eliminado: new Date().toISOString() } : viva)
    await anotar(id, `Deuda ${eliminar ? 'eliminada' : 'recuperada'}: ${d.nombre}`)
  })
}
