import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'
import { bd } from '../src/datos/bd'
import { eliminarMeta, guardarMeta, moverAhorro } from '../src/datos/metas'
import { crearMovimiento, editarMovimiento, eliminarMovimiento, guardarApertura, restaurarMovimiento } from '../src/datos/movimientos'
import { resumir, saldo } from '../src/dominio/contabilidad'
import { aTexto, formatear, leerMonto, porcentaje } from '../src/dominio/dinero'
import { diaEnMes, diasEntre, esFecha, hoy, sumarDias, sumarMeses } from '../src/dominio/fechas'
import { PRINCIPAL } from '../src/dominio/tipos'

const H = hoy()
const disponible = async () => saldo(await bd.movimientos.toArray(), PRINCIPAL)
const gasto = (monto: number, fecha = H) => crearMovimiento({ tipo: 'gasto', monto, fecha, descripcion: 'Gasto', categoria: 'Otros' })
const ingreso = (monto: number, fecha = H) => crearMovimiento({ tipo: 'ingreso', monto, fecha, descripcion: 'Ingreso' })

beforeEach(async () => {
  await bd.delete()
  await bd.open()
})

describe('dinero y fechas', () => {
  it('lee montos sin errores de decimales', () => {
    expect(leerMonto('1,250.5')).toBe(125050)
    expect(leerMonto('0.29')).toBe(29)
    expect(leerMonto('1.005')).toBeNull()
    expect(leerMonto('-5')).toBeNull()
    expect(leerMonto('')).toBeNull()
  })
  it('escribe montos', () => {
    expect(formatear(2047500, 'RD$')).toBe('RD$20,475')
    expect(formatear(-5, 'RD$')).toBe('−RD$0.05')
    expect(aTexto(125050)).toBe('1250.50')
    expect(porcentaje(5, 0)).toBeNull()
  })
  it('maneja meses cortos, años bisiestos y cambios de año', () => {
    expect(diaEnMes('2027-02', 31)).toBe('2027-02-28')
    expect(diaEnMes('2028-02', 31)).toBe('2028-02-29')
    expect(sumarMeses('2026-12', 1)).toBe('2027-01')
    expect(sumarMeses('2027-01', -1)).toBe('2026-12')
    expect(sumarDias('2026-12-31', 1)).toBe('2027-01-01')
    expect(diasEntre('2026-12-22', '2027-01-01')).toBe(10)
    expect(esFecha('2026-02-30')).toBe(false)
  })
})

describe('balance', () => {
  it('suma ingresos y descuenta gastos una sola vez', async () => {
    await guardarApertura(800000)
    await ingreso(4600000)
    await gasto(2432500)
    expect(await disponible()).toBe(800000 + 4600000 - 2432500)
  })
  it('se ajusta al editar, eliminar y recuperar', async () => {
    await ingreso(100000)
    const id = await gasto(30000)
    await editarMovimiento(id, { monto: 45000 })
    expect(await disponible()).toBe(55000)
    await eliminarMovimiento(id)
    await eliminarMovimiento(id) // repetir no debe sumar otra vez
    expect(await disponible()).toBe(100000)
    await restaurarMovimiento(id)
    expect(await disponible()).toBe(55000)
  })
  it('ahorrar no es gastar y retirar no es ganar', async () => {
    await ingreso(100000)
    const meta = await guardarMeta({ nombre: 'Teléfono', objetivo: 300000 })
    await moverAhorro(meta, 40000, 'aportar')
    await moverAhorro(meta, 10000, 'retirar')
    const movs = await bd.movimientos.toArray()
    expect(saldo(movs, meta)).toBe(30000)
    expect(resumir(movs, H.slice(0, 8) + '01', H)).toEqual({ saldoInicial: 0, ingresos: 100000, gastos: 0, ahorro: 30000, deudas: 0, saldoFinal: 70000 })
  })
  it('no deja mover más dinero del que hay', async () => {
    await ingreso(5000)
    const meta = await guardarMeta({ nombre: 'Viaje', objetivo: 100000 })
    await expect(moverAhorro(meta, 5001, 'aportar')).rejects.toThrow('disponible')
    await expect(moverAhorro(meta, 1, 'retirar')).rejects.toThrow('meta')
    const aporte = await moverAhorro(meta, 5000, 'aportar')
    await moverAhorro(meta, 3000, 'retirar')
    await expect(eliminarMovimiento(aporte)).rejects.toThrow('meta')
  })
  it('al eliminar una meta devuelve su dinero', async () => {
    await ingreso(5000)
    const meta = await guardarMeta({ nombre: 'Viaje', objetivo: 100000 })
    await moverAhorro(meta, 2000, 'aportar')
    await eliminarMeta(meta)
    expect(await disponible()).toBe(5000)
  })
  it('rechaza datos imposibles y no deja nada a medias', async () => {
    await expect(gasto(0)).rejects.toThrow('mayor que cero')
    await expect(gasto(10.5)).rejects.toThrow()
    await expect(gasto(100, sumarDias(H, 1))).rejects.toThrow('futura')
    expect(await bd.movimientos.count()).toBe(0)
    expect(await bd.historial.count()).toBe(0)
  })
  it('anota cada cambio con su valor anterior y nuevo', async () => {
    const id = await gasto(100)
    await editarMovimiento(id, { monto: 200 })
    await eliminarMovimiento(id)
    const h = await bd.historial.where('entidadId').equals(id).toArray()
    expect(h).toHaveLength(3)
    expect(h[1]).toMatchObject({ antes: { monto: 100 }, despues: { monto: 200 } })
  })
  it('hay una sola apertura', async () => {
    await guardarApertura(100)
    await guardarApertura(250)
    expect(await disponible()).toBe(250)
    await guardarApertura(0)
    expect(await disponible()).toBe(0)
  })
})

describe('muchas operaciones al azar', () => {
  // Compara la app con una cuenta llevada aparte, de la forma más simple posible.
  it('nunca descuadra', async () => {
    let semilla = 20261222
    const azar = (n: number) => (semilla = (semilla * 48271) % 2147483647) % n
    const libro = new Map<string, { monto: number; signo: 1 | -1; vivo: boolean }>()
    for (let i = 0; i < 300; i++) {
      const ids = [...libro.keys()]
      const id = ids[azar(Math.max(1, ids.length))]
      const op = azar(5)
      const monto = 1 + azar(999999)
      if (op < 2 || !id) {
        const signo = op === 0 ? 1 : -1
        libro.set(await (signo === 1 ? ingreso(monto) : gasto(monto)), { monto, signo, vivo: true })
      } else {
        const x = libro.get(id)!
        if (op === 2 && x.vivo) { await editarMovimiento(id, { monto }); x.monto = monto }
        if (op === 3) { await eliminarMovimiento(id); x.vivo = false }
        if (op === 4) { await restaurarMovimiento(id); x.vivo = true }
      }
    }
    const esperado = [...libro.values()].reduce((s, x) => s + (x.vivo ? x.monto * x.signo : 0), 0)
    expect(await disponible()).toBe(esperado)
  })
})
