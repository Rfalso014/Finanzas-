import { expect, it } from 'vitest'
import { colorCategoria } from '../src/componentes/colores'
import { iconoCategoria } from '../src/componentes/Icono'
import { categoriasGasto, nombrarCategoria } from '../src/dominio/categorias'
import { metodoActual, type Movimiento } from '../src/dominio/tipos'

const gasto = (categoria: string) => ({ tipo: 'gasto', categoria }) as Movimiento

it('las categorías propias salen de lo que se usa, y «Otros» queda al final', () => {
  const c = categoriasGasto([gasto('Mascota'), gasto('Alimentación'), gasto('Mascota'), { tipo: 'ingreso', categoria: 'Propinas' } as Movimiento], [{ categoria: 'General', limite: 1 }, { categoria: 'Gimnasio', limite: 1 }])
  expect(c.slice(-3)).toEqual(['Gimnasio', 'Mascota', 'Otros'])
  expect(c).not.toContain('General')
  expect(c).not.toContain('Propinas')
})

it('un nombre que ya existe no crea otra categoría', () => {
  const hay = categoriasGasto([gasto('Mascota')])
  expect(nombrarCategoria('  mascota ', hay)).toBe('Mascota')
  expect(nombrarCategoria('comida', hay)).toBe('Alimentación')
  expect(nombrarCategoria('tecnologia', hay)).toBe('Tecnología')
  expect(nombrarCategoria('regalos   de navidad', hay)).toBe('Regalos de navidad')
  expect(nombrarCategoria('general', hay)).toBe('Gastos generales')
  expect(nombrarCategoria('   ', hay)).toBe('Otros')
})

it('cada categoría propia tiene su inicial y siempre el mismo color', () => {
  expect(iconoCategoria('Mascota')).toBe('letra:M')
  expect(iconoCategoria('toString')).toBe('letra:T')
  expect(iconoCategoria()).toBe('Otros')
  expect(colorCategoria('Mascota')).toBe(colorCategoria('Mascota'))
  expect(colorCategoria('constructor')).toMatch(/^#/)
})

it('lo pagado antes con transferencia se lee como tarjeta', () => {
  expect(metodoActual('Transferencia')).toBe('Tarjeta')
  expect(metodoActual('Efectivo')).toBe('Efectivo')
  expect(metodoActual(null)).toBe('Efectivo')
})
