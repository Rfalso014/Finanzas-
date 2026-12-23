import { describe, expect, it } from 'vitest'
import { buscar, type DatosBusqueda } from '../src/dominio/buscar'
import { formatear } from '../src/dominio/dinero'
import { estadoPresupuestos, fraseDeLimites } from '../src/dominio/presupuestos'
import { PRINCIPAL, type Movimiento } from '../src/dominio/tipos'

let n = 0
const base = (fecha: string, descripcion: string, pesos: number) => ({ id: String(n++), fecha, descripcion, monto: pesos * 100, creado: '' })
const gasto = (fecha: string, descripcion: string, categoria: string, pesos: number): Movimiento => ({ ...base(fecha, descripcion, pesos), tipo: 'gasto', categoria, origen: PRINCIPAL })
const movimientos: Movimiento[] = [
  gasto('2026-12-22', 'Supermercado', 'Alimentación', 2350), gasto('2026-12-21', 'Gasolina', 'Transporte', 1800), gasto('2026-12-05', 'Cena', 'Alimentación', 650),
  gasto('2026-11-10', 'Gasolina', 'Transporte', 3100),
  { ...base('2026-12-15', 'Quincena', 20000), tipo: 'ingreso', categoria: 'Salario', destino: PRINCIPAL },
  { ...base('2026-12-16', 'Aporte', 9500), tipo: 'transferencia', origen: PRINCIPAL, destino: 't' },
  { ...base('2026-12-20', 'Abono', 500), tipo: 'deuda', deudaId: 'd', destino: PRINCIPAL },
]
const datos: DatosBusqueda = {
  movimientos, libre: 1_000_000, hoy: '2026-12-22', $: (x) => formatear(x, 'RD$'),
  metas: [{ id: 't', nombre: 'Teléfono nuevo', objetivo: 1_000_000, creado: '' }],
  pagos: [{ id: 'p', nombre: 'Netflix', monto: 45000, dia: 24, categoria: 'Entretenimiento', metodo: 'Tarjeta', desde: '2026-12', creado: '' }],
  deudas: [{ id: 'd', nombre: 'Carlos', lado: 'cobrar', total: 150000, creado: '' }, { id: 'e', nombre: 'Luis', lado: 'pagar', total: 600000, creado: '' }],
  presupuestos: [{ categoria: 'Alimentación', limite: 250000 }, { categoria: 'Transporte', limite: 400000 }],
}
const di = (t: string) => { const r = buscar(t, datos); return r && [r.titulo, r.valor, r.pie] }

describe('buscador', () => {
  it.each([
    ['¿Cuánto me queda?', ['Este mes te quedan', 'RD$10,000', 'Son RD$1,000 al día.']],
    ['¿Cuánto gasté en comida?', ['En Comida gastaste este mes', 'RD$3,000', 'Te pasaste RD$500 de tu límite.']],
    ['alimentacion', ['En Comida gastaste este mes', 'RD$3,000', 'Te pasaste RD$500 de tu límite.']],
    ['transporte en noviembre', ['En Transporte gastaste en noviembre', 'RD$3,100', undefined]],
    ['¿Cuánto gasté el mes pasado?', ['Gastaste en noviembre', 'RD$3,100', undefined]],
    ['cuánto gasté este mes', ['Gastaste este mes', 'RD$4,800', undefined]],
    ['¿Cuánto gasté ayer?', ['Gastaste ayer', 'RD$1,800', undefined]],
    ['gasolina', ['Gastaste este mes', 'RD$1,800', undefined]],
    ['¿Qué pago sigue?', ['Sigue Netflix', 'RD$450', 'Vence en 2 días.']],
    ['netflix', ['Netflix', 'RD$450', 'Vence en 2 días.']],
    ['¿Quién me debe?', ['Te deben', 'RD$1,000', 'Carlos']],
    ['¿Cuánto debo?', ['Debes', 'RD$6,000', 'Luis']],
    ['carlos', ['Carlos te debe', 'RD$1,000', undefined]],
    ['¿Cuánto he ahorrado?', ['Tienes guardado', 'RD$9,500', 'En 1 meta.']],
    ['teléfono', ['Teléfono nuevo', 'RD$9,500', 'Faltan RD$500.']],
    ['ingresos', ['Recibiste este mes', 'RD$20,000', undefined]],
  ])('%s', (pregunta, respuesta) => expect(di(pregunta)).toEqual(respuesta))

  it('un mes que aún no llega es el del año anterior', () => {
    expect(buscar('gastos de enero', { ...datos, hoy: '2026-12-22' })?.titulo).toBe('Gastaste en enero')
    expect(buscar('gastos de diciembre', { ...datos, hoy: '2027-01-10' })?.valor).toBe('RD$4,800')
  })
  it('lista los movimientos encontrados y no inventa respuestas', () => {
    expect(buscar('gasolina', datos)?.movimientos).toHaveLength(2)
    for (const t of ['', 'x', 'xyz', 'de la', '¿?']) expect(buscar(t, datos)).toBeNull()
  })
})

describe('buscar un producto', () => {
  it('cuenta lo que costó el producto, no toda la compra', () => {
    const compra = { ...gasto('2026-12-01', 'Super Uno', 'Alimentación', 900), productos: [{ nombre: 'Lentejas', monto: 12500 }, { nombre: 'Otra cosa', monto: 77500 }] }
    const r = buscar('lentejas', { ...datos, hoy: '2026-12-02', movimientos: [compra] })!
    expect(r.valor).toBe(datos.$(12500))
    expect(r.movimientos).toHaveLength(1)
  })
})

describe('frase de los límites', () => {
  const frase = (l: [string, number][], pasado = false) => fraseDeLimites(estadoPresupuestos(l.map(([categoria, x]) => ({ categoria, limite: x * 100 })), movimientos, '2026-12'), [70, 85, 100], pasado)?.texto
  it('dice cómo vas', () => {
    expect(frase([])).toBeUndefined()
    expect(frase([['Alimentación', 9000]])).toBe('Vas bien en todo')
    expect(frase([['Alimentación', 3000]])).toBe('Vas bien en todo') // justo en el límite no es pasarse
    expect(frase([['Alimentación', 100], ['Transporte', 100]])).toBe('Vas bien, menos en Comida y Transporte')
    expect(frase([['General', 100]])).toBe('Te pasaste de tu límite del mes')
    expect(frase([['Alimentación', 9000]], true)).toBe('Cumpliste todos tus límites')
  })
})
