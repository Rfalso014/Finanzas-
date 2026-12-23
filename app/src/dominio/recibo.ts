import { sugerirCategoria } from './clasificar'
import { leerMonto, type Centavos } from './dinero'
import { diasEntre, esFecha, type Fecha } from './fechas'
import type { Producto } from './tipos'

/** Una línea leída de la foto y tres de sus esquinas: arriba izquierda, arriba derecha y abajo izquierda. */
export interface LineaLeida { texto: string; x1: number; y1: number; x2: number; y2: number; x3: number; y3: number }

export interface ProductoLeido extends Producto { categoria: string }

/** Lo que se pudo entender. Lo que falta queda vacío: es mejor preguntar que inventar. */
export interface Recibo {
  total?: Centavos
  /** false: se encontró un monto, pero ninguna línea decía claramente que fuera el total. */
  seguro: boolean
  /** Otros montos de la factura, por si el total no era ese. */
  otros: Centavos[]
  fecha?: Fecha
  comercio?: string
  ncf?: string
  metodo?: 'Efectivo' | 'Tarjeta' | 'Transferencia'
  categoria: string
  extranjera: boolean
  productos: ProductoLeido[]
  /** Impuestos, propina y descuento escritos en la factura. Explican por qué los productos no suman el total. */
  impuestos: Centavos
  descuento: Centavos
}

const simple = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[–—]/g, '-')
const medio = (n: number[]) => [...n].sort((a, b) => a - b)[Math.floor(n.length / 2)] ?? 0

/**
 * El lector devuelve "TOTAL" y "1,250.00" como trozos separados.
 * Aquí se endereza la foto y se juntan los trozos que están a la misma altura.
 */
export function enFilas(lineas: LineaLeida[]): { texto: string; alto: number }[] {
  // Las líneas largas dicen mejor cuánto está girada la foto.
  const largas = lineas.filter((l) => l.texto.length > 4)
  const giro = medio((largas.length ? largas : lineas).map((l) => Math.atan2(l.y2 - l.y1, l.x2 - l.x1)))
  const [c, s] = [Math.cos(-giro), Math.sin(-giro)]
  const trozos = lineas.map((l) => {
    const [mx, my] = [(l.x2 + l.x3) / 2, (l.y2 + l.y3) / 2] // el centro del rectángulo
    return { texto: l.texto.trim(), alto: Math.hypot(l.x3 - l.x1, l.y3 - l.y1), x: l.x1 * c - l.y1 * s, y: mx * s + my * c }
  }).filter((t) => t.texto).sort((a, b) => a.y - b.y)

  const filas: (typeof trozos)[] = []
  for (const t of trozos) {
    const ultima = filas[filas.length - 1]
    const centro = ultima && ultima.reduce((n, x) => n + x.y, 0) / ultima.length
    if (ultima && Math.abs(t.y - centro!) < 0.55 * Math.min(t.alto, medio(ultima.map((x) => x.alto)))) ultima.push(t)
    else filas.push([t])
  }
  return filas.map((f) => ({ texto: f.sort((a, b) => a.x - b.x).map((t) => t.texto).join('  '), alto: Math.max(...f.map((t) => t.alto)) }))
}

/** Letras que el lector confunde con cifras. */
const CIFRA: Record<string, string> = { o: '0', s: '5', i: '1', l: '1', b: '8' }
const aCifras = (s: string) => s.replace(/[osilb]/gi, (c) => CIFRA[c.toLowerCase()]!)

/** Montos con centavos o con separador de miles. "12" o "8095551234" no son montos: son cantidades, teléfonos o códigos. */
export function montosDe(fila: string): Centavos[] {
  // "465. so" es 465.50 y "1, soo.oo" es 1,500.00. Solo se corrige detrás de una cifra y una coma o un punto.
  const corregir = (s: string) => s.replace(/(?<=\d\s?[.,]\s?)[\dosilb]{2,3}(?![\p{L}\d])/giu, (b) => (/^(los|sol)$/i.test(b) ? b : aCifras(b)))
  const limpia = corregir(corregir(fila))
    .replace(/(\d)\s?([.,])\s?(?=\d{2,3}(?!\d))/g, '$1$2')
  const r: Centavos[] = []
  for (const [m] of limpia.matchAll(/(?<![\d.,/-])\d{1,3}(?:[.,]\d{3})+[.,]\d{2}(?![\d/-])|(?<![\d.,/-])\d{1,3}(?:,\d{3})+(?![\d.,/-])|(?<![\d.,/-])\d{1,7}[.,]\d{2}(?![\d/-])/g)) {
    // "5.120" con punto y sin centavos no se acepta: aquí el punto es decimal, así que son galones o libras.
    const conDecimales = /[.,]\d{2}$/.test(m)
    const cifras = m.replace(/[.,]/g, '')
    const n = leerMonto(conDecimales ? `${cifras.slice(0, -2)}.${cifras.slice(-2)}` : cifras)
    if (n) r.push(n)
  }
  return r
}

