import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { entenderRecibo, leerQrDgii, montosDe, type LineaLeida } from '../src/dominio/recibo'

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

  it('el QR de la DGII da el total exacto, y otros enlaces se ignoran', () => {
    expect(leerQrDgii('https://ecf.dgii.gov.do/ecf/ConsultaTimbre?RncEmisor=101&ENCF=E310000000001&FechaEmision=20-12-2026&MontoTotal=1250.50&CodigoSeguridad=a')).toEqual({ total: 125050, fecha: '2026-12-20', ncf: 'E310000000001' })
    expect(leerQrDgii('https://fc.dgii.gov.do/eCF/ConsultaTimbreFC?RncEmisor=101&ENCF=E320000000001&MontoTotal=99&CodigoSeguridad=a')).toEqual({ total: 9900, ncf: 'E320000000001' })
    expect(leerQrDgii('https://dgii.gov.do.estafa.com/?MontoTotal=1')).toBeNull()
    expect(leerQrDgii('hola')).toBeNull()
  })
})
