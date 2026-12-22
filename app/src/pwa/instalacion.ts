import { useSyncExternalStore } from 'react'

// Chrome ofrece este evento, pero TypeScript aún no lo conoce: describimos lo que usamos.
interface EventoInstalacion extends Event {
  prompt: () => Promise<unknown>
}

let evento: EventoInstalacion | null = null
let recienInstalada = false
const oyentes = new Set<() => void>()
const cambiar = (nuevo: EventoInstalacion | null) => {
  evento = nuevo
  oyentes.forEach((avisar) => avisar())
}

/** Se llama al arrancar: el evento llega pronto y solo una vez, así que hay que guardarlo. */
export function escucharInstalacion(): void {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault() // lo mostraremos cuando el usuario pulse nuestro botón
    cambiar(e as EventoInstalacion)
  })
  window.addEventListener('appinstalled', () => {
    recienInstalada = true
    cambiar(null)
  })
}

export const estaInstalada = () =>
  recienInstalada || window.matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true

const suscribir = (avisar: () => void) => {
  oyentes.add(avisar)
  return () => oyentes.delete(avisar)
}

/** Como estaInstalada(), pero la pantalla se actualiza en cuanto termina la instalación. */
export const useInstalada = () => useSyncExternalStore(suscribir, estaInstalada)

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
    cambiar(null) // el navegador solo deja usar el evento una vez
  }
}
