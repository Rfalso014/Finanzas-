import { CATEGORIAS_GASTO, CATEGORIAS_INGRESO, GENERAL, nombreCategoria, type Movimiento, type PagoFijo, type Presupuesto } from './tipos'

/** Minúsculas y sin tildes: "¿Cuánto gasté?" -> "cuanto gaste". */
export const llano = (t: string) => t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[¿?¡!.,]/g, ' ').trim()

/**
 * Las categorías que inventas no tienen una lista aparte: existen mientras algo las use (un gasto, un límite o un gasto fijo).
 * Así viajan solas en las copias y en la cuenta, y una escrita por error desaparece al corregir el gasto.
 */
function juntar(base: readonly string[], usadas: (string | undefined)[]): string[] {
  const propias = [...new Set(usadas)].filter((c): c is string => !!c && c !== GENERAL && !base.includes(c)).sort((a, b) => a.localeCompare(b, 'es'))
  return [...base.filter((c) => c !== 'Otros'), ...propias, 'Otros']
}
export const categoriasGasto = (movimientos: Movimiento[], presupuestos: Presupuesto[] = [], pagos: PagoFijo[] = []) =>
  juntar(CATEGORIAS_GASTO, [...movimientos.filter((m) => m.tipo === 'gasto'), ...presupuestos, ...pagos].map((x) => x.categoria))
export const categoriasIngreso = (movimientos: Movimiento[], otras: { categoria: string }[] = []) =>
  juntar(CATEGORIAS_INGRESO, [...movimientos.filter((m) => m.tipo === 'ingreso'), ...otras].map((x) => x.categoria))

export const LARGO_CATEGORIA = 20
/** Convierte lo escrito en una categoría. Si ya existe con otro acento o mayúscula, usa esa: "comida" es Alimentación. */
export function nombrarCategoria(texto: string, existentes: readonly string[]): string {
  const limpio = texto.replace(/\s+/g, ' ').trim().slice(0, LARGO_CATEGORIA).trim()
  if (!limpio) return 'Otros'
  const igual = existentes.find((c) => llano(c) === llano(limpio) || llano(nombreCategoria(c)) === llano(limpio))
  if (igual) return igual
  // "General" ya es el nombre interno del límite de todos los gastos.
  return llano(limpio) === llano(GENERAL) ? 'Gastos generales' : limpio.charAt(0).toUpperCase() + limpio.slice(1)
}
