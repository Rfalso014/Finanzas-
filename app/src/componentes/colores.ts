import type { CSSProperties } from 'react'

/** Colores de tecla: claros, para que la tinta oscura se lea encima en los dos temas. Cada categoría conserva su color en toda la app. Nunca va solo: siempre lleva su icono y su nombre. */
const CATEGORIA: Record<string, string> = {
  Alimentación: '#ff9d7a', Transporte: '#7fb6ff', Vivienda: '#ffd25e', Servicios: '#5fd6a8', Entretenimiento: '#ff9ccb',
  Salud: '#ff8f93', Tecnología: '#6fd3e3', 'Compras personales': '#b9a5ff', Otros: '#c9d3dc',
}
/** Para las categorías que inventa cada persona. El mismo nombre da siempre el mismo color. */
const PROPIAS = ['#dcb48f', '#b8d67a', '#a9b8ff', '#e9a8e6', '#e3c878', '#8fd1c0']
export const colorCategoria = (c = 'Otros') => (Object.hasOwn(CATEGORIA, c) ? CATEGORIA[c]! : PROPIAS[[...c].reduce((n, l) => (n * 31 + l.codePointAt(0)!) % 9973, 7) % PROPIAS.length]!)
export const VERDE = '#5fd6a8', AZUL = '#7fb6ff', AMBAR = '#ffd25e', ROSA = '#ff9ccb', MORADO = '#b9a5ff', NARANJA = '#ff9d7a', ROJO = '#ff8f93', GRIS = '#c9d3dc'
export const COLORES_META = [AMBAR, AZUL, ROSA, VERDE]

/** Color de una .insignia o de una ficha. */
export const disco = (color: string) => ({ '--disco': color }) as CSSProperties
