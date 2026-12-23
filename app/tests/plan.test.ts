import 'fake-indexeddb/auto'
import Dexie from 'dexie'
import { beforeEach, describe, expect, it } from 'vitest'
import { BaseDatos, bd } from '../src/datos/bd'
import { abrirCopia, aplicarCopia, crearCopia } from '../src/datos/copias'
import { abonar, eliminarDeuda, guardarDeuda } from '../src/datos/deudas'
import { crearMovimiento, eliminarMovimiento, guardarApertura, restaurarMovimiento } from '../src/datos/movimientos'
import { eliminarPago, guardarPago, pagar, primerMes } from '../src/datos/pagos'
import { resumir, saldo } from '../src/dominio/contabilidad'
import { compararCon } from '../src/dominio/estadisticas'
import { diaDe, finDeMes, hoy, mesDe } from '../src/dominio/fechas'
import { abonado, alDia, cuandoVence, meAlcanza, pagosDelMes, puedesGastar, recordatorios } from '../src/dominio/plan'
import { PRINCIPAL, type Movimiento, type PagoFijo } from '../src/dominio/tipos'

const H = hoy()
const M = mesDe(H)
const movs = () => bd.movimientos.toArray()
const disponible = async () => saldo(await movs(), PRINCIPAL)
const resumen = async () => resumir(await movs(), `${M}-01`, H)
const pago = (p: Partial<PagoFijo> = {}) => ({ nombre: 'Internet', monto: 180000, dia: 31, categoria: 'Servicios', metodo: 'Tarjeta', ...p })
beforeEach(async () => { await bd.delete(); await bd.open() })

describe('gastos fijos', () => {
  it('se restan de lo que puedes gastar y, al pagarlos, se vuelven gasto', async () => {
    await guardarApertura(1000000)
    const id = await guardarPago(pago())
    const libre = async () => puedesGastar(await movs(), await bd.pagos.toArray(), M)
    expect(await disponible()).toBe(1000000)
    expect(await libre()).toBe(820000)
    const m = await pagar(id)
    expect(await disponible()).toBe(820000)
    expect(await libre()).toBe(820000) // no se resta dos veces
    expect(await bd.movimientos.get(m)).toMatchObject({ tipo: 'gasto', categoria: 'Servicios', metodo: 'Tarjeta', tipoGasto: 'Fijo' })
    await expect(pagar(id)).rejects.toThrow('ya estaba')
  })
  it('al eliminar el gasto vuelve a estar pendiente', async () => {
    const id = await guardarPago(pago())
    const m = await pagar(id)
    await eliminarMovimiento(m)
    expect(pagosDelMes(await bd.pagos.toArray(), await movs(), M)[0]!.pagado).toBe(false)
    await pagar(id)
    await expect(restaurarMovimiento(m)).rejects.toThrow('otra vez')
  })
  it('si el día ya pasó, empieza el mes siguiente; el 31 se adapta a febrero', () => {
    expect(primerMes(1, '2026-12-22')).toBe('2027-01')
    expect(primerMes(22, '2026-12-22')).toBe('2026-12')
    expect(primerMes(31, '2027-02-28')).toBe('2027-02')
    const p = { ...pago(), id: 'a', desde: '2026-12', creado: '' }
    expect(pagosDelMes([p], [], '2027-02')[0]!.fecha).toBe('2027-02-28')
    expect(pagosDelMes([p], [], '2026-11')).toEqual([])
  })
  it('rechaza datos imposibles y conserva los gastos al eliminar el pago', async () => {
    await expect(guardarPago(pago({ dia: 32 }))).rejects.toThrow('entre 1 y 31')
    await expect(guardarPago(pago({ monto: 0 }))).rejects.toThrow('mayor que cero')
    await expect(guardarPago(pago({ nombre: ' ' }))).rejects.toThrow('nombre')
    const id = await guardarPago(pago())
    await pagar(id)
    await eliminarPago(id)
    expect((await resumen()).gastos).toBe(180000)
    expect(pagosDelMes(await bd.pagos.toArray(), [], M)).toEqual([])
    await eliminarPago(id, false)
    expect(pagosDelMes(await bd.pagos.toArray(), [], M)).toHaveLength(1)
  })
  it('prepara los avisos del día antes y del mismo día, sin los pagados', () => {
    const p = { ...pago({ dia: 24 }), id: 'a', desde: '2026-12', creado: '' } as PagoFijo
    const $ = (n: number) => `RD$${n / 100}`
    const r = recordatorios([p], [], '2026-12-22', $)
    expect(r.map((x) => x.fecha)).toEqual(['2026-12-23', '2026-12-24', '2027-01-23', '2027-01-24', '2027-02-23', '2027-02-24'])
    expect(r[0]).toMatchObject({ titulo: 'Internet vence mañana', texto: 'RD$1800. Márcalo como pagado cuando lo hagas.' })
    expect(recordatorios([p], [], '2026-12-24', $)[0]!.titulo).toBe('Internet vence hoy')
    const pagado = { pagoId: 'a:2026-12' } as Movimiento
    expect(recordatorios([p], [pagado], '2026-12-22', $)[0]!.fecha).toBe('2027-01-23')
    expect(cuandoVence('2026-12-24', '2026-12-22')).toBe('Vence en 2 días')
    expect(cuandoVence('2026-12-20', '2026-12-22')).toBe('Venció el día 20')
  })
})

