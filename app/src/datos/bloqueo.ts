import { ErrorContable } from '../dominio/contabilidad'
import { esNativa, hayHuellaNativa, pedirHuella } from '../nativo/nativo'
import { guardarAjuste, leerAjuste } from './ajustes'
import { aBase64, aleatorio, deBase64, resumirSecreto } from './cifrado'

/**
 * El bloqueo impide que alguien con tu teléfono en la mano abra la app.
 * NO cifra la base: de eso se encarga el cifrado del propio teléfono.
 */
export async function activarPin(pin: string): Promise<void> {
  if (!/^\d{6}$/.test(pin)) throw new ErrorContable('El PIN debe tener 6 números.')
  const sal = aleatorio(16)
  // Se guarda un resumen, nunca el PIN.
  await guardarAjuste('bloqueo', { sal: aBase64(sal), resumen: await resumirSecreto(pin, sal) })
}

export const quitarBloqueo = () => guardarAjuste('bloqueo', null)

const CLAVE = 'intentos-pin'
const leerIntentos = () => JSON.parse(localStorage.getItem(CLAVE) ?? '{"n":0,"hasta":0}') as { n: number; hasta: number }

/** Segundos que faltan para poder probar otra vez. */
export const espera = () => Math.max(0, Math.ceil((leerIntentos().hasta - Date.now()) / 1000))

export async function comprobarPin(pin: string): Promise<boolean> {
  const b = await leerAjuste('bloqueo')
  if (!b) return true
  if (espera() > 0) return false
  if ((await resumirSecreto(pin, deBase64(b.sal))) === b.resumen) {
    localStorage.removeItem(CLAVE)
    return true
  }
  const n = leerIntentos().n + 1
  // Desde el quinto fallo espera 30 s, 60 s, 120 s... hasta 15 minutos.
  const segundos = n < 5 ? 0 : Math.min(900, 30 * 2 ** (n - 5))
  localStorage.setItem(CLAVE, JSON.stringify({ n, hasta: Date.now() + segundos * 1000 }))
  return false
}

export async function hayHuella(): Promise<boolean> {
  if (esNativa) return hayHuellaNativa()
  return !!window.PublicKeyCredential && (await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable())
}

/** Registra la huella con WebAuthn. La huella nunca sale del teléfono ni llega a la app. */
export async function registrarHuella(): Promise<void> {
  const b = await leerAjuste('bloqueo')
  if (!b) throw new ErrorContable('Primero crea un PIN.')
  if (esNativa) {
    // En el APK la comprueba Android; aquí solo se anota que está activada.
    if (!(await pedirHuella('Confirma para activarla'))) throw new Error('huella cancelada')
    await guardarAjuste('bloqueo', { ...b, huella: 'android' })
    return
  }
  const c = (await navigator.credentials.create({
    publicKey: {
      challenge: aleatorio(32),
      rp: { name: 'Finanzas personales' },
      user: { id: aleatorio(16), name: 'finanzas', displayName: 'Finanzas personales' },
      pubKeyCredParams: [{ type: 'public-key', alg: -7 }, { type: 'public-key', alg: -257 }],
      authenticatorSelection: { authenticatorAttachment: 'platform', userVerification: 'required' },
      timeout: 60_000,
    },
  })) as PublicKeyCredential | null
  if (c) await guardarAjuste('bloqueo', { ...b, huella: aBase64(new Uint8Array(c.rawId)) })
}

export async function comprobarHuella(): Promise<boolean> {
  const b = await leerAjuste('bloqueo')
  if (!b?.huella) return false
  if (esNativa) return pedirHuella('Desbloquea la app')
  try {
    const r = await navigator.credentials.get({
      publicKey: { challenge: aleatorio(32), allowCredentials: [{ type: 'public-key', id: deBase64(b.huella) }], userVerification: 'required', timeout: 60_000 },
    })
    return !!r
  } catch {
    return false // cancelada o no reconocida: queda el PIN
  }
}
