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
  metodo?: 'Efectivo' | 'Tarjeta'
  categoria: string
  extranjera: boolean
  productos: ProductoLeido[]
  /** Impuestos, propina y descuento escritos en la factura. Explican por qué los productos no suman el total. */
  impuestos: Centavos
  descuento: Centavos
  /** El texto tal como salió de la foto, para revisar por qué algo quedó mal. */
  leido: string[]
}

const simple = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[–—]/g, '-')
const medio = (n: number[]) => [...n].sort((a, b) => a - b)[Math.floor(n.length / 2)] ?? 0

/**
 * El lector devuelve "TOTAL" y "1,250.00" como trozos separados.
 * Aquí se endereza la foto y se juntan los trozos que están a la misma altura.
 */
export interface Fila { texto: string; alto: number; /** Dónde empieza, para reconocer lo que va metido hacia la derecha. */ x: number }
export function enFilas(lineas: LineaLeida[]): Fila[] {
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
  return filas.map((f) => ({ texto: f.sort((a, b) => a.x - b.x).map((t) => t.texto).join('  '), alto: Math.max(...f.map((t) => t.alto)), x: f[0]!.x }))
}

/** Errores que el lector repite: palabras pegadas ("TOTALAPAGAR"), "RDS" por "RD$" y "O.05" por "0.05". */
const PEGADAS: [RegExp, string][] = [
  [/t[o0]ta[l1i]\s*a\s*pagar/gi, 'TOTAL A PAGAR'], [/forma\s*de\s*pago:?/gi, 'FORMA DE PAGO '], [/iva\s*incluid[o0]/gi, 'IVA INCLUIDO'],
  [/\b(sub|gran|monto|importe)(t[o0]ta[l1i])(?=$|[\s:\d$])/gi, '$1 $2'], [/\b(t[o0]ta[l1i])(general|neto|itbis|rd\$?)/gi, '$1 $2'], [/\b(t[o0]ta[l1i]|itbis|efectivo|tarjeta)(?=\d)/gi, '$1 '],
  [/\bRDS(?=\s|\d|$)/g, 'RD$'], [/(?<![\p{L}\d.,])[oO](?=[.,]\d{2}(?!\d))/gu, '0'],
]
const despegar = (texto: string) => PEGADAS.reduce((t, [malo, bien]) => t.replace(malo, bien), texto)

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
  if (/(impuesto|itbis|\biva\b(?! incl)|\btax\b|\bbase\b|descuento|desc\.|ahorr|articulo|items?\b|exent|gravad|puntos|propina|cantidad|recibid|pagado|cambio|change|devuelta)/.test(fila) && !/a pagar/.test(fila)) return 0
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
  const resto = filas.filter((f) => !/(efectivo|cash|tender|change|recibid|entregad|cambio|devuelta|limite|balance|tel|rnc|\d\s?x\s?\d|\bgls?\b|galon)/.test(f)).flatMap(montosDe)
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
  return posibles.filter((f) => esFecha(f) && f <= hoy && diasEntre(f, hoy) < 3650)
}
function buscarFecha(filas: string[], hoy: Fecha): Fecha | undefined {
  const utiles = filas.filter((f) => !/(venc|valid|hasta|nacim)/.test(f))
  return utiles.filter((f) => /fecha|\bdat[ea]\b/.test(f)).flatMap((f) => fechasEn(f, hoy))[0] ?? utiles.flatMap((f) => fechasEn(f, hoy))[0]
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

const NO_ES_NOMBRE = /(rnc|ncf|\bcif\b|\bnif\b|\bt[lf][fn]\b|\bmesa\b|taula|order|vendedor|\btel|fecha|calle|\bc\/|\bave?\b|avenida|carretera|\bkm\b|plaza|esq|factura|comprobante|credito fiscal|consumidor|cliente|caja|cajer|www|http|@|\.com|bienvenid|gracias|hora|sucursal|santo domingo|santiago|republica|turno|ticket|recibo|total)/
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
  if (con(/\b(tarjeta|transferencia|card|visa|mastercard|master card|amex|cardnet|t\.? ?credito|t\.? ?debito)\b|\*{4}\s?\d{4}/)) return 'Tarjeta'
  return con(/\b(efectivo|cash)\b/) ? 'Efectivo' : undefined
}

