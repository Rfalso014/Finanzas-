import { esquemaFactura, type FacturaRecibida } from './factura'

/**
 * Formato de cada código:  FP1|parte|total|grupo|datos
 *  - FP1:    "Finanzas Personales, versión 1". Permite ignorar cualquier otro QR.
 *  - grupo:  identifica a qué factura pertenece cada parte.
 *  - datos:  JSON comprimido (deflate) y escrito en base64url.
 */
const PREFIJO = 'FP1'
export const MAXIMO_POR_CODIGO = 700
const MAXIMO_PARTES = 40
const MAXIMO_JSON = 200_000

const aUrl = (b: Uint8Array) => {
  let s = ''
  for (const n of b) s += String.fromCharCode(n)
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}
const deUrl = (s: string) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0))

async function pasar(datos: Uint8Array<ArrayBuffer>, transformacion: CompressionStream | DecompressionStream, limite = Infinity): Promise<Uint8Array<ArrayBuffer>> {
  const lector = new Blob([datos]).stream().pipeThrough(transformacion).getReader()
  const trozos: Uint8Array[] = []
  let total = 0
  for (;;) {
    const { done, value } = await lector.read()
    if (done) break
    total += value.length
    // Un código malicioso podría inflarse sin fin y agotar la memoria.
    if (total > limite) { await lector.cancel(); throw new Error('Demasiados datos') }
    trozos.push(value)
  }
  const r = new Uint8Array(total)
  let i = 0
  for (const t of trozos) { r.set(t, i); i += t.length }
  return r
}

export async function aCodigos(factura: FacturaRecibida, maximo = MAXIMO_POR_CODIGO): Promise<string[]> {
  const datos = aUrl(await pasar(new TextEncoder().encode(JSON.stringify(factura)), new CompressionStream('deflate')))
  const partes = datos.match(new RegExp(`.{1,${maximo}}`, 'g')) ?? []
  const grupo = factura.id.replace(/[^\w]/g, '').slice(0, 8)
  return partes.map((p, i) => [PREFIJO, i + 1, partes.length, grupo, p].join('|'))
}

/** Reúne las partes en cualquier orden, aunque la cámara lea la misma varias veces. */
export class Lector {
  private grupo = ''
  private partes = new Map<number, string>()
  total = 0

  get leidas() { return this.partes.size }

  /** Devuelve la factura al completar todas las partes; antes, null. */
  async agregar(texto: string): Promise<FacturaRecibida | null> {
    const m = /^FP1\|(\d{1,2})\|(\d{1,2})\|(\w{1,8})\|([\w-]+)$/.exec(texto)
    if (!m) throw new Error('Este código no es del lector de facturas.')
    const [parte, total, grupo, datos] = [Number(m[1]), Number(m[2]), m[3]!, m[4]!]
    if (total < 1 || total > MAXIMO_PARTES || parte < 1 || parte > total) throw new Error('El código está dañado.')
    // Código de otra factura: se empieza de nuevo.
    if (grupo !== this.grupo || total !== this.total) { this.grupo = grupo; this.total = total; this.partes.clear() }
    this.partes.set(parte, datos)
    if (this.partes.size < total) return null

    const junto = Array.from({ length: total }, (_, i) => this.partes.get(i + 1)).join('')
    this.partes.clear()
    let json: string
    try {
      json = new TextDecoder().decode(await pasar(deUrl(junto), new DecompressionStream('deflate'), MAXIMO_JSON))
    } catch {
      throw new Error('El código está dañado. Vuelve a escanearlo.')
    }
    return leerFactura(json)
  }
}

/** Entrada común del QR y del archivo. */
export function leerFactura(json: string): FacturaRecibida {
  let crudo: unknown
  try { crudo = JSON.parse(json) } catch { throw new Error('El archivo no tiene una factura válida.') }
  const r = esquemaFactura.safeParse(crudo)
  if (!r.success) {
    const suma = r.error.issues.some((i) => i.message.includes('suman'))
    throw new Error(suma ? 'Los productos no suman el total. Corrígelo en la PC.' : 'La factura está incompleta.')
  }
  return r.data
}
