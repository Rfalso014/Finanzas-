import { diaDe, diaEnMes, diasDelMes, mesDe, sumarDias, sumarMeses, type Fecha } from './fechas'
import type { Regla } from './tipos'

/** Fechas de pago desde el inicio de la regla hasta 'hasta', ambas incluidas. */
export function fechasDePago(regla: Pick<Regla, 'inicio' | 'frecuencia'>, hasta: Fecha): Fecha[] {
  const { inicio, frecuencia } = regla
  const fechas: Fecha[] = []
  if (frecuencia === 'Semanal') {
    for (let f = inicio; f <= hasta; f = sumarDias(f, 7)) fechas.push(f)
    return fechas
  }

  const dia = diaDe(inicio)
  // El último día del mes se trata como "fin de mes": 28, 30 o 31 según corresponda.
  const esFin = dia === diasDelMes(mesDe(inicio))
  // Quincenal son dos días fijos separados por media mes: 15 y 30, 1 y 16, 10 y 25...
  const dias =
    frecuencia === 'Mensual' ? [esFin ? 31 : dia]
    : esFin ? [15, 31]
    : dia <= 15 ? [dia, dia + 15]
    : [dia - 15, dia]

  for (let mes = mesDe(inicio); mes <= mesDe(hasta); mes = sumarMeses(mes, 1)) {
    for (const d of dias) {
      const f = diaEnMes(mes, d)
      if (f >= inicio && f <= hasta) fechas.push(f)
    }
  }
  return fechas
}