const TOTAL = /\bt[o0]ta[l1i]\b/
/** Cuánto se parece una fila a la del total. 0: no lo es. */
function puntos(fila: string): number {
  if (/sub\s?-?\s?t[o0]ta/.test(fila)) return 0
  if (/(impuesto|itbis|descuento|desc\.|ahorr|articulo|items?\b|exent|gravad|puntos|propina|cantidad|recibid|pagado|cambio|devuelta)/.test(fila) && !/a pagar/.test(fila)) return 0
  const total = TOTAL.test(fila)
  if (/a pagar/.test(fila)) return total ? 100 : 80
  if (total && /(general|gran|neto|rd\$?|monto)/.test(fila)) return 95
  if (total) return 90
  return /^(importe|monto|valor)\b/.test(fila) ? 50 : 0
}

function buscarTotal(filas: string[]): { total?: Centavos; seguro: boolean } {
  let mejor = { total: 0, puntos: 0 }
  filas.forEach((f, i) => {
    const p = puntos(f)
    if (!p) return
    // El monto puede venir debajo, solo en su propia fila.
    const debajo = filas[i + 1] ?? ''
    const n = montosDe(f).at(-1) ?? (/[a-z]{3}/.test(debajo) ? undefined : montosDe(debajo).at(-1))
    // Con dos totales iguales de claros manda el mayor: el otro suele ser antes de impuestos.
    if (n && (p > mejor.puntos || (p === mejor.puntos && n > mejor.total))) mejor = { total: n, puntos: p }
  })
  if (mejor.total) return { total: mejor.total, seguro: mejor.puntos >= 80 }
  // Sin la palabra "total": el mayor de los montos, menos el efectivo entregado y la devuelta.
  const resto = filas.filter((f) => !/(efectivo|recibid|entregad|cambio|devuelta|limite|balance|tel|rnc|\d\s?x\s?\d|\bgls?\b|galon)/.test(f)).flatMap(montosDe)
  return resto.length ? { total: Math.max(...resto), seguro: false } : { seguro: false }
}

const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic']
const numeroDeMes = (m: string) => { const i = MESES.indexOf(m.slice(0, 3)); return i < 0 ? { jan: 1, apr: 4, aug: 8, dec: 12 }[m.slice(0, 3)] ?? 0 : i + 1 }

function fechasEn(fila: string, hoy: Fecha): Fecha[] {
  const armar = (a: number, m: number, d: number) => `${a < 100 ? 2000 + a : a}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`
  const posibles: Fecha[] = []
  for (const m of fila.matchAll(/(?<!\d)(20\d{2})[-/.](\d{1,2})[-/.](\d{1,2})(?!\d)/g)) posibles.push(armar(+m[1]!, +m[2]!, +m[3]!))
  for (const m of fila.matchAll(/(?<![\d/.-])(\d{1,2})\s?([-/.])\s?(\d{1,2})\s?\2\s?(20\d{2}|\d{2})(?!\d)/g)) {
    // En República Dominicana va primero el día. Algunas cajas lo escriben al revés: se prueba si lo normal no puede ser.
    posibles.push(armar(+m[4]!, +m[3]!, +m[1]!), armar(+m[4]!, +m[1]!, +m[3]!))
  }
  for (const m of fila.matchAll(/(?<!\d)(\d{1,2})[\s/.-]*(?:de\s+)?([a-z]{3,10})\.?[\s/.,-]*(?:del?\s+)?(20\d{2}|\d{2})(?!\d)/g)) posibles.push(armar(+m[3]!, numeroDeMes(m[2]!), +m[1]!))
  for (const m of fila.matchAll(/\b([a-z]{3,10})\.?\s+(\d{1,2}),?\s+(20\d{2})(?!\d)/g)) posibles.push(armar(+m[3]!, numeroDeMes(m[1]!), +m[2]!))
  return posibles.filter((f) => esFecha(f) && f <= hoy && diasEntre(f, hoy) < 730)
}
function buscarFecha(filas: string[], hoy: Fecha): Fecha | undefined {
  const utiles = filas.filter((f) => !/(venc|valid|hasta|nacim)/.test(f))
  return utiles.filter((f) => /fecha|date/.test(f)).flatMap((f) => fechasEn(f, hoy))[0] ?? utiles.flatMap((f) => fechasEn(f, hoy))[0]
}