const COMERCIOS: [string, RegExp][] = [
  ['Salud', /farmacia|clinica|laboratorio|hospital|optica|dental/],
  ['Transporte', /estacion|gasolin|combustible|texaco|shell|sunix|\bgulf\b|\besso\b|totalenergies|\buber\b/],
  ['Alimentación', /super\s?mercado|\bsuper\b|colmado|restaurant|pizz|burger|pollo|cafe|panader|reposter|comedor|\bbar\b|food|bravo|\bnacional\b|\bjumbo\b|la sirena/],
  ['Vivienda', /ferreter|muebler|hogar/],
  ['Entretenimiento', /\bcine|teatro/],
  ['Compras personales', /tienda|boutique|zapater|salon|peluquer|barber/],
]
/** Primero el tipo de comercio; si no dice nada, la categoría que más se repite entre los productos. */
function buscarCategoria(comercio: string, filas: string[]): string {
  const directa = COMERCIOS.find(([, r]) => r.test(simple(comercio)))?.[0]
  if (directa) return directa
  if (filas.some((f) => /\b(mesa|taula|meser[oa]|camarer[oa])\b/.test(f))) return 'Alimentación'
  const votos = new Map<string, number>()
  for (const f of filas) if (montosDe(f).length && !puntos(f)) { const c = sugerirCategoria(f); if (c !== 'Otros') votos.set(c, (votos.get(c) ?? 0) + 1) }
  return [...votos].sort((a, b) => b[1] - a[1])[0]?.[0] ?? 'Otros'
}

const FIN = /sub\s?-?\s?t[o0]ta|\bt[o0]ta[l1i]\b|itbis|impuesto|propina|gravad|exent|^\s*importe|a pagar|\biva\b|\btax\b|^\s*base\b|\bcash\b|\befectivo\b|forma de pago/
/** Títulos de las columnas: "UNID. DESCRIPCION PRECIO IMPORTE". Los productos empiezan justo debajo. */
const TITULOS = /descrip|articulo|producto|concepto|\bunid|\bcant|\bqty\b|\bitem\b/
const COLUMNA = /precio|importe?\b|p\.?\s?uni|total|valor|preu|price|amount/
/** Nunca son productos. Las de la segunda lista sí pueden serlo si traen precio: "Caja de leche 85.00". */
const NUNCA = /\b(rnc|ncf|e-ncf|cif|nif|fecha|tel|tlf|tfn|telefono|vencimiento|autorizacion|cedula|direccion)\b/
const SIN_PRECIO_NO = /\b(hora|caja|cajer[oa]|cliente|factura|mesa|taula|orden|order|ticket|vendedor|vendor)\b/
const GRATIS = /\bin[vu]it|\bgratis\b|cortesia|sin cargo/
const DESCUENTO = /descuent|\bdesc\b|\bdcto|\bdto\b|rebaja|ahorr|discount/
/** Donde se come: todo lo que venden es comida, aunque la palabra parezca otra cosa ("milhojas crema"). */
const RESTAURANTE = /restaur|pizz|burger|\bbar\b|cafe|panader|reposter|comedor|parrill|taquer|heladeria|marisqu/
const ultimo = (n: number[]) => n.at(-1) ?? 0

/** Separa la cantidad que va delante: "4 x Cubierto", "2 Paella" o "1,000 Amanida". */
function separarCantidad(fila: string): { cantidad?: number; resto: string } {
  const m = /^\s*(\d{1,3})(?:[.,](\d{2,3}))?\s*(?:x|uds?|und?)?\.?(?:\s+|(?<=[.,]\d{3}))(?!(?:gls?|lbs?|kg)\b)(?=\p{L}{3}|\p{L}{1,2}[\s.]+\p{L}{2})/iu.exec(fila)
  if (!m) return { resto: fila }
  const resto = fila.slice(m[0].length)
  // "25.00 Algo" sin otro monto detrás es un precio, no una cantidad.
  if (m[2]?.length === 2 && !montosDe(resto).length) return { resto: fila }
  return { cantidad: Number(`${m[1]}.${m[2] ?? 0}`) || undefined, resto }
}

