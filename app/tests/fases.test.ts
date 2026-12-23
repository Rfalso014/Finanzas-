import 'fake-indexeddb/auto'
import jsQR from 'jsqr'
import QRCode from 'qrcode'
import { beforeEach, describe, expect, it } from 'vitest'
import { guardarAjuste } from '../src/datos/ajustes'
import { bd } from '../src/datos/bd'
import { abrirCopia, aplicarCopia, crearCopia } from '../src/datos/copias'
import { agruparLineas, recibirFactura, registrarFactura } from '../src/datos/facturas'
import { guardarMeta, moverAhorro } from '../src/datos/metas'
import { crearMovimiento, eliminarMovimiento, restaurarMovimiento } from '../src/datos/movimientos'
import { guardarPresupuesto, revisarAlertas } from '../src/datos/presupuestos'
import { confirmarEsperado, confirmarVencidos, crearEsperado, crearRegla, detenerRegla, editarRegla, generarEsperados, sumarLlegados } from '../src/datos/recurrentes'
import { sugerirCategoria } from '../src/dominio/clasificar'
import { saldo } from '../src/dominio/contabilidad'
import { comparar, observar } from '../src/dominio/estadisticas'
import type { FacturaRecibida } from '../src/dominio/factura'
import { hoy, sumarDias } from '../src/dominio/fechas'
import { aCodigos, leerFactura, Lector } from '../src/dominio/qr'
import { fechasDePago } from '../src/dominio/recurrencia'
import { PRINCIPAL, type Movimiento } from '../src/dominio/tipos'

const H = hoy()
const disponible = async () => saldo(await bd.movimientos.toArray(), PRINCIPAL)
const gasto = (monto: number, categoria = 'Alimentación') => crearMovimiento({ tipo: 'gasto', monto, fecha: H, descripcion: 'Gasto', categoria })
beforeEach(async () => { await bd.delete(); await bd.open() })