/** NCF: B y 10 cifras. Factura electrónica (e-NCF): E y 12 cifras. */
function buscarNcf(filas: string[]): string | undefined {
  for (const f of filas) {
    const m = /(?<![a-z0-9])([be])\s?((?:[\dosilb]\s?){10,12})(?![\dosilb])/.exec(f)
    const leido = m?.[2]!.replace(/\s/g, '') ?? ''
    const cifras = aCifras(leido)
    if (m && leido.replace(/\D/g, '').length >= 8 && cifras.length === (m[1] === 'b' ? 10 : 12)) return m[1]!.toUpperCase() + cifras
  }
}

const NO_ES_NOMBRE = /(rnc|ncf|\btel|fecha|calle|\bc\/|\bave?\b|avenida|carretera|\bkm\b|plaza|esq|factura|comprobante|credito fiscal|consumidor|cliente|caja|cajer|www|http|@|\.com|bienvenid|gracias|hora|sucursal|santo domingo|santiago|republica|turno|ticket|recibo|total)/
function buscarComercio(filas: { texto: string; alto: number }[]): string | undefined {
  const arriba = filas.slice(0, 8)
  const rnc = arriba.findIndex((f) => /\brnc\b/.test(simple(f.texto)))
  const candidatas = arriba.slice(0, rnc > 0 ? rnc : undefined).filter((f) => {
    const letras = f.texto.replace(/[^\p{L}]/gu, '').length
    return letras >= 3 && letras >= f.texto.replace(/\s/g, '').length * 0.6 && !NO_ES_NOMBRE.test(simple(f.texto))
  })
  // El nombre suele ir en letra más grande. Si todas son parecidas, vale la primera.
  const mayor = candidatas.reduce<(typeof candidatas)[number] | undefined>((a, b) => (!a || b.alto > a.alto * 1.3 ? b : a), undefined)
  if (!mayor) return
  const t = mayor.texto.replace(/\s+/g, ' ').replace(/^[^\p{L}\d]+|[^\p{L}\d.)]+$/gu, '').slice(0, 60)
  return t === t.toUpperCase() ? t.toLowerCase().replace(/(^|[\s.&-])(\p{L})/gu, (_, a: string, b: string) => a + b.toUpperCase()) : t
}

function buscarMetodo(filas: string[]): Recibo['metodo'] {
  const con = (r: RegExp) => filas.some((f) => r.test(f) && !/(credito fiscal|aceptamos)/.test(f))
  if (con(/\b(tarjeta|visa|mastercard|master card|amex|cardnet|t\.? ?credito|t\.? ?debito)\b|\*{4}\s?\d{4}/)) return 'Tarjeta'
  if (con(/\btransferencia\b/)) return 'Transferencia'
  return con(/\b(efectivo|cash)\b/) ? 'Efectivo' : undefined
}

const COMERCIOS: [string, RegExp][] = [
  ['Salud', /farmacia|clinica|laboratorio|hospital|optica|dental/],
  ['Transporte', /estacion|gasolin|combustible|texaco|shell|sunix|\bgulf\b|\besso\b|totalenergies|\buber\b/],
  ['Alimentación', /super\s?mercado|\bsuper\b|colmado|restaurant|pizz|burger|pollo|cafe|panader|reposter|comedor|food|bravo|\bnacional\b|\bjumbo\b|la sirena/],
  ['Vivienda', /ferreter|muebler|hogar/],
  ['Entretenimiento', /\bcine|\bbar\b|teatro/],
  ['Compras personales', /tienda|boutique|zapater|salon|peluquer|barber/],
]
/** Primero el tipo de comercio; si no dice nada, la categoría que más se repite entre los productos. */
function buscarCategoria(comercio: string, filas: string[]): string {
  const directa = COMERCIOS.find(([, r]) => r.test(simple(comercio)))?.[0]
  if (directa) return directa
  const votos = new Map<string, number>()
  for (const f of filas) if (montosDe(f).length && !puntos(f)) { const c = sugerirCategoria(f); if (c !== 'Otros') votos.set(c, (votos.get(c) ?? 0) + 1) }
  return [...votos].sort((a, b) => b[1] - a[1])[0]?.[0] ?? 'Otros'
}

