import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { entenderRecibo, leerQrDgii, repartir, montosDe, type LineaLeida } from '../src/dominio/recibo'

/** Texto que un lector real sacó de facturas inventadas: rectas y nítidas, o giradas, borrosas y oscuras. Conserva sus errores. */
const LEIDAS = JSON.parse(readFileSync(new URL('./recibos.json', import.meta.url), 'utf8')) as Record<string, LineaLeida[]>
const H = '2026-12-23'
/** Filas escritas a mano, una debajo de otra. */
const papel = (...filas: string[]): LineaLeida[] => filas.flatMap((f, i) => f.split('|').map((texto, j) => ({ texto, x1: j * 400, y1: i * 30, x2: j * 400 + texto.length * 10, y2: i * 30, x3: j * 400, y3: i * 30 + 20 })))

describe('leer facturas de papel', () => {
  it.each(['recta', 'girada'])('encuentra los datos en una foto %s', (foto) => {
    expect(entenderRecibo(LEIDAS[`super-${foto}`]!, H)).toMatchObject({ total: 125010, seguro: true, comercio: 'Supermercado El Ahorro', fecha: '2026-12-21', ncf: 'B0200012345', metodo: 'Efectivo', categoria: 'Alimentación' })
    expect(entenderRecibo(LEIDAS[`farmacia-${foto}`]!, H)).toMatchObject({ total: 46550, seguro: true, comercio: 'Farmacia Los Pinos', fecha: '2026-12-05', ncf: 'E320000004521', metodo: 'Tarjeta', categoria: 'Salud' })
    // El total está en la línea de abajo, y la fecha viene con el mes primero
    expect(entenderRecibo(LEIDAS[`comida-${foto}`]!, H)).toMatchObject({ total: 142720, seguro: true, comercio: 'Pizzeria Don Luigi', fecha: '2026-12-20', categoria: 'Alimentación' })
  })

  it('si el total no está claro, lo dice; si no lo ve, no lo inventa', () => {
    expect(entenderRecibo(LEIDAS['gasolina-recta']!, H)).toMatchObject({ total: 150067, seguro: false, categoria: 'Transporte' })
    expect(entenderRecibo(LEIDAS['gasolina-girada']!, H).total).toBeUndefined()
    expect(entenderRecibo([], H)).toMatchObject({ seguro: false, otros: [], categoria: 'Otros' })
  })

  it('no confunde el total con el subtotal, los impuestos ni el efectivo', () => {
    expect(entenderRecibo(papel('Colmado Ana', 'Sub Total|1,000.00', 'Total ITBIS|180.00', 'TOTAL RD$|1,180.00', 'Efectivo|2,000.00', 'Total artículos|3.00'), H).total).toBe(118000)
    expect(entenderRecibo(papel('Tienda', 'TOTAL|900.00', 'TOTAL A PAGAR|850.00'), H).total).toBe(85000)
    expect(entenderRecibo(papel('Tienda', 'T0TAL US$|25.00'), H)).toMatchObject({ total: 2500, extranjera: true })
  })

  it('lee montos con errores típicos y descarta teléfonos, fechas y cantidades', () => {
    expect(montosDe('RD$ 1, soo.oo')).toEqual([150000])
    expect(montosDe('465. so')).toEqual([46550])
    expect(montosDe('1.250,75 y 1,250')).toEqual([125075, 125000])
    expect(montosDe('809-555-1234 21/12/2026 5.120 GL 12 B0200012345 101-23456-7')).toEqual([])
  })

  it('entiende las fechas de aquí y no acepta futuras ni vencimientos', () => {
    const fecha = (f: string) => entenderRecibo(papel('Tienda', f), H).fecha
    expect(fecha('05/12/26')).toBe('2026-12-05')
    expect(fecha('5 de diciembre del 2026')).toBe('2026-12-05')
    expect(fecha('DIC 22, 2026')).toBe('2026-12-22')
    expect(fecha('2026-12-01 10:20')).toBe('2026-12-01')
    expect(fecha('Válida hasta 01/12/2026')).toBeUndefined()
    expect(fecha('31/12/2026')).toBeUndefined()
  })

  const lista = (l: LineaLeida[]) => entenderRecibo(l, H).productos.map((p) => [p.nombre, p.monto, p.categoria])

  it('separa los productos, cada uno con su precio y su categoría', () => {
    expect(lista(LEIDAS['super-girada']!).slice(0, 3)).toEqual([['Arroz selecto 10', 45000, 'Alimentación'], ['Pollo fresco', 37100, 'Alimentación'], ['Leche entera', 8500, 'Alimentación']])
    expect(lista(LEIDAS['super-recta']!)[3]).toEqual(['Detergente', 21000, 'Vivienda'])
    expect(lista(LEIDAS['farmacia-recta']!)).toEqual([['Acetaminofén 500mg', 12000, 'Salud'], ['Vitamina C', 34550, 'Salud']])
    expect(lista(LEIDAS['comida-recta']!)).toEqual([['Pizza Familiar', 89000, 'Alimentación'], ['Refrescos', 22500, 'Alimentación']])
    // Solo trae galones y precio por galón: los multiplica
    expect(lista(LEIDAS['gasolina-recta']!)).toEqual([['Gasol ina Premium', 150067, 'Transporte']])
  })

  it('entiende códigos de barra, cantidades, letras de impuesto, descuentos y precios en otra fila', () => {
    const r = entenderRecibo(papel('Tienda Mia', 'Descripción|ITBIS|Valor', '7460012345678 DESINFECTANTE LIMON|180.00 E', 'CABLE USB', '2 x 250.00|500.00', 'CHAMPU DE COCO|1 x 300.00|300.00', 'DESCUENTO|-80.00', 'SUBTOTAL|900.00', 'TOTAL|900.00'), H)
    expect(r.productos).toEqual([
      { nombre: 'Desinfectante limon', monto: 18000, categoria: 'Vivienda' }, { nombre: 'Cable usb', monto: 50000, categoria: 'Tecnología' }, { nombre: 'Champu de coco', monto: 30000, categoria: 'Compras personales' },
    ])
    expect(r.descuento).toBe(8000)
    expect(repartir(r.productos, r.total!, r.descuento)!.reduce((s, g) => s + g.monto, 0)).toBe(90000)
  })

  it('reparte los impuestos sin perder un centavo y no acepta productos que se pasan', () => {
    const p = (nombre: string, monto: number, categoria: string) => ({ nombre, monto, categoria })
    const tres = [p('a', 1000, 'Salud'), p('b', 1000, 'Vivienda'), p('c', 1000, 'Otros')]
    const g = repartir(tres, 3100, 0)!
    expect(g.map((x) => x.monto)).toEqual([1034, 1033, 1033])
    for (const x of g) expect(x.productos!.reduce((s, y) => s + y.monto, 0)).toBe(x.monto)
    expect(repartir(tres, 2900, 0)).toBeNull()
    expect(repartir(tres, 2900, 100)!.reduce((s, x) => s + x.monto, 0)).toBe(2900)
    expect(repartir([], 100, 0)).toBeNull()
  })

  it('el QR de la DGII da el total exacto, y otros enlaces se ignoran', () => {
    expect(leerQrDgii('https://ecf.dgii.gov.do/ecf/ConsultaTimbre?RncEmisor=101&ENCF=E310000000001&FechaEmision=20-12-2026&MontoTotal=1250.50&CodigoSeguridad=a')).toEqual({ total: 125050, fecha: '2026-12-20', ncf: 'E310000000001' })
    expect(leerQrDgii('https://fc.dgii.gov.do/eCF/ConsultaTimbreFC?RncEmisor=101&ENCF=E320000000001&MontoTotal=99&CodigoSeguridad=a')).toEqual({ total: 9900, ncf: 'E320000000001' })
    expect(leerQrDgii('https://dgii.gov.do.estafa.com/?MontoTotal=1')).toBeNull()
    expect(leerQrDgii('hola')).toBeNull()
  })
})
