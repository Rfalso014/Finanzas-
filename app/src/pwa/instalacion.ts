import { esNativa } from '../nativo/nativo'
import { useSyncExternalStore } from 'react'

// Chrome ofrece este evento, pero TypeScript aún no lo conoce: describimos lo que usamos.
interface EventoInstalacion extends Event {
  prompt: () => Promise<unknown>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

/** En qué punto está la instalación. Aceptar NO significa que haya terminado. */
export type EstadoInstalacion = 'sin-empezar' | 'instalando' | 'sin-confirmar' | 'terminada'

// Si Chrome no avisa en este tiempo, lo decimos en vez de dar por hecho que funcionó.
const ESPERA_MS = 60_000

let evento: EventoInstalacion | null = null
let estado: EstadoInstalacion = 'sin-empezar'
let reloj: ReturnType<typeof setTimeout> | undefined
const oyentes = new Set<() => void>()
const cambiar = (nuevo: EventoInstalacion | null) => {
  evento = nuevo
  oyentes.forEach((avisar) => avisar())
}

const pasarA = (nuevo: EstadoInstalacion) => {
  clearTimeout(reloj)
  estado = nuevo
  if (nuevo === 'instalando') reloj = setTimeout(() => pasarA('sin-confirmar'), ESPERA_MS)
  oyentes.forEach((avisar) => avisar())
}

/** Se llama al arrancar: el evento llega pronto y solo una vez, así que hay que guardarlo. */
export function escucharInstalacion(): void {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault() // lo mostraremos cuando el usuario pulse nuestro botón
    cambiar(e as EventoInstalacion)
  })
  window.addEventListener('appinstalled', () => {
    evento = null
    pasarA('terminada')
  })
}

export const estaInstalada = () =>
  esNativa || window.matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true

const suscribir = (avisar: () => void) => {
  oyentes.add(avisar)
  return () => oyentes.delete(avisar)
}

/** La pantalla se actualiza cada vez que avanza la instalación. */
export const useEstadoInstalacion = () => useSyncExternalStore(suscribir, () => estado)

export type Entorno = 'iphone' | 'incrustado' | 'android' | 'pc'

/** Dónde se abrió la app. Cada sitio se instala de una forma distinta. */
export function detectarEntorno(ua = navigator.userAgent, puntosTactiles = navigator.maxTouchPoints): Entorno {
  // Un iPad se presenta como Mac, pero un Mac no tiene pantalla táctil.
  if (/iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && puntosTactiles > 1)) return 'iphone'
  // Navegadores que viven dentro de otra app (WhatsApp, Facebook...): no pueden instalar.
  if (/; wv\)|FBAN|FBAV|Instagram|WhatsApp/.test(ua)) return 'incrustado'
  return /Android/.test(ua) ? 'android' : 'pc'
}

/** Devuelve la función para instalar, o null si el navegador no lo permite ahora. */
export function useInstalar(): (() => void) | null {
  const actual = useSyncExternalStore(suscribir, () => evento)
  if (!actual) return null
  return () => {
    void actual.prompt()
    void actual.userChoice.then(({ outcome }) => {
      // 'appinstalled' puede llegar antes que esta respuesta: no volver atrás.
      if (outcome === 'accepted' && estado !== 'terminada') pasarA('instalando')
    })
    cambiar(null) // el navegador solo deja usar el evento una vez
  }
}