const FIN = /sub\s?-?\s?t[o0]ta|\bt[o0]ta[l1i]\b|itbis|impuesto|propina|gravad|exent|^\s*importe|a pagar/
const NO_ES_PRODUCTO = /\b(rnc|ncf|e-ncf|fecha|tel|telefono|hora|caja|cajer[oa]|cliente|vencimiento|factura|autorizacion|mesa|orden|ticket|cedula|direccion)\b/
const DESCUENTO = /descuent|\bdesc\b|\bdcto|rebaja|ahorr/
const ultimo = (n: number[]) => n.at(-1) ?? 0

/** Quita de la fila lo que no es el nombre: precios, cantidades y códigos de barra. */
function nombreDe(fila: string): string {
  const t = fila
    .replace(/(rd\s?)?\$/gi, ' ')
    .replace(/\d+(?:[.,]\d+)?\s?(?:gls?|lbs?|kg|und?)?\s?[x@]\s?(?=\d)/gi, ' ')
    .replace(/-?\d[\d,]*[.,]\s?[\dosilb]{2}(?![\p{L}\d])-?(\s+[A-Z*]$)?/giu, ' ') // con la letra del impuesto: "450.00 E"
    .replace(/\b\d{5,}\b/g, ' ')
    .replace(/\s+/g, ' ').trim()
    .replace(/^\d{1,3}\s+(?=\p{L}{3})/u, '') // "3 Refrescos": la cantidad de delante
    .replace(/^[^\p{L}\d]+|[^\p{L}\d.)%]+$/gu, '')
  if (t.replace(/[^\p{L}]/gu, '').length < 3) return ''
  return (t.charAt(0).toUpperCase() + (t === t.toUpperCase() ? t.slice(1).toLowerCase() : t.slice(1))).slice(0, 80)
}

function buscarProductos(filas: string[], comercio: string, general: string, total?: Centavos): Pick<Recibo, 'productos' | 'impuestos' | 'descuento'> {
  const llanas = filas.map(simple)
  // Los encabezados ("Descripción  ITBIS  Valor") nombran los impuestos, pero no traen montos.
  const corte = llanas.findIndex((f) => FIN.test(f) && !/descrip|\bcant|precio/.test(f) && (montosDe(f).length > 0 || /t[o0]ta[l1i]|importe/.test(f)))
  const fin = corte < 0 ? filas.length : corte
  const hallados: Producto[] = []
  let descuento = 0
  /** Nombre que quedó sin precio: puede venir en la fila siguiente. */
  let suelto = ''
  let sueltoTras = 0
  const sinPrecio: { nombre: string; tras: number }[] = []
  const soltar = () => { if (suelto && hallados.length) sinPrecio.push({ nombre: suelto, tras: sueltoTras }); suelto = '' }

  for (let i = 0; i < fin; i++) {
    const [fila, llana] = [filas[i]!, llanas[i]!]
    if (NO_ES_PRODUCTO.test(llana) || filas[i]!.trim().toLowerCase() === comercio.toLowerCase()) continue
    const montos = montosDe(llana)
    if (DESCUENTO.test(llana)) { descuento += ultimo(montosDe(llana.replace(/-/g, ' '))); continue }
    const nombre = nombreDe(fila)
    const cantidad = /(\d+(?:\.\d+)?)\s?(?:gls?|lbs?|kg|und?)?\s?[x@]\s?\d/.exec(llana)
    if (nombre && montos.length) { soltar(); hallados.push({ nombre, monto: ultimo(montos) }) }
    else if (nombre) { soltar(); suelto = nombre; sueltoTras = hallados.length }
    else if (montos.length && suelto) {
      // "2 x 185.50  371.00" trae el importe; "5.120 x 293.10" hay que multiplicarlo.
      hallados.push({ nombre: suelto, monto: cantidad && montos.length === 1 ? Math.round(Number(cantidad[1]) * montos[0]!) : ultimo(montos) })
      suelto = ''
    }
  }
  soltar()

  const abajo = llanas.slice(fin)
  const mayor = (r: RegExp) => Math.max(0, ...abajo.filter((f) => r.test(f) && !/a pagar|gravad|exent/.test(f)).map((f) => ultimo(montosDe(f))))
  const impuestos = mayor(/itbis|impuesto/) + mayor(/propina|\bley\b|servicio/)
  for (const f of abajo) if (DESCUENTO.test(f)) descuento = Math.max(descuento, ultimo(montosDe(f.replace(/-/g, ' '))))

  // Si un solo producto quedó sin precio, es justo lo que falta para el subtotal.
  const subtotal = ultimo(abajo.filter((f) => /sub\s?-?\s?t[o0]ta/.test(f)).flatMap(montosDe)) || (total ? total - impuestos + descuento : 0)
  const falta = subtotal - hallados.reduce((s, p) => s + p.monto, 0)
  if (sinPrecio.length === 1 && falta > 0) hallados.splice(sinPrecio[0]!.tras, 0, { nombre: sinPrecio[0]!.nombre, monto: falta })

  const productos = hallados.filter((p) => p.monto > 0).slice(0, 80).map((p) => {
    const c = sugerirCategoria(p.nombre)
    return { ...p, categoria: c === 'Otros' ? general : c }
  })
  return { productos, impuestos, descuento }
}