describe('fase 3: ingresos recurrentes', () => {
  it('calcula las fechas de cada frecuencia', () => {
    expect(fechasDePago({ inicio: '2026-12-15', frecuencia: 'Quincenal' }, '2027-03-01')).toEqual(['2026-12-15', '2026-12-30', '2027-01-15', '2027-01-30', '2027-02-15', '2027-02-28'])
    expect(fechasDePago({ inicio: '2026-12-30', frecuencia: 'Quincenal' }, '2027-01-31')).toEqual(['2026-12-30', '2027-01-15', '2027-01-30'])
    expect(fechasDePago({ inicio: '2027-01-31', frecuencia: 'Mensual' }, '2027-04-30')).toEqual(['2027-01-31', '2027-02-28', '2027-03-31', '2027-04-30'])
    // Diario: de lunes a viernes si no se dice otra cosa. El 24 de diciembre de 2026 es jueves.
    expect(fechasDePago({ inicio: '2026-12-24', frecuencia: 'Diario' }, '2026-12-29')).toEqual(['2026-12-24', '2026-12-25', '2026-12-28', '2026-12-29'])
    expect(fechasDePago({ inicio: '2026-12-24', frecuencia: 'Diario', dias: [6, 7] }, '2026-12-31')).toEqual(['2026-12-26', '2026-12-27'])
    expect(fechasDePago({ inicio: '2026-12-18', frecuencia: 'Semanal' }, '2027-01-01')).toEqual(['2026-12-18', '2026-12-25', '2027-01-01'])
  })
  it('no suma nada antes de confirmarlo y no lo suma dos veces', async () => {
    const id = await crearRegla({ descripcion: 'Salario', monto: 3200000, categoria: 'Salario', frecuencia: 'Semanal', inicio: sumarDias(H, 2) })
    await generarEsperados(); await generarEsperados()
    const pagos = await bd.esperados.where('reglaId').equals(id).toArray()
    expect(new Set(pagos.map((p) => p.fecha)).size).toBe(pagos.length)
    expect(await disponible()).toBe(0)
    await confirmarEsperado(pagos[0]!.id)
    await expect(confirmarEsperado(pagos[0]!.id)).rejects.toThrow('ya estaba')
    expect(await disponible()).toBe(3200000)
  })
  it('al eliminar el ingreso, el pago vuelve a estar pendiente', async () => {
    const e = await crearEsperado({ descripcion: 'Bono', monto: 500, categoria: 'Otros', fecha: sumarDias(H, 1) })
    const m = await confirmarEsperado(e)
    await eliminarMovimiento(m)
    expect((await bd.esperados.get(e))!.estado).toBe('pendiente')
    const m2 = await confirmarEsperado(e)
    await expect(restaurarMovimiento(m)).rejects.toThrow('otra vez')
    await eliminarMovimiento(m2); await restaurarMovimiento(m)
    expect(await disponible()).toBe(500)
  })
  it('la suma automática solo toma lo que ya llegó a su fecha', async () => {
    await crearRegla({ descripcion: 'Clases', monto: 100, categoria: 'Otros', frecuencia: 'Semanal', inicio: sumarDias(H, -14) })
    expect(await disponible()).toBe(100) // la primera fecha es la que registraste
    expect(await confirmarVencidos()).toBe(2)
    expect(await confirmarVencidos()).toBe(0)
    expect(await disponible()).toBe(300)
  })
  it('la quincena se suma sola cada día de cobro, una vez, y solo el salario', async () => {
    const solo = { salario: true, otros: false }
    await crearEsperado({ descripcion: 'Bono', monto: 500, categoria: 'Otros', fecha: '2026-01-15' })
    await bd.reglas.add({ id: 'q', descripcion: 'Quincena', monto: 100, categoria: 'Salario', frecuencia: 'Quincenal', inicio: '2026-01-15', activa: true })
    await generarEsperados('2026-01-14')
    expect((await sumarLlegados(solo, '2026-01-14')).total).toBe(0)
    expect(await sumarLlegados(solo, '2026-01-15')).toMatchObject({ total: 100, nombre: 'Quincena' })
    expect((await sumarLlegados(solo, '2026-01-29')).total).toBe(0)
    // Sin abrir la app hasta el 16 de febrero: entran la del 30 y la del 15, cada una con su fecha.
    await generarEsperados('2026-02-16')
    expect((await sumarLlegados(solo, '2026-02-16')).ids).toHaveLength(2)
    expect((await bd.movimientos.toArray()).map((m) => m.fecha).sort()).toEqual(['2026-01-15', '2026-01-30', '2026-02-15'])
  })
  it('no vuelve a sumar un cobro que eliminaste ni uno que anotaste a mano', async () => {
    const solo = { salario: true, otros: false }
    await bd.reglas.add({ id: 'q', descripcion: 'Quincena', monto: 100, categoria: 'Salario', frecuencia: 'Quincenal', inicio: '2026-01-15', activa: true })
    await generarEsperados('2026-01-15')
    const { ids } = await sumarLlegados(solo, '2026-01-15')
    await eliminarMovimiento(ids[0]!)
    expect((await sumarLlegados(solo, '2026-01-16')).ids).toEqual([])
    await crearMovimiento({ tipo: 'ingreso', monto: 90, fecha: '2026-01-29', descripcion: 'Quincena', categoria: 'Salario' })
    expect((await sumarLlegados(solo, '2026-01-30')).ids).toEqual([])
    expect(await disponible()).toBe(90)
  })
  it('editar o detener no cambia lo ya recibido', async () => {
    const id = await crearRegla({ descripcion: 'Clases', monto: 100, categoria: 'Otros', frecuencia: 'Semanal', inicio: H })
    await editarRegla(id, { descripcion: 'Clases', monto: 150, categoria: 'Otros' })
    expect(await disponible()).toBe(100)
    expect((await bd.esperados.where('estado').equals('pendiente').toArray()).every((e) => e.monto === 150)).toBe(true)
    await detenerRegla(id); await generarEsperados()
    expect(await bd.esperados.where('estado').equals('pendiente').count()).toBe(0)
  })
})

