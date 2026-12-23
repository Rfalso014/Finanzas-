import { liveQuery } from 'dexie'
import type { SupabaseClient } from '@supabase/supabase-js'
import { useEffect, useSyncExternalStore } from 'react'
import { ErrorContable } from '../dominio/contabilidad'
import { CLAVE_PUBLICA, URL_NUBE } from './config'
import { abrirCofre, abrirSobre, cerrarSobre, nuevaLlave, secretosDe, type Cofre, type Llave, type Secretos } from './cofre'
import { duenio, leerLlave, olvidarAcuerdos, PAGINA, ponerDuenio, ponerLlave, sincronizar, tablasQueViajan, vaciarTelefono, type Nube } from './sincronizar'

/** Cuenta opcional. Sin ella la app no contacta con Supabase ni una sola vez. */
export interface EstadoNube {
  correo: string | null
  fase: 'quieta' | 'trabajando' | 'sin-internet' | 'error' | 'caducada'
  /** Última vez que el teléfono y la cuenta quedaron iguales. */
  ultima: string | null
}
const CORREO = 'nube-correo', ULTIMA = 'nube-ultima'
let estado: EstadoNube = { correo: localStorage.getItem(CORREO), fase: 'quieta', ultima: localStorage.getItem(ULTIMA) }
const oyentes = new Set<() => void>()
function cambiar(e: Partial<EstadoNube>) {
  estado = { ...estado, ...e }
  for (const [k, v] of [[CORREO, estado.correo], [ULTIMA, estado.ultima]] as const) if (v) localStorage.setItem(k, v); else localStorage.removeItem(k)
  oyentes.forEach((f) => f())
}
export const useNube = () => useSyncExternalStore((f) => { oyentes.add(f); return () => { oyentes.delete(f) } }, () => estado)

// La librería se carga solo cuando hace falta: quien no usa cuenta abre la app igual de rápido.
let cliente: Promise<SupabaseClient> | null = null
const conectar = () => (cliente ??= import('@supabase/supabase-js').then(({ createClient }) =>
  createClient(URL_NUBE, CLAVE_PUBLICA, { auth: { storageKey: 'nube-sesion', detectSessionInUrl: false } })).catch((e) => { cliente = null; throw e }))

/** Todo lo que sale de aquí va cerrado, y todo lo que entra se abre en el teléfono. */
const nubeDe = (c: SupabaseClient, usuario: string, llave: Llave, cofre: Cofre): Nube => ({
  async leer(desde, salto) {
    const { data, error } = await c.from('registros_cifrados').select('id, datos, cambiado').eq('usuario', usuario).eq('llave', llave.id).gte('cambiado', desde)
      .order('cambiado', { ascending: false }).order('id').range(salto, salto + PAGINA - 1)
    if (error) throw error
    return Promise.all(data.map((f) => cofre.sacar(f)))
  },
  async subir(filas) {
    const cerradas = await Promise.all(filas.map(async (f) => ({ ...(await cofre.guardar(f)), usuario, llave: llave.id })))
    const { error } = await c.from('registros_cifrados').upsert(cerradas, { onConflict: 'usuario,id' })
    if (error) throw error
  },
})

let enCurso: Promise<boolean> | null = null
let repetir = false
/** Iguala el teléfono y la cuenta. Devuelve si lo consiguió. Si ya hay una vuelta en marcha, pide otra al terminar. */
export function sincronizarAhora(): Promise<boolean> {
  if (enCurso) { repetir = true; return enCurso }
  enCurso = (async () => {
    let bien = false
    do { repetir = false; bien = await unaVuelta() } while (repetir && bien)
    return bien
  })().finally(() => { enCurso = null })
  return enCurso
}
async function unaVuelta(): Promise<boolean> {
  if (!estado.correo) return false
  if (!navigator.onLine) { cambiar({ fase: 'sin-internet' }); return false }
  cambiar({ fase: 'trabajando' })
  try {
    const c = await conectar()
    const { data, error } = await c.auth.getSession()
    if (error) throw error
    if (!data.session) { cambiar({ fase: 'caducada' }); return false }
    const usuario = data.session.user.id
    if ((await duenio()) !== usuario) throw new Error('Los datos de este teléfono son de otra cuenta')
    // Si en otro teléfono se empezó una copia nueva, la llave de este ya no vale: hay que volver a entrar.
    const llave = await leerLlave()
    const { data: actual } = comprobar(await c.from('llaves').select('id').eq('usuario', usuario).maybeSingle())
    if (!llave || actual?.id !== llave.id) { cambiar({ fase: 'caducada' }); return false }
    const cofre = await abrirCofre(llave)
    // Con la app abierta en dos pestañas, solo una sincroniza a la vez.
    const tarea = () => sincronizar(nubeDe(c, usuario, llave, cofre))
    await (navigator.locks ? navigator.locks.request('nube', tarea) : tarea())
    cambiar({ fase: 'quieta', ultima: new Date().toISOString() })
    return true
  } catch (e) {
    const sinInternet = !navigator.onLine || /fetch|network/i.test((e as Error)?.message ?? '')
    if (!sinInternet) console.warn('No se pudo sincronizar:', (e as Error)?.message)
    cambiar({ fase: sinInternet ? 'sin-internet' : 'error' })
    return false
  }
}

