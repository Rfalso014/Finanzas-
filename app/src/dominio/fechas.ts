/**
 * Una fecha es texto "2026-12-22", sin hora ni zona horaria.
 * Así un gasto del día 22 nunca se convierte en día 21 al cambiar de zona,
 * y comparar fechas es comparar textos: "2026-12-05" < "2026-12-22".
 */
export type Fecha = string
/** "2026-12" */
export type Mes = string

const dos = (n: number) => String(n).padStart(2, '0')
const partes = (f: Fecha) => f.split('-').map(Number) as [number, number, number]
const armar = (anio: number, mes: number, dia: number): Fecha => `${anio}-${dos(mes)}-${dos(dia)}`

export function hoy(ahora = new Date()): Fecha {
  return armar(ahora.getFullYear(), ahora.getMonth() + 1, ahora.getDate())
}

/** El día 0 del mes siguiente es el último de este mes. */
export function diasDelMes(mes: Mes): number {
  const [a, m] = mes.split('-').map(Number) as [number, number]
  return new Date(Date.UTC(a, m, 0)).getUTCDate()
}

export function esFecha(texto: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(texto)) return false
  const [, m, d] = partes(texto)
  return m >= 1 && m <= 12 && d >= 1 && d <= diasDelMes(mesDe(texto))
}

// Las cuentas de días usan UTC para que un cambio de horario no sume ni quite un día.
const aNumero = (f: Fecha) => {
  const [a, m, d] = partes(f)
  return Date.UTC(a, m - 1, d) / 86_400_000
}

export function sumarDias(f: Fecha, dias: number): Fecha {
  return new Date((aNumero(f) + dias) * 86_400_000).toISOString().slice(0, 10)
}
export const diasEntre = (desde: Fecha, hasta: Fecha) => aNumero(hasta) - aNumero(desde)

export const mesDe = (f: Fecha): Mes => f.slice(0, 7)
export const diaDe = (f: Fecha) => Number(f.slice(8))
export function sumarMeses(mes: Mes, cantidad: number): Mes {
  const [a, m] = mes.split('-').map(Number) as [number, number]
  const total = a * 12 + (m - 1) + cantidad
  return `${Math.floor(total / 12)}-${dos((total % 12) + 1)}`
}

/** Día dentro del mes; si no existe (31 de febrero), usa el último. */
export const diaEnMes = (mes: Mes, dia: number): Fecha => `${mes}-${dos(Math.min(dia, diasDelMes(mes)))}`
export const finDeMes = (mes: Mes): Fecha => diaEnMes(mes, 31)

const local = (f: Fecha) => new Date(`${f}T12:00:00`)
export const nombreMes = (mes: Mes) => {
  const n = local(`${mes}-01`).toLocaleDateString('es-DO', { month: 'long' })
  return n
}
export const mesCorto = (mes: Mes) => nombreMes(mes).slice(0, 3)
export const fechaLarga = (f: Fecha) => local(f).toLocaleDateString('es-DO', { day: 'numeric', month: 'long', year: 'numeric' })
export const fechaCorta = (f: Fecha) => `${diaDe(f)} ${mesCorto(mesDe(f))}`
/** "Hoy", "Ayer" o "Domingo 20". De otro mes: "20 nov". */
export function cuandoFue(f: Fecha, hoy: Fecha): string {
  const d = diasEntre(f, hoy)
  if (d === 0 || d === 1) return d ? 'Ayer' : 'Hoy'
  if (mesDe(f) !== mesDe(hoy)) return fechaCorta(f)
  const dia = local(f).toLocaleDateString('es-DO', { weekday: 'long' })
  return `${dia.charAt(0).toUpperCase()}${dia.slice(1)} ${diaDe(f)}`
}
/** "Llega hoy", "Llega mañana", "Llega el viernes 25" o "Llega el 15 ene". */
export function cuandoLlega(f: Fecha, hoy: Fecha): string {
  const d = diasEntre(hoy, f)
  if (d < 0) return 'Ya debió llegar'
  if (d < 2) return d ? 'Llega mañana' : 'Llega hoy'
  return `Llega el ${d < 7 ? `${local(f).toLocaleDateString('es-DO', { weekday: 'long' })} ${diaDe(f)}` : fechaCorta(f)}`
}
/** Del 1 (lunes) al 7 (domingo). */
export const numeroDeDia = (f: Fecha) => local(f).getDay() || 7
export const diaSemana = (f: Fecha) => local(f).toLocaleDateString('es-DO', { weekday: 'short' }).replace('.', '').slice(0, 3)
