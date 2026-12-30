import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { armar, COSAS, FORMAS, PAPELES } from './formatos'
import { calidad, entenderPaginas, entenderRecibo, leerQrDgii, repartir, montosDe, type LineaLeida } from '../src/dominio/recibo'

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

  /** Como `papel`, pero con las columnas en su sitio, la foto algo girada y cada columna leída por separado. */
  const foto = (giro: number, ...filas: [number, string][][]): LineaLeida[] => {
    const [c, s] = [Math.cos(giro), Math.sin(giro)]
    const punto = (x: number, y: number) => [x * c - y * s, x * s + y * c] as const
    const lineas = filas.flatMap((f, i) => f.map(([x, texto]) => {
      const [[x1, y1], [x2, y2], [x3, y3]] = [punto(x, i * 38), punto(x + texto.length * 13, i * 38), punto(x, i * 38 + 26)]
      return { texto, x1, y1, x2, y2, x3, y3, x }
    }))
    return lineas.sort((a, b) => a.x - b.x) // el lector entrega columna por columna
  }
  const nombres = (l: LineaLeida[]) => entenderRecibo(l, H).productos.map((p) => `${p.nombre} ${p.monto}`)
  const cuadra = (l: LineaLeida[]) => { const r = entenderRecibo(l, H); return r.total! - r.impuestos - r.productos.reduce((s, p) => s + p.monto, 0) }

  // Copiadas de cuatro facturas reales, sin nombres de personas
  it.each([-0.035, 0, 0.03])('factura real con cantidad, precio e importe y coma decimal (giro %f)', (giro) => {
    const f = (n: string, q: string, u: string, t: string): [number, string][] => [[40, q], [100, n], [460, u], [600, t]]
    const l = foto(giro, [[60, 'Restaurant La Sirena']], [[60, 'C.I.F. T-25378361']], [[60, 'FECHA 16/04/2022'], [400, 'MESA 2']], [[40, 'UNID. DESCRIPCION'], [450, 'PRECIO IMPORTE']],
      f('Agua 0.5', '1', '2,50', '2,50'), f('Copa de Vino', '1', '4,50', '4,50'), f('Copa G. Sangria', '1', '6,50', '6,50'), f('Ensalada La Sirena', '1', '11,50', '11,50'),
      f('Paella Marinera p/p', '2', '24,50', '49,00'), f('Tarta Choco', '1', '6,50', '6,50'), f('Cafe Solo', '1', '2,20', '2,20'), [[40, 'FORMA DE PAGO:TARJETA']], [[230, 'TOTAL A PAGAR:'], [600, '82,70']], [[480, 'IVA INCLUIDO']])
    expect(entenderRecibo(l, H)).toMatchObject({ total: 8270, seguro: true, comercio: 'Restaurant La Sirena', fecha: '2022-04-16', metodo: 'Tarjeta', categoria: 'Alimentación', extranjera: true })
    expect(nombres(l)).toEqual(['Agua 0.5 250', 'Copa de Vino 450', 'Copa G. Sangria 650', 'Ensalada La Sirena 1150', 'Paella Marinera p/p 4900', 'Tarta Choco 650', 'Cafe Solo 220'])
  })

  it('factura real con añadidos sin precio, claves de impuesto y TAX', () => {
    const f = (x: number, n: string, clave: string, t?: string): [number, string][] => [[x, n], [500, clave], ...(t ? [[680, t] as [number, string]] : [])]
    const l = foto(0.01, [[300, 'PANADERIA LA SIRENA']], [[300, '59E JOSE DE DIEGO']], [[270, 'SAN LORENZO, PUERTO RICO']], [[330, '(787) 937-2621']], [[60, '07-24-2021'], [400, '04:45 PM'], [700, 'SAT']], [[60, 'ORDER#'], [700, '045']], [[240, '** PARA AQUI **']],
      f(60, 'PASTRAMI', 'T23', '$3.75'), f(105, 'PAN AGUA', 'T23'), f(60, 'ING.QUESO SUIZO', 'T23', '$0.75'), f(105, 'ING.MAYONESA', 'T23'), f(105, 'CEBOLLA', 'T23'), f(60, 'BOTELLA DE AGUA', 'T23F', '$0.93'),
      [[60, 'SUBTOTAL W/O TAX'], [680, '$5.43']], [[60, 'TAX REDUCIDO (6%) AMOUNT'], [680, '$0.33']], [[60, 'TAX MUNICIPAL (1%) AMOUNT'], [680, '$0.05']], [[60, 'TOTAL'], [620, '$5.81']], [[60, 'SUBTOTAL'], [680, '$5.81']], [[60, 'CASH'], [660, '$20.00']], [[60, 'CHANGE'], [660, '$14.19']])
    expect(nombres(l)).toEqual(['Pastrami, pan agua 375', 'Ing.queso suizo, ing.mayonesa, cebolla 75', 'Botella de agua 93'])
    expect(entenderRecibo(l, H)).toMatchObject({ total: 581, impuestos: 38, fecha: '2021-07-24', metodo: 'Efectivo', comercio: 'Panaderia La Sirena' })
  })

  it('factura real con «4 x» y un precio mal leído, que se corrige con el total', () => {
    const f = (q: string, n: string, u: string, t: string): [number, string][] => [[60, `${q} x`], [150, n], [480, u], [620, t]]
    const l = foto(0.02, [[150, 'UFANO Y GONZALEZ S.L.']], [[150, 'CIF: B92657808']], [[60, 'MESA'], [640, '3']], [[60, 'Un.'], [150, 'Descripción'], [480, 'P.Uni'], [620, 'Total']],
      f('4', 'CUBIERTO/SERVICE', '1.20', '4.80'), f('2', 'ESPETO SARDINAS', '5.50', '.00'), f('1', 'AGUA M 1L', '2.95', '2.95'), f('1', 'COPA VINO MALAGA', '3.00', '3.00'), f('1', 'PULPO GALLEGA', '14.00', '14.00'),
      f('1', 'TIERRA Y MAR', '9.00', '9.00'), f('1', 'TARTA QUESO', '4.50', '4.60'), f('1', 'MILHOJAS CREMA', '4.50', '4.50'), [[300, 'TOTAL 53.75']], [[40, 'Base Imponible:'], [350, '48.87 IVA 10%: 4.88']])
    expect(nombres(l)).toEqual(['Cubierto/service 480', 'Espeto sardinas 1100', 'Agua m 1l 295', 'Copa vino malaga 300', 'Pulpo gallega 1400', 'Tierra y mar 900', 'Tarta queso 450', 'Milhojas crema 450'])
    expect(entenderRecibo(l, H).productos.every((p) => p.categoria === 'Alimentación')).toBe(true)
  })

  it('factura real con cantidades «1,000» y un café invitado', () => {
    const f = (q: string, n: string, u: string, t: string): [number, string][] => [[60, `${q},000 ${n}`], [560, u], [680, t]]
    const l = foto(-0.03, [[250, 'BAR LA SIRENA']], [[250, 'NIF: B17933797']], [[60, 'FACTURA:TMCOMPR.'], [330, 'TAULA:009'], [560, 'DATA:30/04/2017']], [[60, 'UNID.  DESCRIPCIO'], [560, 'PREU'], [680, 'IMPORT']],
      f('1', 'Amanida de Colors', '9,00', '9,00'), f('1', 'Gambetes de Roses', '21,00', '21,00'), f('1', 'AGUA 1/2', '2,50', '2,50'), f('2', 'SINOLS BLANC', '9,90', '19,80'), f('2', 'Crema Catalana', '5,00', '10,00'), f('3', 'CAFE', 'INVITA.', 'INVITA.'),
      [[40, 'BASE'], [330, '%IVA'], [660, 'IMP.IVA']], [[40, '56,64'], [330, '10,00'], [680, '5,66']], [[40, 'TOTAL IMPORT'], [680, '62,30']])
    expect(nombres(l)).toEqual(['Amanida de Colors 900', 'Gambetes de Roses 2100', 'Agua 1/2 250', 'Sinols blanc 1980', 'Crema Catalana 1000'])
    expect(entenderRecibo(l, H)).toMatchObject({ total: 6230, fecha: '2017-04-30', comercio: 'Bar La Sirena' })
    expect(entenderRecibo(l, H).otros).not.toContain(100000)
    expect(cuadra(l)).toBe(0)
  })

  it('muestra un precio aunque no se lea su nombre, y no confunde un precio con una cantidad', () => {
    const l = papel('Tienda Mia', '1.00 ARROZ|50.00', '~~|30.00', '7 UP|25.00', 'CAJA DE LECHE|85.00', 'TOTAL|190.00')
    expect(nombres(l)).toEqual(['Arroz 5000', 'No se lee el nombre 3000', '7 up 2500', 'Caja de leche 8500'])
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

  describe('factura larga en varias fotos', () => {
    const cosas = Array.from({ length: 40 }, (_, i) => `${['Arroz', 'Jabon', 'Leche', 'Galletas', 'Queso', 'Papel', 'Atun', 'Salsa'][i % 8]} marca ${'abcde'[Math.floor(i / 8)]!.repeat(3)}|${20 + i * 3}.00`)
    const suma = (l: string[]) => l.reduce((s, f) => s + Number(f.split('|')[1]) * 100, 0)
    const pie = (n: number) => [`TOTAL|${(n / 100).toFixed(2)}`, 'Efectivo|9,000.00']
    /** Otra distancia, otra inclinación y otro sitio en la foto. */
    const otra = (l: LineaLeida[], giro = 0.03, k = 1.4): LineaLeida[] => l.map(({ texto, ...p }) => {
      const g = (x: number, y: number) => [k * (x * Math.cos(giro) - y * Math.sin(giro)) + 90, k * (x * Math.sin(giro) + y * Math.cos(giro)) + 40] as const
      const [[x1, y1], [x2, y2], [x3, y3]] = [g(p.x1, p.y1), g(p.x2, p.y2), g(p.x3, p.y3)]
      return { texto, x1, y1, x2, y2, x3, y3 }
    })
    const revisar = (paginas: LineaLeida[][], cuantos: number, total: number) => {
      const r = entenderPaginas(paginas, H)
      expect(r.productos).toHaveLength(cuantos)
      expect(r).toMatchObject({ total, seguro: true, comercio: 'Super Largo' })
      expect(r.productos.reduce((s, p) => s + p.monto, 0)).toBe(total)
    }

    it('une dos fotos y cuenta una vez lo que sale en las dos', () => {
      revisar([papel('Super Largo', ...cosas.slice(0, 23)), otra(papel(...cosas.slice(20), ...pie(suma(cosas))))], 40, suma(cosas))
    })
    it('funciona si no se repite nada, y con tres fotos', () => {
      revisar([papel('Super Largo', ...cosas.slice(0, 20)), otra(papel(...cosas.slice(20), ...pie(suma(cosas))))], 40, suma(cosas))
      revisar([papel('Super Largo', ...cosas.slice(0, 15)), otra(papel(...cosas.slice(12, 30))), otra(papel(...cosas.slice(27), ...pie(suma(cosas))), -0.02, 0.8)], 40, suma(cosas))
    })
    it('aguanta letras mal leídas y líneas cortadas por el borde', () => {
      const mal = cosas.slice(20, 23).map((f) => f.replace('marca', 'narca'))
      revisar([papel('Super Largo', ...cosas.slice(0, 23), 'l~ ,.lI'), otra(papel('.~I l,', ...mal, ...cosas.slice(23), ...pie(suma(cosas))))], 40, suma(cosas))
    })
    it('dos productos iguales seguidos no se pierden: decide el total', () => {
      const l = [...cosas.slice(0, 10), 'Refresco cola|50.00', 'Refresco cola|50.00', 'Refresco cola|50.00', ...cosas.slice(10, 20)]
      revisar([papel('Super Largo', ...l.slice(0, 11)), papel(...l.slice(11), ...pie(suma(l)))], 23, suma(l)) // sin repetir
      revisar([papel('Super Largo', ...l.slice(0, 12)), papel(...l.slice(10), ...pie(suma(l)))], 23, suma(l)) // repitiendo dos
    })
    it('dos iguales con distinto precio son dos productos', () => {
      const l = [...cosas.slice(0, 5), 'Pan de agua|30.00', 'Pan de agua|45.00', ...cosas.slice(5, 9)]
      revisar([papel('Super Largo', ...l.slice(0, 6)), papel(...l.slice(6), ...pie(suma(l)))], 11, suma(l))
    })
  })

  const letras = (s: string) => s.toLowerCase().replace(/[^a-z]/g, '')
  describe.each(Object.keys(PAPELES))('papel %s', (como) => {
    it.each(Object.keys(FORMAS))('cada nombre con su precio en una factura de forma «%s»', (forma) => {
      let s = 7
      const azar = () => (s = (s * 16807) % 2147483647) / 2147483647
      const r = entenderRecibo(armar(forma, como, azar), H)
      expect(r.productos.map((p) => [letras(p.nombre), p.monto])).toEqual(COSAS.map((c) => [letras(c.n), forma === 'sinCentavos' ? Math.round((c.q * c.u) / 100) * 100 : c.q * c.u]))
      expect(r.seguro).toBe(true)
    })
  })

  it('un producto que se llama «total» no es el total ni corta la lista', () => {
    const r = entenderRecibo(papel('Tienda Mia', 'ARROZ|50.00', 'COLGATE TOTAL 75ML|165.00', 'JABON|30.00', 'TOTAL|245.00', 'VISA|245.00'), H)
    expect(r).toMatchObject({ total: 24500, seguro: true })
    expect(r.productos.map((p) => p.monto)).toEqual([5000, 16500, 3000])
  })

  it('separa la cantidad pegada al nombre', () => expect(entenderRecibo(papel('Tienda Mia', '2GALLETAS|118.00', '7UP|25.00', 'TOTAL|143.00'), H).productos.map((p) => p.nombre)).toEqual(['Galletas', '7up']))

  it('el total del QR ayuda a corregir los productos', () => {
    const r = entenderPaginas([papel('Tienda Mia', '2 ARROZ|50.00|50.00', 'JABON|30.00', 'T~T~L|1?0.0')], H, 13000)
    expect(r).toMatchObject({ total: 13000, seguro: true })
    expect(r.productos.map((p) => p.monto)).toEqual([10000, 3000])
  })

  it('el QR de la DGII da el total exacto, y otros enlaces se ignoran', () => {
    expect(leerQrDgii('https://ecf.dgii.gov.do/ecf/ConsultaTimbre?RncEmisor=101&ENCF=E310000000001&FechaEmision=20-12-2026&MontoTotal=1250.50&CodigoSeguridad=a')).toEqual({ total: 125050, fecha: '2026-12-20', ncf: 'E310000000001' })
    expect(leerQrDgii('https://fc.dgii.gov.do/eCF/ConsultaTimbreFC?RncEmisor=101&ENCF=E320000000001&MontoTotal=99&CodigoSeguridad=a')).toEqual({ total: 9900, ncf: 'E320000000001' })
    expect(leerQrDgii('https://dgii.gov.do.estafa.com/?MontoTotal=1')).toBeNull()
    expect(leerQrDgii('hola')).toBeNull()
  })
})

it('entiende palabras pegadas, dos puntos en los precios y un segundo intento peor no gana', () => {
  const fila = (y: number, ...t: [number, string][]) => t.map(([x, texto]) => ({ texto, x1: x, y1: y, x2: x + texto.length * 10, y2: y, x3: x, y3: y + 20 }))
  const base = [...fila(0, [0, 'Restaurant El Mar']), ...fila(40, [0, 'UNID'], [80, 'DESCRIPCION'], [300, 'PRECIO'], [400, 'IMPORTE']), ...fila(80, [80, 'Agua'], [300, '2.50'], [400, '2.50']), ...fila(120, [80, 'Paella'], [300, '24:50'], [400, '49.00'])]
  const bien = entenderRecibo([...base, ...fila(160, [0, 'FORMADEPAGOTARJETA']), ...fila(200, [0, 'TOTALAPAGAR'], [400, '51.50'])], '2026-12-23')
  expect(bien.total).toBe(5150)
  expect(bien.metodo).toBe('Tarjeta')
  expect(bien.productos.map((p) => [p.nombre, p.monto])).toEqual([['Agua', 250], ['Paella', 4900]])
  expect(calidad(bien)).toBeGreaterThan(calidad(entenderRecibo(base, '2026-12-23')))
})