/** Sincroniza al abrir la app, al volver a ella, al recuperar Internet y dos segundos después de cada cambio. */
export function useSincronizacion(): void {
  const { correo } = useNube()
  useEffect(() => {
    if (!correo) return
    let espera = 0
    const pronto = (ms: number) => { clearTimeout(espera); espera = window.setTimeout(() => void sincronizarAhora(), ms) }
    const alVolver = () => { if (!document.hidden) pronto(300) }
    const conInternet = () => pronto(300)
    const cambios = liveQuery(() => Promise.all(tablasQueViajan().map((t) => t.toArray()))).subscribe({ next: () => pronto(2000), error: console.error })
    pronto(0)
    document.addEventListener('visibilitychange', alVolver)
    window.addEventListener('online', conInternet)
    return () => {
      clearTimeout(espera)
      cambios.unsubscribe()
      document.removeEventListener('visibilitychange', alVolver)
      window.removeEventListener('online', conInternet)
    }
  }, [correo])
}

// ---------- Entrar y salir ----------

const EXPLICACION: Record<string, string> = {
  invalid_credentials: 'El correo o la contraseña no son correctos.',
  email_not_confirmed: 'Todavía no has confirmado tu correo.',
  user_already_exists: 'Ese correo ya tiene cuenta. Entra con tu contraseña.',
  email_exists: 'Ese correo ya tiene cuenta. Entra con tu contraseña.',
  weak_password: 'Esa contraseña es fácil de adivinar. Usa una más larga.',
  same_password: 'Esa ya era tu contraseña. Escribe otra.',
  otp_expired: 'El código no es correcto o ya caducó. Pide otro.',
  email_address_invalid: 'Ese correo no parece válido.',
  email_address_not_authorized: 'Supabase todavía no puede enviar correos a esa dirección. Falta configurar el envío de correos.',
  over_email_send_rate_limit: 'Se enviaron demasiados correos. Espera una hora y prueba otra vez.',
  over_request_rate_limit: 'Demasiados intentos. Espera unos minutos.',
  signup_disabled: 'Ahora mismo no se pueden crear cuentas.',
}
function explicar(e: unknown): string {
  if (e instanceof ErrorContable) return e.message
  const { code = '', message = '' } = (e ?? {}) as { code?: string; message?: string }
  if (EXPLICACION[code]) return EXPLICACION[code]
  if (!navigator.onLine || /fetch|network/i.test(message)) return 'No hay conexión a Internet.'
  console.warn(code, message)
  return 'No se pudo completar. Inténtalo otra vez en un momento.'
}
/** Los formularios esperan el texto del error, o null si salió bien. */
async function intentar(tarea: (c: SupabaseClient) => Promise<void>): Promise<string | null> {
  try { await tarea(await conectar()); return null } catch (e) { return explicar(e) }
}
const comprobar = <T extends { error: unknown }>(r: T): T => { if (r.error) throw r.error; return r }

/** Hay cuenta, pero la contraseña no abre la copia: se cambió por correo en un teléfono que no tenía la llave. */
export type AlFaltarLlave = () => void

/** Los datos de una persona nunca se suben a la cuenta de otra. */
async function usuarioActual(c: SupabaseClient) {
  const { data } = comprobar(await c.auth.getSession())
  const u = data.session?.user
  if (!u) throw new ErrorContable('Todavía no has confirmado tu correo.')
  const anterior = await duenio()
  if (anterior && anterior !== u.id) {
    await c.auth.signOut({ scope: 'local' })
    throw new ErrorContable('Este teléfono guarda los datos de otra cuenta. Entra con ella y elige «Salir y borrar de este teléfono» antes de cambiar.')
  }
  return u
}
async function terminarDeEntrar(u: { id: string; email?: string }, llave: Llave): Promise<void> {
  await ponerDuenio(u.id)
  await ponerLlave(llave)
  cambiar({ correo: u.email ?? 'Tu cuenta', fase: 'trabajando' })
  void sincronizarAhora()
}
async function crearLlave(c: SupabaseClient, usuario: string, s: Secretos): Promise<Llave> {
  const llave = nuevaLlave()
  comprobar(await c.from('llaves').insert({ usuario, id: llave.id, sobre: await cerrarSobre(llave, s) }))
  return llave
}
const cambiarSobre = async (c: SupabaseClient, usuario: string, llave: Llave, s: Secretos) =>
  comprobar(await c.from('llaves').update({ sobre: await cerrarSobre(llave, s) }).eq('usuario', usuario).eq('id', llave.id))