/** Quita de la fila lo que no es el nombre: precios, cantidades, códigos de barra y claves de impuesto. */
function nombreDe(fila: string): string {
  // Entre el nombre y el precio puede haber una clave corta ("PASTRAMI  T23  $3.75") o un precio que se leyó mal ("ts,co").
  const columnas = fila.split(/\s{2,}/)
  const util = columnas.length > 1 ? columnas.filter((c, i) => i === 0 || !(/^[A-Z]?\d{1,3}[A-Z]?$/i.test(c.trim()) || (/[.,]/.test(c) && !/\p{L}{3}/u.test(c) && !montosDe(c).length))).join(' ') : fila
  const t = util
    .replace(/(rd\s?)?[$€]/gi, ' ')
    .replace(/\d+(?:[.,]\d+)?\s*(?:gls?|lbs?|kg|und?)?\s*[x@]\s*(?=\d)/gi, ' ')
    .replace(/-?\d[\d,]*[.,]\s?[\dosilb]{2}(?![\p{L}\d])-?(\s+[A-Z*]$)?/giu, ' ') // con la letra del impuesto: "450.00 E"
    .replace(/\b\d{5,}\b/g, ' ')
    .replace(/\s+/g, ' ').trim()
    .replace(/\s+T\d{1,2}[A-Z]?$/i, '')
    .replace(/^[^\p{L}\d]+|[^\p{L}\d.)%]+$/gu, '')
  if (t.replace(/[^\p{L}]/gu, '').length < 3 && !/^\d \p{L}{2}$/u.test(t)) return '' // "7 UP" sí es un nombre
  return (t.charAt(0).toUpperCase() + (t === t.toUpperCase() ? t.slice(1).toLowerCase() : t.slice(1))).slice(0, 80)
}

/** Un producto y los otros precios que podría tener según su fila. */
interface Hallado extends Producto { otros: Centavos[] }

/** Cambia uno o dos precios dudosos si así la suma da exactamente uno de los totales de la factura. */
function cuadrar(hallados: Hallado[], metas: Centavos[]): boolean {
  const suma = hallados.reduce((s, p) => s + p.monto, 0)
  if (metas.includes(suma)) return true
  const cambios = hallados.flatMap((p, i) => p.otros.map((monto) => ({ i, monto, dif: monto - p.monto }))).slice(0, 200)
  for (const meta of metas) {
    const falta = meta - suma
    const uno = cambios.find((c) => c.dif === falta)
    const dos = uno ? [uno] : cambios.flatMap((a) => { const b = cambios.find((x) => x.i > a.i && a.dif + x.dif === falta); return b ? [a, b] : [] }).slice(0, 2)
    if (!dos.length) continue
    for (const c of dos) hallados[c.i]!.monto = c.monto
    return true
  }
  return false
}

