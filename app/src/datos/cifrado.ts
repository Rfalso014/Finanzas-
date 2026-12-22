/** Utilidades de cifrado. Todo usa Web Crypto, que ya viene en el navegador. */
const texto = new TextEncoder()

export const aBase64 = (b: Uint8Array) => {
  let s = ''
  for (const n of b) s += String.fromCharCode(n)
  return btoa(s)
}
export const deBase64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0))
export const aleatorio = (bytes: number) => crypto.getRandomValues(new Uint8Array(bytes))

const base = (secreto: string) => crypto.subtle.importKey('raw', texto.encode(secreto), 'PBKDF2', false, ['deriveKey', 'deriveBits'])

/** Convierte una contraseña en una clave. Las repeticiones hacen lento probar contraseñas al azar. */
export async function derivarClave(contrasena: string, sal: Uint8Array<ArrayBuffer>, vueltas: number): Promise<CryptoKey> {
  return crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt: sal, iterations: vueltas }, await base(contrasena), { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt'])
}

export async function resumirSecreto(secreto: string, sal: Uint8Array<ArrayBuffer>): Promise<string> {
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: sal, iterations: 300_000 }, await base(secreto), 256)
  return aBase64(new Uint8Array(bits))
}
