import type { CSSProperties } from 'react'

/** Cada categoría conserva su color en toda la app. Nunca va solo: siempre lleva su icono y su nombre. */
const CATEGORIA: Record<string, string> = {
  Alimentación: '#f0703a', Transporte: '#2f86eb', Vivienda: '#d99a00', Servicios: '#12a071', Entretenimiento: '#dd4f93',
  Salud: '#e2504a', Tecnología: '#1598ad', 'Compras personales': '#8a63e0', Otros: '#7b8a83',
}
/** Para las categorías que inventa cada persona. El mismo nombre da siempre el mismo color. */
const PROPIAS = ['#5b6ee1', '#b5651d', '#84502f', '#c2417c', '#7a9a01', '#a855c7']
export const colorCategoria = (c = 'Otros') => (Object.hasOwn(CATEGORIA, c) ? CATEGORIA[c]! : PROPIAS[[...c].reduce((n, l) => (n * 31 + l.codePointAt(0)!) % 9973, 7) % PROPIAS.length]!)
export const VERDE = '#12a071', AZUL = '#2f86eb', AMBAR = '#d99a00', ROSA = '#dd4f93', MORADO = '#8a63e0', NARANJA = '#f0703a', ROJO = '#e2504a', GRIS = '#7b8a83'
export const COLORES_META = [AMBAR, AZUL, ROSA, VERDE]

/** Color de una .insignia o de una ficha. */
export const disco = (color: string) => ({ '--disco': color }) as CSSProperties
