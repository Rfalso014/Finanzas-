import type { LineaLeida } from '../src/dominio/recibo'
/** Facturas dominicanas inventadas, en las disposiciones más comunes. */
export type P = { n: string; q: number; u: number }
export const COSAS: P[] = [
  { n: 'ARROZ LA GARZA 10LB', q: 1, u: 45000 }, { n: 'GALLETAS OREO 6PK', q: 2, u: 5900 }, { n: 'LECHE RICA ENTERA 1L', q: 3, u: 7250 }, { n: 'COLGATE TOTAL 12 75ML', q: 1, u: 16500 },
  { n: 'PLATANO VERDE UND', q: 6, u: 2500 }, { n: 'POLLO FRESCO LB', q: 1, u: 38275 }, { n: 'PAPEL SCOTT 4 ROLLOS', q: 1, u: 21995 }, { n: 'QUESO DE FREIR', q: 1, u: 28540 }, { n: 'REFRESCO COCA COLA 2LT', q: 2, u: 11000 },
]
const m = (n: number) => (n / 100).toLocaleString('en-US', { minimumFractionDigits: 2 })
type F = [number, string][]
const CAB: F[] = [[[180, 'SUPERMERCADO LA FAMILIA']], [[200, 'AV. DUARTE #45, SANTIAGO']], [[230, 'RNC 101-23456-7']], [[40, 'FACTURA DE CONSUMO']], [[40, 'NCF: B0200012345']], [[40, 'FECHA: 20/12/2026'], [420, 'HORA: 10:35 AM']]]
const der = (t: string): [number, string] => [700 - t.length * 13, t]
const total = COSAS.reduce((s, p) => s + p.q * p.u, 0)
const itbis = Math.round(total * 18 / 118)
const PIE: F[] = [[[40, 'SUBTOTAL'], der(m(total - itbis))], [[40, 'TOTAL ITBIS'], der(m(itbis))], [[40, 'TOTAL A PAGAR'], der(m(total))], [[40, 'EFECTIVO'], der('3,000.00')], [[40, 'DEVUELTA'], der(m(300000 - total))], [[40, 'TOTAL ARTICULOS'], der('18')], [[120, 'GRACIAS POR SU COMPRA']]]
const imp = (p: P): [number, string] => [430, m(Math.round(p.q * p.u * 18 / 118))]
const cod = (i: number) => '74600123' + (45671 + i * 37)
export const FORMAS: Record<string, F[]> = {
  sencilla: [[[40, 'DESCRIPCION'], [430, 'ITBIS'], der('VALOR')], ...COSAS.map((p): F => [[40, p.n], imp(p), der(m(p.q * p.u))])],
  cantidadAntes: [[[40, 'DESCRIPCION'], [430, 'ITBIS'], der('VALOR')], ...COSAS.flatMap((p): F[] => [...(p.q > 1 ? [[[40, `${p.q}.00 x ${m(p.u)}`]] as F] : []), [[40, p.n], imp(p), der(m(p.q * p.u))]])],
  cantidadDespues: [[[40, 'DESCRIPCION'], [430, 'ITBIS'], der('VALOR')], ...COSAS.flatMap((p): F[] => [[[40, p.n], imp(p), der(m(p.q * p.u))], ...(p.q > 1 ? [[[60, `${p.q} x ${m(p.u)}`]] as F] : [])])],
  titulosDosFilas: [[[40, 'CANT.'], [180, 'DESCRIPCION']], [[180, 'PRECIO'], [430, 'ITBIS'], der('TOTAL')], ...COSAS.map((p): F => [[40, String(p.q)], [100, p.n], imp(p), der(m(p.q * p.u))])],
  soloColumnas: [[[250, 'PRECIO'], [430, 'ITBIS'], der('TOTAL')], ...COSAS.map((p): F => [[40, p.n], imp(p), der(m(p.q * p.u))])],
  precioArriba: [[[40, 'CODIGO'], [250, 'CANT'], der('VALOR')], ...COSAS.flatMap((p, i): F[] => [[[40, cod(i)], [250, `${p.q}.00 x ${m(p.u)}`], der(m(p.q * p.u))], [[40, p.n]]])],
  precioAbajo: [[[40, 'DESCRIPCION'], der('VALOR')], ...COSAS.flatMap((p): F[] => [[[40, p.n]], [[40, `${p.q}.00 x ${m(p.u)}`], imp(p), der(m(p.q * p.u))]])],
  codigoArriba: [[[40, 'CODIGO/DESCRIPCION'], der('VALOR')], ...COSAS.flatMap((p, i): F[] => [[[40, cod(i)]], [[40, p.n], imp(p), der(`${m(p.q * p.u)} E`)]])],
  sinTitulos: COSAS.map((p): F => [[40, p.n], der(m(p.q * p.u))]),
  tresPrecios: [[[40, 'CANT DESCRIPCION'], [380, 'PRECIO'], [500, 'ITBIS'], der('IMPORTE')], ...COSAS.map((p): F => [[40, `${p.q} ${p.n}`], [380, m(p.u)], [500, m(Math.round(p.q * p.u * 18 / 118))], der(m(p.q * p.u))])],
  sinCentavos: [[[40, 'CANT'], [120, 'DESCRIPCION'], der('TOTAL')], ...COSAS.map((p): F => [[40, String(p.q)], [120, p.n], der(String(Math.round(p.q * p.u / 100)))])],
}
export const PIES: Record<string, F[]> = { sinCentavos: [[[40, 'TOTAL'], der(String(COSAS.reduce((s, p) => s + Math.round(p.q * p.u / 100), 0)))], [[120, 'GRACIAS']]] }
/** Cómo quedó el papel en la foto: x, y → x, y */
export const PAPELES: Record<string, (x: number, y: number) => [number, number]> = {
  plano: (x, y) => [x, y],
  girado: (x, y) => [x * Math.cos(0.09) - y * Math.sin(0.09), x * Math.sin(0.09) + y * Math.cos(0.09)],
  perspectiva: (x, y) => { const w = 1 + 0.00035 * x + 0.0002 * y; return [x / w, y / w] },
  curvo: (x, y) => [x, y + 0.00022 * (x - 330) ** 2 * 1.2],
  enrollado: (x, y) => [x, y + 0.00025 * x * x],
}
export function armar(forma: string, papel: string, azar: () => number): LineaLeida[] {
  const f = PAPELES[papel]!
  return [...CAB, ...FORMAS[forma]!, ...(PIES[forma] ?? PIE)].flatMap((fila, i) => fila.map(([x, texto]) => {
    const r = () => Math.round((azar() - 0.5) * 3)
    const [y, w] = [i * 36, texto.length * 13]
    const [[x1, y1], [x2, y2], [x3, y3]] = [f(x, y), f(x + w, y), f(x, y + 24)]
    return { texto, x1: Math.round(x1) + r(), y1: Math.round(y1) + r(), x2: Math.round(x2) + r(), y2: Math.round(y2) + r(), x3: Math.round(x3) + r(), y3: Math.round(y3) + r() }
  }))
}