export interface GastoDeRecibo { categoria: string; monto: Centavos; productos?: Producto[] }
/**
 * Junta los productos de cada categoría. Los impuestos se reparten según lo que costó cada uno, sin perder un centavo.
 * null: los productos suman más que el total y ningún descuento lo explica.
 */
export function repartir(productos: ProductoLeido[], total: Centavos, descuento: Centavos): GastoDeRecibo[] | null {
  const suma = productos.reduce((s, p) => s + p.monto, 0)
  const resto = total - suma
  if (suma <= 0 || total <= 0 || resto < -descuento) return null
  const grupos = new Map<string, Required<GastoDeRecibo>>()
  for (const { nombre, monto, categoria } of productos) {
    const g = grupos.get(categoria) ?? { categoria, monto: 0, productos: [] }
    g.monto += monto
    g.productos.push({ nombre, monto })
    grupos.set(categoria, g)
  }
  const lista = [...grupos.values()].sort((a, b) => b.monto - a.monto)
  const partes = lista.map((g) => Math.trunc((resto * g.monto) / suma))
  // Lo que se pierde al redondear va a la categoría más grande.
  partes[0]! += resto - partes.reduce((a, b) => a + b, 0)
  lista.forEach((g, i) => {
    if (!partes[i]) return
    g.monto += partes[i]!
    g.productos.push({ nombre: resto > 0 ? 'Impuestos y otros' : 'Descuento', monto: partes[i]! })
  })
  return lista.every((g) => g.monto > 0) ? lista : null
}

export function entenderRecibo(lineas: LineaLeida[], hoy: Fecha): Recibo {
  const filas = enFilas(lineas)
  const textos = filas.map((f) => simple(f.texto))
  const comercio = buscarComercio(filas)
  const { total, seguro } = buscarTotal(textos)
  const categoria = buscarCategoria(comercio ?? '', textos)
  const otros = [...new Set(textos.flatMap(montosDe))].filter((n) => n !== total).sort((a, b) => b - a).slice(0, 4)
  return {
    total, seguro, otros, comercio,
    fecha: buscarFecha(textos, hoy),
    ncf: buscarNcf(textos),
    metodo: buscarMetodo(textos),
    categoria,
    ...buscarProductos(filas.map((f) => f.texto.replace(/\s+/g, ' ')), comercio ?? '', categoria, total),
    extranjera: textos.some((f) => puntos(f) > 0 && /(us\$|usd|dolar|eur|€)/.test(f)),
  }
}

/** El QR de una factura electrónica es un enlace de la DGII con el total escrito dentro: ahí no hay nada que adivinar. */
export function leerQrDgii(texto: string): Pick<Recibo, 'total' | 'fecha' | 'ncf'> | null {
  let u: URL
  try { u = new URL(texto) } catch { return null }
  if (u.hostname !== 'dgii.gov.do' && !u.hostname.endsWith('.dgii.gov.do')) return null
  const d = new Map([...u.searchParams].map(([k, v]) => [k.toLowerCase(), v.trim()]))
  const total = leerMonto(d.get('montototal') ?? '')
  if (!total) return null
  const f = /^(\d{2})-(\d{2})-(\d{4})/.exec(d.get('fechaemision') ?? '')
  const fecha = f ? `${f[3]}-${f[2]}-${f[1]}` : ''
  return { total, ...(esFecha(fecha) && { fecha }), ...(d.get('encf') && { ncf: d.get('encf')!.toUpperCase().slice(0, 20) }) }
}