async function abrirCuenta(c: SupabaseClient, s: Secretos, alFaltar: AlFaltarLlave): Promise<void> {
  const u = await usuarioActual(c)
  const { data: fila } = comprobar(await c.from('llaves').select('id, sobre').eq('usuario', u.id).maybeSingle())
  if (!fila) return terminarDeEntrar(u, await crearLlave(c, u.id, s))
  const abierta = await abrirSobre(fila.id, fila.sobre, s)
  if (abierta) return terminarDeEntrar(u, abierta)
  // La contraseña cambió, pero este teléfono recuerda la llave: se mete en un sobre nuevo y no se pierde nada.
  const guardada = await leerLlave()
  if (guardada?.id !== fila.id) return alFaltar()
  await cambiarSobre(c, u.id, guardada!, s)
  await terminarDeEntrar(u, guardada!)
}

export const entrar = (correo: string, contrasena: string, alFaltar: AlFaltarLlave) => intentar(async (c) => {
  const s = await secretosDe(correo, contrasena)
  comprobar(await c.auth.signInWithPassword({ email: correo.trim(), password: s.entrar }))
  await abrirCuenta(c, s, alFaltar)
})
/** alConfirmar se llama si hace falta confirmar el correo. */
export const crearCuenta = (correo: string, contrasena: string, alConfirmar: () => void, alFaltar: AlFaltarLlave) => intentar(async (c) => {
  const s = await secretosDe(correo, contrasena)
  const { data } = comprobar(await c.auth.signUp({ email: correo.trim(), password: s.entrar }))
  // Supabase no dice que el correo ya existe: responde con una persona sin identidades y no envía nada.
  if (data.user?.identities?.length === 0) throw new ErrorContable(EXPLICACION.user_already_exists!)
  if (data.session) await abrirCuenta(c, s, alFaltar)
  else alConfirmar()
})
export const confirmarCorreo = (correo: string, codigo: string, contrasena: string, alFaltar: AlFaltarLlave) => intentar(async (c) => {
  comprobar(await c.auth.verifyOtp({ email: correo.trim(), token: codigo.trim(), type: 'email' }))
  await abrirCuenta(c, await secretosDe(correo, contrasena), alFaltar)
})
export const pedirCodigo = (correo: string) => intentar(async (c) => { comprobar(await c.auth.resetPasswordForEmail(correo.trim())) })
export const cambiarContrasena = (correo: string, codigo: string, nueva: string, alFaltar: AlFaltarLlave) => intentar(async (c) => {
  const s = await secretosDe(correo, nueva)
  // Si el código ya se aceptó y solo falló la contraseña, no se gasta otro.
  const { data } = await c.auth.getSession()
  if (data.session?.user.email !== correo.trim().toLowerCase()) comprobar(await c.auth.verifyOtp({ email: correo.trim(), token: codigo.trim(), type: 'recovery' }))
  const { error } = await c.auth.updateUser({ password: s.entrar })
  if (error && error.code !== 'same_password') throw error
  await abrirCuenta(c, s, alFaltar)
})

/** Recupera la copia con la contraseña de antes, y desde ahora la abre la nueva. */
export const abrirConAnterior = (correo: string, anterior: string, nueva: string) => intentar(async (c) => {
  const u = await usuarioActual(c)
  const { data: fila } = comprobar(await c.from('llaves').select('id, sobre').eq('usuario', u.id).maybeSingle())
  const llave = fila && await abrirSobre(fila.id, fila.sobre, await secretosDe(correo, anterior))
  if (!llave) throw new ErrorContable('Con esa contraseña tampoco se abre.')
  await cambiarSobre(c, u.id, llave, await secretosDe(correo, nueva))
  await terminarDeEntrar(u, llave)
})
/** Borra la copia que nadie puede abrir y sube lo que haya en este teléfono. */
export const empezarDeNuevo = (correo: string, contrasena: string) => intentar(async (c) => {
  const u = await usuarioActual(c)
  const s = await secretosDe(correo, contrasena)
  comprobar(await c.from('llaves').delete().eq('usuario', u.id))
  await terminarDeEntrar(u, await crearLlave(c, u.id, s))
})

export const salir = (borrar: boolean) => intentar(async (c) => {
  if (enCurso) await enCurso
  if (borrar && !(await sincronizarAhora())) throw new ErrorContable('Hay que subir tus últimos cambios antes de borrarlos de aquí. Revisa tu conexión.')
  await c.auth.signOut({ scope: 'local' })
  cambiar({ correo: null, fase: 'quieta', ultima: null })
  if (borrar) await vaciarTelefono()
})
/** Borra la cuenta y todo lo guardado en ella. Lo del teléfono se queda. */
export const eliminarCuenta = () => intentar(async (c) => {
  if (enCurso) await enCurso
  comprobar(await c.rpc('borrar_mi_cuenta'))
  await c.auth.signOut({ scope: 'local' })
  await olvidarAcuerdos()
  cambiar({ correo: null, fase: 'quieta', ultima: null })
})
