import type { Centavos } from './dinero'
import { mesDe, type Mes } from './fechas'
import { GENERAL, nombreCategoria, type Movimiento, type Presupuesto } from './tipos'

export interface EstadoPresupuesto {
  categoria: string
  limite: Centavos
  gastado: Centavos
  /** Negativo cuando te pasaste. */
  restante: Centavos
  /** Sin redondear, para que 84.6 % no dispare el aviso de 85 %. */
  usado: number
}

export function gastadoEn(movimientos: Movimiento[], mes: Mes, categoria: string): Centavos {
  return movimientos.reduce(
    (s, m) => (!m.eliminado && m.tipo === 'gasto' && mesDe(m.fecha) === mes && (categoria === GENERAL || m.categoria === categoria) ? s + m.monto : s),
    0,
  )
}

export function estadoPresupuestos(presupuestos: Presupuesto[], movimientos: Movimiento[], mes: Mes): EstadoPresupuesto[] {
  return presupuestos
    .map(({ categoria, limite }) => {
      const gastado = gastadoEn(movimientos, mes, categoria)
      return { categoria, limite, gastado, restante: limite - gastado, usado: (gastado / limite) * 100 }
    })
    .sort((a, b) => Number(b.categoria === GENERAL) - Number(a.categoria === GENERAL) || b.usado - a.usado)
}

/** Porcentajes de aviso que este presupuesto ya alcanzó. */
export const alcanzados = (e: EstadoPresupuesto, umbrales: number[]) => umbrales.filter((u) => e.usado >= u).sort((a, b) => b - a)

/** Cómo va un límite: te pasaste, falta poco o vas bien. "Falta poco" empieza en tu primer porcentaje de aviso. */
export type Nivel = 'mal' | 'ojo' | 'bien'
export const nivelDe = (e: EstadoPresupuesto, umbrales: number[]): Nivel =>
  e.restante < 0 ? 'mal' : e.restante === 0 || alcanzados(e, umbrales).length ? 'ojo' : 'bien'

export const textoNivel = (e: EstadoPresupuesto, umbrales: number[]): string =>
  e.restante < 0 ? 'Te pasaste' : e.restante === 0 ? 'Llegaste al límite' : nivelDe(e, umbrales) === 'ojo' ? 'Queda poco' : e.gastado ? 'Vas bien' : 'Sin gastos'

const unir = (nombres: string[]) => nombres.join(' y ')

/** Todos los límites en una frase. Sin límites no hay nada que decir: devuelve null. */
export function fraseDeLimites(estados: EstadoPresupuesto[], umbrales: number[], pasado = false): { texto: string; nivel: Nivel } | null {
  if (!estados.length) return null
  const con = (n: Nivel) => estados.filter((e) => nivelDe(e, umbrales) === n)
  const mal = con('mal')
  const general = mal.find((e) => e.categoria === GENERAL)
  const nombres = mal.filter((e) => e !== general).map((e) => nombreCategoria(e.categoria))
  if (general) return { texto: 'Te pasaste de tu límite del mes', nivel: 'mal' }
  if (nombres.length > 2) return { texto: `Te pasaste en ${nombres.length} categorías`, nivel: 'mal' }
  if (nombres.length) return { texto: `${pasado ? 'Todo bien' : 'Vas bien'}, menos en ${unir(nombres)}`, nivel: 'ojo' }
  return { texto: pasado ? 'Cumpliste todos tus límites' : 'Vas bien en todo', nivel: 'bien' }
}