describe('deudas', () => {
  it('los abonos mueven el dinero sin ser ingreso, gasto ni ahorro', async () => {
    await guardarApertura(1000000)
    const carlos = await guardarDeuda({ nombre: 'Carlos', lado: 'cobrar', total: 150000 })
    const luis = await guardarDeuda({ nombre: 'Luis', lado: 'pagar', total: 600000 })
    expect(await disponible()).toBe(1000000)
    await abonar(carlos, 50000)
    await abonar(luis, 200000)
    expect(await disponible()).toBe(850000)
    expect(await resumen()).toEqual({ saldoInicial: 1000000, ingresos: 0, gastos: 0, ahorro: 0, deudas: -150000, saldoFinal: 850000 })
    expect(abonado((await bd.deudas.get(luis))!, await movs())).toBe(200000)
    await expect(abonar(carlos, 100001)).rejects.toThrow('mayor que lo que falta')
    await expect(abonar(carlos, 0)).rejects.toThrow('mayor que cero')
  })
  it('prestar hoy resta el dinero y no cuenta como abono', async () => {
    await guardarApertura(1000000)
    const id = await guardarDeuda({ nombre: 'Ana', lado: 'cobrar', total: 80000 }, true)
    expect(await disponible()).toBe(920000)
    expect(abonado((await bd.deudas.get(id))!, await movs())).toBe(0)
    await abonar(id, 80000)
    expect(await disponible()).toBe(1000000)
    await guardarDeuda({ nombre: 'Banco', lado: 'pagar', total: 50000 }, true)
    expect(await disponible()).toBe(1050000)
  })
  it('deshacer un abono reabre la deuda, y recuperarlo no puede pagar de más', async () => {
    const id = await guardarDeuda({ nombre: 'Ana', lado: 'cobrar', total: 80000 })
    const m = await abonar(id, 80000)
    await eliminarMovimiento(m)
    expect(abonado((await bd.deudas.get(id))!, await movs())).toBe(0)
    await abonar(id, 10000)
    await expect(restaurarMovimiento(m)).rejects.toThrow('más de lo que se debe')
    await expect(guardarDeuda({ nombre: 'Ana', lado: 'cobrar', total: 5000 }, false, id)).rejects.toThrow('ya pagado')
    await eliminarDeuda(id)
    expect(await disponible()).toBe(10000) // el dinero recibido sigue ahí
  })
})

describe('¿me alcanza?', () => {
  const g = (monto: number, categoria: string) => ({ tipo: 'gasto', monto, categoria, fecha: '2026-12-10', origen: PRINCIPAL }) as Movimiento
  const pregunta = (precio: number) => meAlcanza(precio, 'Alimentación', 1115000, [{ categoria: 'Alimentación', limite: 800000 }], [g(645000, 'Alimentación')], '2026-12-22')
  it('responde según el dinero y el límite', () => {
    expect(pregunta(0).nivel).toBe('vacio')
    expect(pregunta(155000)).toMatchObject({ nivel: 'si', queda: 960000, porDia: 96000 })
    expect(pregunta(250000)).toMatchObject({ nivel: 'limite', pasa: { categoria: 'Alimentación', exceso: 95000 } })
    expect(pregunta(1115001)).toMatchObject({ nivel: 'no', queda: -1, porDia: 0 })
  })
  it('también mira el límite general', () => {
    expect(meAlcanza(100, 'Salud', 9999, [{ categoria: 'General', limite: 50 }], [], '2026-12-22').pasa).toEqual({ categoria: 'General', exceso: 50 })
  })
  it('reparte lo que queda entre los días del mes, contando hoy', () => {
    expect(alDia(1115000, '2026-12-22')).toBe(111500)
    expect(alDia(1000, '2026-12-31')).toBe(1000)
  })
})