function buscarProductos(filas: Fila[], comercio: string, general: string, total?: Centavos): Pick<Recibo, 'productos' | 'impuestos' | 'descuento'> {
  const llanas = filas.map((f) => simple(f.texto).replace(/\s+/g, ' '))
  const titulos = llanas.findIndex((f) => TITULOS.test(f) && COLUMNA.test(f) && !/^\W*t[o0]ta[l1i]/.test(f) && !montosDe(f).length)
  const corte = llanas.findIndex((f, i) => i > titulos && FIN.test(f) && !TITULOS.test(f) && (montosDe(f).length > 0 || /t[o0]ta[l1i]|importe|^\s*base\b|forma de pago/.test(f)))
  const fin = corte < 0 ? filas.length : corte
  const hallados: Hallado[] = []
  const mudos: { monto: Centavos; tras: number }[] = []
  let descuento = 0
  /** Nombre que quedó sin precio: puede venir en la fila siguiente. */
  let suelto = ''
  let sueltoTras = 0
  let margen = 0
  const sinPrecio: { nombre: string; tras: number }[] = []
  const soltar = () => { if (suelto && hallados.length) sinPrecio.push({ nombre: suelto, tras: sueltoTras }); suelto = '' }

  for (let i = titulos + 1; i < fin; i++) {
    const llana = llanas[i]!
    const { cantidad, resto } = separarCantidad(filas[i]!.texto
      .replace(/(?<![\d:])(\d{1,4}):(\d{2})(?=\s*$|\s+[\d$])/g, /\bhora\b|\d[-/]\d/.test(llana) ? '$&' : '$1.$2') // "24:50" es 24.50; "04:45PM" es una hora
      .replace(/^\s*(?=\S*[o0]\S?[o0nd])[\doOTIlnD.,]{3,6}\s+(?=\p{L}{2})/u, (c) => (/[a-zA-Z]/.test(c) ? '' : c))) // "1.0no" y "ooo" son cantidades mal leídas
    const montos = montosDe(simple(resto).replace(/\s+/g, ' '))
    if (NUNCA.test(llana) || GRATIS.test(llana) || (!montos.length && SIN_PRECIO_NO.test(llana)) || filas[i]!.texto.trim().toLowerCase() === comercio.toLowerCase()) continue
    if (DESCUENTO.test(llana)) { descuento += ultimo(montosDe(llana.replace(/-/g, ' '))); continue }
    const nombre = nombreDe(resto)
    if (nombre && montos.length) {
      soltar()
      // Con dos precios, el de la derecha es el importe y el otro, el de cada unidad.
      const [monto, unidad] = [ultimo(montos), montos.at(-2)]
      const otros = [unidad && cantidad ? Math.round(unidad * cantidad) : 0, cantidad ? Math.round(monto * cantidad) : 0, unidad ?? 0]
      hallados.push({ nombre, monto, otros: [...new Set(otros)].filter((n) => n > 0 && n !== monto) })
      margen = filas[i]!.x
    } else if (nombre) {
      // Más metido hacia la derecha y sin precio: es un detalle del producto de arriba ("pan de agua", "sin cebolla").
      const anterior = hallados.at(-1)
      if (anterior && !suelto && !cantidad && filas[i]!.x > margen + filas[i]!.alto * 0.8) anterior.nombre = `${anterior.nombre}, ${nombre.toLowerCase()}`.slice(0, 80)
      else { soltar(); suelto = nombre; sueltoTras = hallados.length }
    } else if (montos.length && suelto) {
      // "2 x 185.50  371.00" trae el importe; "5.120 x 293.10" hay que multiplicarlo.
      const por = /(\d+(?:\.\d+)?)\s?(?:gls?|lbs?|kg|und?)?\s?[x@]\s?\d/.exec(llana)
      hallados.push({ nombre: suelto, monto: por && montos.length === 1 ? Math.round(Number(por[1]) * montos[0]!) : ultimo(montos), otros: [] })
      suelto = ''
    } else if (montos.length && hallados.length) mudos.push({ monto: ultimo(montos), tras: hallados.length })
  }
  soltar()

  const abajo = llanas.slice(fin)
  const mayor = (r: RegExp) => Math.max(0, ...abajo.filter((f) => r.test(f) && !/a pagar|gravad|exent|base/.test(f)).map((f) => ultimo(montosDe(f))))
  for (const f of abajo) if (DESCUENTO.test(f)) descuento = Math.max(descuento, ultimo(montosDe(f.replace(/-/g, ' '))))
  // El primer subtotal es antes de impuestos. Algunas cajas escriben otro después del total.
  const subtotal = abajo.filter((f) => /sub\s?-?\s?t[o0]ta/.test(f)).flatMap(montosDe)[0] ?? 0
  const escritos = mayor(/itbis|impuesto/) + mayor(/propina|\bley\b|servicio/)
  const impuestos = subtotal && total && total > subtotal ? total - subtotal : escritos

  const metas = [...new Set([subtotal, total ?? 0, total ? total - impuestos + descuento : 0, total ? total + descuento : 0])].filter((n) => n > 0)
  const ponerMudos = () => [...mudos].reverse().forEach((m) => hallados.splice(m.tras, 0, { nombre: 'No se lee el nombre', monto: m.monto, otros: [] }))
  const sinNombre = mudos.reduce((s, m) => s + m.monto, 0)
  const suma = hallados.reduce((s, p) => s + p.monto, 0)
  if (mudos.length && metas.includes(suma + sinNombre)) ponerMudos() // con ellos cuadra exacto: no hay nada que corregir
  else if (!cuadrar(hallados, metas) && metas.length) {
    const falta = metas[0]! - suma
    // Si un solo producto quedó sin precio, es justo lo que falta.
    if (sinPrecio.length === 1 && falta > 0) hallados.splice(sinPrecio[0]!.tras, 0, { nombre: sinPrecio[0]!.nombre, monto: falta, otros: [] })
    // Precios cuyo nombre no se pudo leer: se muestran para que los completes, si caben en el total.
    else if (mudos.length && sinNombre <= falta) ponerMudos()
  }

  const deComer = RESTAURANTE.test(simple(comercio)) || llanas.some((f) => /\b(mesa|taula|meser[oa]|camarer[oa])\b/.test(f))
  const productos = hallados.filter((p) => p.monto > 0).slice(0, 200).map(({ nombre, monto }) => {
    const c = deComer ? 'Alimentación' : sugerirCategoria(nombre)
    return { nombre, monto, categoria: c === 'Otros' ? general : c }
  })
  return { productos, impuestos, descuento }
}

