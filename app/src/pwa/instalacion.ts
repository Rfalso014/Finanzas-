import { useSyncExternalStore } from 'react'

// Chrome ofrece este evento, pero TypeScript aún no lo conoce: describimos lo que usamos.
interface EventoInstalacion extends Event {
  prompt: () => Promise<unknown>
}

let evento: EventoInstalacion | null = null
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
  window.addEventListener('appinstalled', () => cambiar(null))
}

export const estaInstalada = () => window.matchMedia('(display-mode: standalone)').matches

/** Devuelve la función para instalar, o null si el navegador no lo permite ahora. */
export function useInstalar(): (() => void) | null {
  const actual = useSyncExternalStore(
    (avisar) => {
      oyentes.add(avisar)
      return () => oyentes.delete(avisar)
    },
    () => evento,
  )
  if (!actual) return null
  return () => {
    void actual.prompt()
    cambiar(null) // el navegador solo deja usar el evento una vez
  }
}
