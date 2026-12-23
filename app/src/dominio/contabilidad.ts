import { MONTO_MAXIMO, type Centavos } from './dinero'
import { esFecha, type Fecha } from './fechas'
import { PRINCIPAL, type Movimiento } from './tipos'

/** Error con un mensaje pensado para mostrarse al usuario. */
export class ErrorContable extends Error {}

export const vivos = (movimientos: Movimiento[]) => movimientos.filter((m) => !m.eliminado)

/**
 * La fórmula central de la app: lo que entró menos lo que salió de una cuenta.
 * No hay ningún saldo guardado que pueda quedar desactualizado.
 */
export function saldo(movimientos: Movimiento[], cuenta: string): Centavos {
  let total = 0
  for (const m of movimientos) {
    if (m.eliminado) continue
    if (m.destino === cuenta) total += m.monto
    if (m.origen === cuenta) total -= m.monto
  }
  return total
}

export interface Resumen {
  saldoInicial: Centavos
  ingresos: Centavos
  gastos: Centavos
  /** Aportes menos retiros. Puede ser negativo si retiraste más de lo que ahorraste. */
  ahorro: Centavos
  /** Lo que entró por préstamos y abonos menos lo que salió. */
  deudas: Centavos
  saldoFinal: Centavos
}

/** Cuadre de la cuenta principal entre dos fechas. Siempre: inicial + ingresos - gastos - ahorro + deudas = final. */
export function resumir(movimientos: Movimiento[], desde: Fecha, hasta: Fecha): Resumen {
  const r: Resumen = { saldoInicial: 0, ingresos: 0, gastos: 0, ahorro: 0, deudas: 0, saldoFinal: 0 }
  for (const m of movimientos) {
    if (m.eliminado || m.fecha > hasta) continue
    const efecto = (m.destino === PRINCIPAL ? m.monto : 0) - (m.origen === PRINCIPAL ? m.monto : 0)
    // La apertura siempre va al saldo inicial: no es dinero ganado este mes.
    if (m.fecha < desde || m.tipo === 'apertura') r.saldoInicial += efecto
    else if (m.tipo === 'ingreso') r.ingresos += efecto
    else if (m.tipo === 'gasto') r.gastos -= efecto
    else if (m.tipo === 'deuda') r.deudas += efecto
    else r.ahorro -= efecto
  }
  r.saldoFinal = r.saldoInicial + r.ingresos - r.gastos - r.ahorro + r.deudas
  return r
}

/** Rechaza cualquier movimiento que rompería las cuentas. Se llama antes de cada guardado. */
export function validar(m: Movimiento, hoy: Fecha): void {
  if (!Number.isSafeInteger(m.monto) || m.monto <= 0) throw new ErrorContable('Escribe un monto mayor que cero.')
  if (m.monto > MONTO_MAXIMO) throw new ErrorContable('El monto es demasiado grande.')
  if (!m.descripcion.trim()) throw new ErrorContable('Escribe una descripción.')
  if (!esFecha(m.fecha)) throw new ErrorContable('La fecha no es válida.')
  if (m.fecha > hoy) throw new ErrorContable('La fecha no puede ser futura.')

  const cuentas = {
    apertura: !m.origen && !!m.destino,
    ingreso: !m.origen && !!m.destino,
    gasto: !!m.origen && !m.destino,
    transferencia: !!m.origen && !!m.destino && m.origen !== m.destino,
    deuda: !!m.deudaId && !!m.origen !== !!m.destino,
  }
  if (!cuentas[m.tipo]) throw new ErrorContable('Las cuentas de este movimiento no son correctas.')
}