/** Qué tan buena fue la lectura. Sirve para elegir entre dos intentos con la misma foto. */
export function calidad(r: Recibo): number {
  const suma = r.productos.reduce((s, p) => s + p.monto, 0)
  const cuadra = !!r.total && suma > 0 && [r.total, r.total - r.impuestos, r.total + r.descuento, r.total - r.impuestos + r.descuento].some((n) => Math.abs(n - suma) <= 100)
  const sinLeer = r.productos.filter((p) => p.nombre === 'No se lee el nombre').length
  return (cuadra ? 100 : 0) + (r.seguro ? 40 : 0) + (r.fecha ? 5 : 0) + Math.min(20, r.productos.length) - sinLeer * 3
}
/** Con esto ya no hace falta un segundo intento. */
export const BUENA = 140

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

/* ---------- Facturas largas, en varias fotos ---------- */

const soloLetras = (s: string) => simple(s).replace(/[^a-z\d]/g, '')
/** Letras que hay que cambiar para pasar de un texto al otro. */
function distancia(a: string, b: string): number {
  let previa = Array.from({ length: b.length + 1 }, (_, j) => j)
  for (let i = 1; i <= a.length; i++) {
    const fila = [i]
    for (let j = 1; j <= b.length; j++) fila.push(Math.min(previa[j]! + 1, fila[j - 1]! + 1, previa[j - 1]! + (a[i - 1] === b[j - 1] ? 0 : 1)))
    previa = fila
  }
  return previa[b.length]!
}
/** ¿Es la misma línea del papel? El lector falla alguna letra, pero si el precio cambia es otro producto. */
function mismaFila(a: string, b: string): boolean {
  const [x, y] = [soloLetras(a), soloLetras(b)]
  const largo = Math.max(x.length, y.length)
  if (Math.min(x.length, y.length) < 3) return false
  const [m, n] = [montosDe(simple(a)).at(-1), montosDe(simple(b)).at(-1)]
  if (m && n && m !== n) return false
  return distancia(x, y) <= largo * 0.25
}

/**
 * Dónde se pisan dos fotos: el final de la primera con el comienzo de la segunda, de más a menos parecido.
 * Cada respuesta dice cuántas filas valen de la primera y desde cuál se sigue en la segunda.
 * Las líneas cortadas por el borde de la foto no se parecen a nada: restan un punto y quedan fuera.
 */