describe('fase 4: presupuestos', () => {
  it('avisa una sola vez por porcentaje y no antes de tiempo', async () => {
    await guardarPresupuesto('Alimentación', 500000)
    await gasto(349999)
    expect(await revisarAlertas()).toEqual([])
    await gasto(1)
    expect((await revisarAlertas()).map((a) => a.umbral)).toEqual([70])
    expect(await revisarAlertas()).toEqual([])
    await gasto(200000) // cruza 85 y 100 a la vez
    const [a, ...resto] = await revisarAlertas()
    expect(resto).toEqual([])
    expect(a).toMatchObject({ umbral: 100, restante: -50000 })
    expect(await revisarAlertas()).toEqual([])
  })
  it('respeta los porcentajes elegidos y el interruptor', async () => {
    await guardarPresupuesto('General', 1000)
    await guardarAjuste('umbrales', [50]); await gasto(500, 'Salud')
    await guardarAjuste('avisos', false)
    expect(await revisarAlertas()).toEqual([])
    await guardarAjuste('avisos', true)
    expect((await revisarAlertas()).map((a) => a.umbral)).toEqual([50])
  })
})

describe('fase 6: estadísticas', () => {
  const m = (fecha: string, monto: number, categoria: string, tipo: 'gasto' | 'ingreso' = 'gasto'): Movimiento =>
    ({ id: fecha + monto + categoria, tipo, monto, fecha, descripcion: 'x', categoria, creado: '', ...(tipo === 'gasto' ? { origen: PRINCIPAL } : { destino: PRINCIPAL }) })
  const datos = [m('2026-11-02', 300000, 'Alimentación'), m('2026-11-20', 78300, 'Alimentación'), m('2026-11-28', 900000, 'Alimentación'), m('2026-12-08', 435000, 'Alimentación'), m('2026-12-01', 1200000, 'Vivienda')]
  it('compara los mismos días de los dos meses', () => {
    const c = comparar(datos, '2026-12', '2026-12-22')!
    expect(c.categorias.find((x) => x.nombre === 'Alimentación')).toEqual({ nombre: 'Alimentación', ahora: 435000, antes: 378300 })
    expect(observar(datos, '2026-12', '2026-12-22', 'RD$')[0]!.titulo).toBe('Llevas un 15% más en comida que en noviembre.')
  })
  it('no opina sin datos suficientes', () => {
    expect(observar([], '2026-12', '2026-12-22', 'RD$')).toEqual([])
    expect(comparar(datos.slice(1), '2026-12', '2026-12-22')).toBeNull()
    expect(observar([m('2026-12-01', 5, 'Salud')], '2026-12', '2026-12-22', 'RD$')).toEqual([])
  })
})

describe('copias de seguridad', () => {
  it('restaura todo y exige la contraseña correcta', async () => {
    await crearMovimiento({ tipo: 'ingreso', monto: 10000, fecha: H, descripcion: 'Pago' })
    await moverAhorro(await guardarMeta({ nombre: 'Viaje', objetivo: 5000 }), 1000, 'aportar')
    await guardarAjuste('bloqueo', { sal: 'a', resumen: 'secreto-del-pin' })
    const copia = await crearCopia('clave larga')
    expect(copia).not.toContain('Viaje')
    await gasto(777)
    await expect(abrirCopia(copia, 'otra clave')).rejects.toThrow('contraseña')
    await expect(abrirCopia('{}', 'clave larga')).rejects.toThrow('no es una copia')
    const abierta = await abrirCopia(copia, 'clave larga')
    expect(JSON.stringify(abierta.tablas)).not.toContain('secreto-del-pin')
    await aplicarCopia(abierta)
    expect(await disponible()).toBe(9000)
    expect(await bd.movimientos.count()).toBe(2)
    expect((await bd.ajustes.get('bloqueo'))?.valor).toBeTruthy()
  })
})

