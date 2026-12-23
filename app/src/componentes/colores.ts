import type { CSSProperties } from 'react'

/** Cada categoría conserva su color en toda la app. Nunca va solo: siempre lleva su icono y su nombre. */
const CATEGORIA: Record<string, string> = {
  Vivienda: '#f7b24a', Alimentación: '#a98bf0', Transporte: '#6cabf2', Servicios: '#4fc49f', Entretenimiento: '#f288ae',
  Salud: '#ee8069', Tecnología: '#4db3c4', 'Compras personales': '#cb7bdb', Otros: '#b3abc2',
}
export const colorCategoria = (c?: string) => CATEGORIA[c ?? ''] ?? CATEGORIA.Otros!
export const COLOR_INGRESO = '#4fc49f'
export const COLORES_META = ['#f08a24', '#f5b13d', '#e8663c']

/** Pinta el fondo de una .insignia. */
export const disco = (color: string) => ({ '--disco': color }) as CSSProperties

/** Color de la barra de un límite. */
export const colorLimite = (usado: number, categoria?: string) => (usado > 100 ? 'var(--malo)' : usado >= 80 ? 'var(--alerta)' : categoria ? colorCategoria(categoria) : 'var(--bien)')