function empalmes(arriba: Fila[], abajo: Fila[]): { hasta: number; desde: number }[] {
  const [n, m] = [arriba.length, abajo.length]
  type Celda = { puntos: number; pares: [number, number][] }
  let previa: Celda[] = Array.from({ length: m + 1 }, (_, j) => ({ puntos: -j, pares: [] }))
  for (let i = 1; i <= n; i++) {
    const fila: Celda[] = [{ puntos: 0, pares: [] }] // empezar más abajo en la primera foto no cuesta nada
    for (let j = 1; j <= m; j++) {
      const [d, u, l] = [previa[j - 1]!, previa[j]!, fila[j - 1]!]
      const igual = mismaFila(arriba[i - 1]!.texto, abajo[j - 1]!.texto)
      const juntas: Celda = { puntos: d.puntos + (igual ? 2 : -1), pares: igual ? [...d.pares, [i, j]] : d.pares }
      const salto = u.puntos >= l.puntos ? u : l
      fila.push(juntas.puntos >= salto.puntos - 1 ? juntas : { puntos: salto.puntos - 1, pares: salto.pares })
    }
    previa = fila
  }
  const cortes = previa.filter((c) => c.puntos > 0 && c.pares.length).sort((a, b) => b.puntos - a.puntos)
    // Se cambia de foto en medio de lo repetido, lejos de los dos bordes.
    .map((c) => { const [hasta, desde] = c.pares[Math.floor(c.pares.length / 2)]!; return { hasta, desde } })
  return cortes.filter((c, i) => cortes.findIndex((x) => x.hasta - x.desde === c.hasta - c.desde) === i)
}

/** Lleva las filas al tamaño de letra de la primera foto: cada una se toma desde una distancia distinta. */
function igualar(filas: Fila[], alto: number): Fila[] {
  const escala = alto / (medio(filas.map((f) => f.alto)) || alto || 1)
  const borde = Math.min(...filas.map((f) => f.x))
  return filas.map((f) => ({ ...f, alto: f.alto * escala, x: (f.x - borde) * escala }))
}

/**
 * Una factura en varias fotos, de arriba abajo. Lo que sale en dos fotos se cuenta una sola vez.
 * Si compraste dos cosas iguales seguidas hay varias formas de unirlas: gana la que da justo el total.
 */
export function entenderPaginas(paginas: LineaLeida[][], hoy: Fecha): Recibo {
  const hojas = paginas.map(aFilas).filter((f) => f.length)
  if (hojas.length < 2) return entenderFilas(hojas[0] ?? [], hoy)
  const alto = medio(hojas[0]!.map((f) => f.alto))
  let formas: Fila[][] = [igualar(hojas[0]!, alto)]
  for (const hoja of hojas.slice(1)) {
    const abajo = igualar(hoja, alto)
    formas = formas.flatMap((arriba) => [
      ...empalmes(arriba, abajo).slice(0, 3).map(({ hasta, desde }) => [...arriba.slice(0, hasta), ...abajo.slice(desde)]),
      [...arriba, ...abajo], // las fotos no se pisan
    ])
  }
  const recibos = formas.map((f) => entenderFilas(f, hoy))
  return recibos.find((r) => calidad(r) >= 100) ?? recibos[0]!
}

const aFilas = (lineas: LineaLeida[]) => enFilas(lineas.map((l) => ({ ...l, texto: despegar(l.texto) })))
export const entenderRecibo = (lineas: LineaLeida[], hoy: Fecha): Recibo => entenderFilas(aFilas(lineas), hoy)

function entenderFilas(filas: Fila[], hoy: Fecha): Recibo {
  const textos = filas.map((f) => simple(f.texto))
  const comercio = buscarComercio(filas)
  const { total, seguro } = buscarTotal(textos)
  const categoria = buscarCategoria(comercio ?? '', textos)
  const otros = [...new Set(textos.flatMap((f) => montosDe(separarCantidad(f).resto)))].filter((n) => n !== total).sort((a, b) => b - a).slice(0, 4)
  return {
    total, seguro, otros, comercio, leido: filas.map((f) => f.texto),
    fecha: buscarFecha(textos, hoy),
    ncf: buscarNcf(textos),
    metodo: buscarMetodo(textos),
    categoria,
    ...buscarProductos(filas, comercio ?? '', categoria, total),
    extranjera: textos.some((f) => (puntos(f) > 0 && /(us\$|usd|dolar|eur|€)/.test(f)) || /\biva\b|\btax\b|puerto rico/.test(f)), // aquí se escribe ITBIS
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
