import { ErrorContable, saldo, validar } from '../dominio/contabilidad'
import { hoy } from '../dominio/fechas'
import { abonado } from '../dominio/plan'
import { PRINCIPAL, type Movimiento } from '../dominio/tipos'
import { anotar, bd, enTransaccion } from './bd'

export type DatosMovimiento = Omit<Movimiento, 'id' | 'creado' | 'eliminado' | 'origen' | 'destino'> & { tipo: 'ingreso' | 'gasto' }

const nombre = { apertura: 'Saldo inicial', ingreso: 'Ingreso', gasto: 'Gasto', transferencia: 'Movimiento de ahorro', deuda: 'Movimiento de deuda' }

/** Guarda un movimiento nuevo ya completo. Lo usan todos los demás módulos. */
export function insertar(m: Omit<Movimiento, 'id' | 'creado'>): Promise<string> {
  return enTransaccion(async () => {
    const nuevo: Movimiento = { ...m, descripcion: m.descripcion.trim(), id: crypto.randomUUID(), creado: new Date().toISOString() }
    validar(nuevo, hoy())
    await bd.movimientos.add(nuevo)
    await anotar(nuevo.id, `${nombre[nuevo.tipo]} creado: ${nuevo.descripcion}`, undefined, nuevo)
    return nuevo.id
  })
}

export function crearMovimiento(d: DatosMovimiento): Promise<string> {
  return insertar({ ...d, ...(d.tipo === 'gasto' ? { origen: PRINCIPAL } : { destino: PRINCIPAL }) })
}

async function buscar(id: string): Promise<Movimiento> {
  const m = await bd.movimientos.get(id)
  if (!m) throw new ErrorContable('Ese movimiento ya no existe.')
  return m
}

/** Solo cambian los datos visibles. El tipo y las cuentas de un movimiento nunca cambian. */
export type CambiosMovimiento = Partial<Pick<Movimiento, 'monto' | 'fecha' | 'descripcion' | 'categoria' | 'tipoGasto' | 'metodo' | 'notas'>>

export function editarMovimiento(id: string, cambios: CambiosMovimiento): Promise<Movimiento> {
  return enTransaccion(async () => {
    const antes = await buscar(id)
    if (antes.eliminado || antes.tipo === 'transferencia' || antes.tipo === 'deuda') throw new ErrorContable('Este movimiento no se puede editar.')
    const despues = { ...antes, ...cambios }
    validar(despues, hoy())
    await bd.movimientos.put(despues)
    await anotar(id, `${nombre[antes.tipo]} editado: ${despues.descripcion}`, antes, despues)
    return antes // sirve para deshacer
  })
}

/** Marca como eliminado: deja de contar, pero no desaparece del historial. */
export function eliminarMovimiento(id: string): Promise<void> {
  return enTransaccion(async () => {
    const antes = await buscar(id)
    if (antes.eliminado) return // eliminar dos veces no hace nada
    // Quitar un aporte no puede dejar una meta con dinero negativo.
    if (antes.tipo === 'transferencia') await exigirSaldo(antes.destino!, antes.monto)
    const despues = { ...antes, eliminado: new Date().toISOString() }
    await bd.movimientos.put(despues)
    await sincronizarVinculos(antes)
    await anotar(id, `${nombre[antes.tipo]} eliminado: ${antes.descripcion}`, antes, despues)
  })
}

export function restaurarMovimiento(id: string): Promise<void> {
  return enTransaccion(async () => {
    const antes = await buscar(id)
    if (!antes.eliminado) return
    if (antes.tipo === 'transferencia') await exigirSaldo(antes.origen!, antes.monto)
    if (antes.esperadoId && (await bd.movimientos.where('esperadoId').equals(antes.esperadoId).filter((m) => !m.eliminado).count()))
      throw new ErrorContable('Ese ingreso ya se confirmó otra vez.')
    if (antes.pagoId && (await bd.movimientos.filter((m) => m.pagoId === antes.pagoId && !m.eliminado).count()))
      throw new ErrorContable('Ese pago ya se registró otra vez.')
    const deuda = antes.deudaId ? await bd.deudas.get(antes.deudaId) : undefined
    if (deuda && abonado(deuda, [...(await bd.movimientos.toArray()), { ...antes, eliminado: undefined }]) > deuda.total)
      throw new ErrorContable('Con ese abono se pagaría más de lo que se debe.')
    const { eliminado: _, ...despues } = antes
    await bd.movimientos.put(despues)
    await sincronizarVinculos(despues)
    await anotar(id, `${nombre[antes.tipo]} recuperado: ${antes.descripcion}`, antes, despues)
  })
}

export async function exigirSaldo(cuenta: string, monto: number): Promise<void> {
  if (saldo(await bd.movimientos.toArray(), cuenta) < monto)
    throw new ErrorContable(cuenta === PRINCIPAL ? 'No tienes suficiente dinero disponible.' : 'La meta no tiene suficiente dinero.')
}

/**
 * Un ingreso confirmado o una factura registrada dependen de sus movimientos.
 * Si se eliminan, vuelven a estar pendientes; si se recuperan, quedan registrados otra vez.
 */
async function sincronizarVinculos(m: Movimiento): Promise<void> {
  if (m.esperadoId) {
    const quedan = await bd.movimientos.where('esperadoId').equals(m.esperadoId).filter((x) => !x.eliminado).count()
    await bd.esperados.update(m.esperadoId, { estado: quedan ? 'recibido' : 'pendiente' })
  }
  if (m.facturaId) {
    const quedan = await bd.movimientos.where('facturaId').equals(m.facturaId).filter((x) => !x.eliminado).count()
    await bd.facturas.update(m.facturaId, { estado: quedan ? 'registrada' : 'pendiente' })
  }
}

/** Dinero que ya tenías. Hay una sola apertura: guardarla de nuevo la corrige. */
export function guardarApertura(monto: number): Promise<void> {
  return enTransaccion(async () => {
    const actual = await bd.movimientos.filter((m) => m.tipo === 'apertura' && !m.eliminado).first()
    if (actual && monto === 0) await eliminarMovimiento(actual.id)
    else if (actual) await editarMovimiento(actual.id, { monto })
    else if (monto > 0) await insertar({ tipo: 'apertura', monto, fecha: hoy(), descripcion: 'Saldo inicial', destino: PRINCIPAL })
  })
}