const factura = (lineas = 1): FacturaRecibida => ({
  version: 1, id: 'factura-prueba-0001', comercio: 'Supermercado de ejemplo', fecha: H, ncf: 'B0200000001', moneda: 'DOP',
  lineas: Array.from({ length: lineas }, (_, i) => ({ descripcion: i ? `Artículo número ${i * 7919}` : 'Champú', cantidad: '1', precioCentavos: 31000 + i, impuestoCentavos: 5580, totalCentavos: 36580 + i })),
  impuestoCentavos: 5580 * lineas, totalCentavos: Array.from({ length: lineas }, (_, i) => 36580 + i).reduce((a, b) => a + b),
})

/** Dibuja el QR como lo vería la cámara y lo vuelve a leer. */
async function fotografiar(texto: string): Promise<string | undefined> {
  const { modules } = QRCode.create(texto, { errorCorrectionLevel: 'M' })
  const e = 4, borde = 4, lado = (modules.size + borde * 2) * e
  const px = new Uint8ClampedArray(lado * lado * 4).fill(255)
  for (let y = 0; y < modules.size * e; y++) for (let x = 0; x < modules.size * e; x++)
    if (modules.get(Math.floor(y / e), Math.floor(x / e))) px.fill(0, ((y + borde * e) * lado + x + borde * e) * 4, ((y + borde * e) * lado + x + borde * e) * 4 + 3)
  return jsQR(px, lado, lado)?.data
}

describe('fase 9: facturas por QR', () => {
  it('una factura larga cruza en varios códigos, en cualquier orden y con repeticiones', async () => {
    const f = factura(60)
    const codigos = await aCodigos(f)
    expect(codigos.length).toBeGreaterThan(1)
    const lector = new Lector()
    let resultado: FacturaRecibida | null = null
    for (const c of [codigos.at(-1)!, ...codigos]) {
      const leido = await fotografiar(c)
      expect(leido).toBe(c)
      resultado = (await lector.agregar(leido!)) ?? resultado
    }
    expect(resultado).toEqual(f)
  })
  it('rechaza códigos ajenos, dañados o que no cuadran', async () => {
    await expect(new Lector().agregar('https://ejemplo.com')).rejects.toThrow('no es del lector')
    await expect(new Lector().agregar('FP1|1|1|abc|AAAA')).rejects.toThrow('dañado')
    expect(() => leerFactura(JSON.stringify({ ...factura(), totalCentavos: 1 }))).toThrow('no suman')
  })
  it('no registra la misma factura dos veces', async () => {
    const f = factura(3)
    const id = await recibirFactura(f)
    expect(await disponible()).toBe(0)
    const gastos = agruparLineas(f, ['Compras personales', 'Otros', 'Otros'])
    const ids = await registrarFactura(id, gastos, 'Tarjeta')
    expect(ids).toHaveLength(2)
    expect(await disponible()).toBe(-f.totalCentavos)
    await expect(registrarFactura(id, gastos, 'Tarjeta')).rejects.toThrow('ya está')
    await expect(recibirFactura({ ...f, id: 'otra-lectura-0002' })).rejects.toThrow('ya está')
    for (const i of ids) await eliminarMovimiento(i)
    expect((await bd.facturas.get(id))!.estado).toBe('pendiente')
    expect(await disponible()).toBe(0)
  })
  it('sugiere categorías', () => {
    expect(['ARROZ 10LB', 'Champú', 'Pasta dental', 'CABLE USB-C', 'Xyz'].map(sugerirCategoria)).toEqual(['Alimentación', 'Compras personales', 'Compras personales', 'Tecnología', 'Otros'])
  })
})
