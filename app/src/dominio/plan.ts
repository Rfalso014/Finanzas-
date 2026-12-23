import { saldo } from './contabilidad'
import type { Centavos } from './dinero'
import { diaEnMes, diasEntre, finDeMes, mesDe, sumarDias, sumarMeses, type Fecha, type Mes } from './fechas'
import { gastadoEn } from './presupuestos'
import { GENERAL, PRINCIPAL, type Deuda, type Movimiento, type PagoFijo, type Presupuesto } from './tipos'

/* ---------- Gastos fijos ---------- */

export interface PagoDelMes { pago: PagoFijo; fecha: Fecha; pagado: boolean }

/** Une un gasto con el gasto fijo y el mes que cubre. */
export const clavePago = (pagoId: string, mes: Mes) => `${pagoId}:${mes}`

/**
 * Pagos de un mes, por fecha. "Pagado" no se guarda en ningún sitio: se mira si existe su gasto.
 * Así, al eliminar el gasto, el pago vuelve a estar pendiente sin hacer nada más.
 */
export function pagosDelMes(pagos: PagoFijo[], movimientos: Movimiento[], mes: Mes): PagoDelMes[] {
  const hechos = new Set(movimientos.filter((m) => m.pagoId && !m.eliminado).map((m) => m.pagoId))
  return pagos
    .filter((p) => !p.eliminado && p.desde <= mes)
    .map((pago) => ({ pago, fecha: diaEnMes(mes, pago.dia), pagado: hechos.has(clavePago(pago.id, mes)) }))
    .sort((a, b) => a.fecha.localeCompare(b.fecha) || a.pago.nombre.localeCompare(b.pago.nombre))
}

export const porPagar = (lista: PagoDelMes[]): Centavos => lista.reduce((s, p) => (p.pagado ? s : s + p.pago.monto), 0)

/** Lo que de verdad puedes gastar: tu dinero menos los gastos fijos que faltan este mes. */
export const puedesGastar = (movimientos: Movimiento[], pagos: PagoFijo[], mes: Mes): Centavos =>
  saldo(movimientos, PRINCIPAL) - porPagar(pagosDelMes(pagos, movimientos, mes))

export function cuandoVence(fecha: Fecha, hoy: Fecha): string {
  const d = diasEntre(hoy, fecha)
  if (d < 0) return `Venció el día ${Number(fecha.slice(8))}`
  return d === 0 ? 'Vence hoy' : d === 1 ? 'Vence mañana' : `Vence en ${d} días`
}

export interface Recordatorio { fecha: Fecha; titulo: string; texto: string }

/** Avisos para el teléfono: el día antes y el mismo día, de este mes y los dos siguientes. */
export function recordatorios(pagos: PagoFijo[], movimientos: Movimiento[], hoy: Fecha, monto: (n: Centavos) => string): Recordatorio[] {
  const lista: Recordatorio[] = []
  for (let i = 0; i < 3; i++) {
    for (const { pago, fecha, pagado } of pagosDelMes(pagos, movimientos, sumarMeses(mesDe(hoy), i))) {
      if (pagado) continue
      const cuanto = monto(pago.monto)
      const texto = cuanto ? `${cuanto}. Márcalo como pagado cuando lo hagas.` : 'Márcalo como pagado cuando lo hagas.'
      if (sumarDias(fecha, -1) >= hoy) lista.push({ fecha: sumarDias(fecha, -1), titulo: `${pago.nombre} vence mañana`, texto })
      if (fecha >= hoy) lista.push({ fecha, titulo: `${pago.nombre} vence hoy`, texto })
    }
  }
  return lista.sort((a, b) => a.fecha.localeCompare(b.fecha))
}

/* ---------- Deudas ---------- */

/** Suma los abonos. En "me deben" entran a tu cuenta; en "debo" salen de ella. */
export const abonado = (d: Deuda, movimientos: Movimiento[]): Centavos =>
  movimientos.reduce((s, m) => (m.deudaId === d.id && !m.eliminado && (d.lado === 'cobrar' ? m.destino : m.origen) === PRINCIPAL ? s + m.monto : s), 0)

/* ---------- ¿Me alcanza? ---------- */

export interface Respuesta {
  nivel: 'vacio' | 'si' | 'limite' | 'no'
  /** Puede ser negativo: es lo que te faltaría. */
  queda: Centavos
  porDia: Centavos
  /** Límite que pasarías, si pasas alguno. */
  pasa?: { categoria: string; exceso: Centavos }
}

export const diasQueQuedan = (hoy: Fecha) => diasEntre(hoy, finDeMes(mesDe(hoy))) + 1
/** Se redondea a pesos completos hacia abajo: prometer de más sería peor. */
export const alDia = (dinero: Centavos, hoy: Fecha): Centavos => Math.max(0, Math.floor(dinero / diasQueQuedan(hoy) / 100) * 100)

export function meAlcanza(precio: Centavos, categoria: string, libre: Centavos, presupuestos: Presupuesto[], movimientos: Movimiento[], hoy: Fecha): Respuesta {
  const queda = libre - precio
  const pasa = presupuestos
    .filter((p) => p.categoria === categoria || p.categoria === GENERAL)
    .map((p) => ({ categoria: p.categoria, exceso: gastadoEn(movimientos, mesDe(hoy), p.categoria) + precio - p.limite }))
    .filter((p) => p.exceso > 0)
    .sort((a, b) => b.exceso - a.exceso)[0]
  return { nivel: precio <= 0 ? 'vacio' : queda < 0 ? 'no' : pasa ? 'limite' : 'si', queda, porDia: alDia(queda, hoy), pasa }
}
