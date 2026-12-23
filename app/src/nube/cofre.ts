import { aBase64, aleatorio, deBase64 } from '../datos/cifrado'
import type { Fila } from './sincronizar'

/**
 * Cierra los datos antes de que salgan del teléfono. Supabase solo recibe texto que no puede leer.
 *
 *   tu contraseña ─┬─> "entrar": lo que se envía a Supabase para iniciar sesión
 *                  └─> "sobre":  nunca sale del teléfono; abre el sobre donde viaja la llave
 *   la llave      ───> cierra cada dato. Es al azar: cambiar la contraseña solo cambia el sobre.
 *
 * Supabase no puede sacar una clave de la otra, así que ver la primera no le sirve para leer nada.
 */
const texto = new TextEncoder()
const VUELTAS = 600_000

export interface Secretos { entrar: string; sobre: CryptoKey }
export interface Llave { id: string; bruta: string }

/** HKDF saca de un mismo secreto claves distintas que no se pueden relacionar entre sí. */
const derivar = (uso: string) => ({ name: 'HKDF', hash: 'SHA-256', salt: new Uint8Array(32), info: texto.encode(`finanzas ${uso}`) })
const AES = { name: 'AES-GCM', length: 256 }

export async function secretosDe(correo: string, contrasena: string): Promise<Secretos> {
  // El correo hace que dos personas con la misma contraseña tengan claves distintas.
  const sal = texto.encode(`finanzas-personales|${correo.trim().toLowerCase()}`)
  const base = await crypto.subtle.importKey('raw', texto.encode(contrasena.normalize('NFKC')), 'PBKDF2', false, ['deriveBits'])
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: sal, iterations: VUELTAS }, base, 256)
  const raiz = await crypto.subtle.importKey('raw', bits, 'HKDF', false, ['deriveBits', 'deriveKey'])
  return {
    // El final fijo cumple las normas de "mayúscula, número y símbolo" si algún día las activas en Supabase.
    entrar: `${aBase64(new Uint8Array(await crypto.subtle.deriveBits(derivar('entrar'), raiz, 256)))}Aa1-`,
    sobre: await crypto.subtle.deriveKey(derivar('sobre'), raiz, AES, false, ['encrypt', 'decrypt']),
  }
}

/** 'contexto' ata el texto cifrado a su sitio: si alguien lo mueve a otra fila, ya no abre. */
async function cerrar(clave: CryptoKey, contexto: string, datos: string): Promise<string> {
  const iv = aleatorio(12)
  const cifrado = await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: texto.encode(contexto) }, clave, texto.encode(datos))
  return `${aBase64(iv)}.${aBase64(new Uint8Array(cifrado))}`
}
/** null: la clave no es esa o el texto fue alterado. */
async function abrir(clave: CryptoKey, contexto: string, cerrado: string): Promise<string | null> {
  try {
    const [iv = '', cifrado = ''] = cerrado.split('.')
    return new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: deBase64(iv), additionalData: texto.encode(contexto) }, clave, deBase64(cifrado)))
  } catch { return null }
}

export const nuevaLlave = (): Llave => ({ id: crypto.randomUUID(), bruta: aBase64(aleatorio(32)) })
export const cerrarSobre = (llave: Llave, s: Secretos) => cerrar(s.sobre, `llave|${llave.id}`, llave.bruta)
export async function abrirSobre(id: string, sobre: string, s: Secretos): Promise<Llave | null> {
  const bruta = await abrir(s.sobre, `llave|${id}`, sobre)
  return bruta === null ? null : { id, bruta }
}

export interface Cofre {
  guardar(f: Omit<Fila, 'cambiado'>): Promise<{ id: string; datos: string }>
  sacar(f: { id: string; datos: string; cambiado: string }): Promise<Fila>
}
export async function abrirCofre(llave: Llave): Promise<Cofre> {
  const raiz = await crypto.subtle.importKey('raw', deBase64(llave.bruta), 'HKDF', false, ['deriveKey'])
  const clave = await crypto.subtle.deriveKey(derivar('datos'), raiz, AES, false, ['encrypt', 'decrypt'])
  const firma = await crypto.subtle.deriveKey(derivar('nombres'), raiz, { name: 'HMAC', hash: 'SHA-256', length: 256 }, false, ['sign'])
  return {
    async guardar({ tabla, id, datos }) {
      // El mismo dato da siempre el mismo código, pero el código no dice si es un gasto, una meta o un límite.
      const codigo = aBase64(new Uint8Array(await crypto.subtle.sign('HMAC', firma, texto.encode(`${tabla}|${id}`))))
      return { id: codigo, datos: await cerrar(clave, codigo, JSON.stringify([tabla, id, datos])) }
    },
    async sacar({ id: codigo, datos, cambiado }) {
      const plano = await abrir(clave, codigo, datos)
      // Lo que no abre queda sin tabla, y sincronizar() lo ignora.
      const [tabla, id, valor] = plano === null ? ['', codigo, {}] : JSON.parse(plano)
      return { tabla, id, datos: valor, cambiado }
    },
  }
}
