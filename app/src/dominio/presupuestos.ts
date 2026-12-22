import type { Centavos } from './dinero'
import { mesDe, type Mes } from './fechas'
import { GENERAL, type Movimiento, type Presupuesto } from './tipos'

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