it('compara con otro mes hasta el mismo día o completo', () => {
  const g = (fecha: string, monto: number, categoria: string) => ({ tipo: 'gasto', fecha, monto, categoria }) as Movimiento
  const ms = [g('2026-11-02', 500, 'Salud'), g('2026-11-28', 300, 'Salud'), g('2026-12-10', 700, 'Vivienda')]
  expect(compararCon(ms, '2026-11', '2026-12-22', true)).toEqual({ ahora: 700, antes: 500, desde: undefined, categorias: [{ nombre: 'Vivienda', ahora: 700, antes: 0 }, { nombre: 'Salud', ahora: 0, antes: 500 }] })
  expect(compararCon(ms, '2026-11', '2026-12-22', false).antes).toBe(800)
  expect(compararCon(ms.slice(1), '2026-11', '2026-12-22', false).desde).toBe('2026-11-28')
})

describe('actualizar desde la 1.1 no pierde nada', () => {
  it('una base antigua se abre con sus datos y las tablas nuevas vacías', async () => {
    await bd.delete()
    const vieja = new Dexie('finanzas')
    vieja.version(1).stores({
      movimientos: 'id, fecha, esperadoId, facturaId', metas: 'id', reglas: 'id', esperados: 'id, reglaId, estado', presupuestos: 'categoria',
      alertas: 'id', facturas: 'id, estado', historial: '++id, entidadId', ajustes: 'clave',
    })
    await vieja.table('movimientos').add({ id: 'x', tipo: 'gasto', monto: 4500, fecha: H, descripcion: 'Taxi', categoria: 'Transporte', metodo: 'Tarjeta', origen: PRINCIPAL, creado: '' })
    await vieja.table('presupuestos').add({ categoria: 'Transporte', limite: 9000 })
    vieja.close()
    const nueva = new BaseDatos()
    expect(await nueva.movimientos.get('x')).toMatchObject({ monto: 4500, metodo: 'Tarjeta' })
    expect(await nueva.presupuestos.count()).toBe(1)
    expect(await nueva.pagos.count() + await nueva.deudas.count()).toBe(0)
    nueva.close()
  })
  it('las copias guardan lo nuevo, y las copias antiguas siguen sirviendo', async () => {
    await guardarPago(pago())
    await abonar(await guardarDeuda({ nombre: 'Ana', lado: 'cobrar', total: 800 }), 300)
    const copia = await abrirCopia(await crearCopia('contraseña larga'), 'contraseña larga')
    await bd.pagos.clear(); await bd.deudas.clear(); await bd.movimientos.clear()
    await aplicarCopia(copia)
    expect([await bd.pagos.count(), await bd.deudas.count(), await disponible()]).toEqual([1, 1, 300])
    // Una copia de la 1.1 es igual, pero sin esas dos tablas.
    const tablas = bd.tables
    Object.defineProperty(bd, 'tables', { configurable: true, get: () => tablas.filter((t) => t.name !== 'pagos' && t.name !== 'deudas') })
    const antigua = await crearCopia('contraseña larga')
    Object.defineProperty(bd, 'tables', { configurable: true, get: () => tablas })
    await aplicarCopia(await abrirCopia(antigua, 'contraseña larga'))
    expect([await bd.pagos.count(), await disponible()]).toEqual([0, 300])
  })
})

it('un gasto normal no toca los gastos fijos', async () => {
  const id = await guardarPago(pago({ dia: diaDe(finDeMes(M)) }))
  await crearMovimiento({ tipo: 'gasto', monto: 100, fecha: H, descripcion: 'Internet', categoria: 'Servicios' })
  expect(pagosDelMes([(await bd.pagos.get(id))!], await movs(), M)[0]!.pagado).toBe(false)
})
