import { useSyncExternalStore } from 'react'
import { pintarBarras } from '../nativo/nativo'

/** Lo que el usuario elige en Configuración. */
export type PreferenciaTema = 'sistema' | 'claro' | 'oscuro'
/** Lo que se pinta de verdad. */
export type Tema = 'claro' | 'oscuro'

const CLAVE = 'tema'

/** Función pura: con las mismas entradas siempre da lo mismo. Por eso es fácil de probar. */
export function resolverTema(preferencia: PreferenciaTema, sistemaOscuro: boolean): Tema {
  if (preferencia === 'sistema') return sistemaOscuro ? 'oscuro' : 'claro'
  return preferencia
}

/** Convierte un texto guardado en una preferencia válida. Si no lo es, sigue al sistema. */
export function leerPreferencia(guardado: string | null): PreferenciaTema {
  return guardado === 'claro' || guardado === 'oscuro' ? guardado : 'sistema'
}

const oyentes = new Set<() => void>()
const consultaSistema = () => window.matchMedia('(prefers-color-scheme: dark)')

export const preferenciaActual = () => leerPreferencia(localStorage.getItem(CLAVE))

/** Escribe data-tema en <html>; el CSS hace el resto. */
export function aplicarTema(): void {
  document.documentElement.dataset.tema = resolverTema(preferenciaActual(), consultaSistema().matches)
  pintarBarras()
  oyentes.forEach((avisar) => avisar())
}

export function guardarPreferencia(preferencia: PreferenciaTema): void {
  localStorage.setItem(CLAVE, preferencia)
  aplicarTema()
}

/** Se llama una vez al arrancar, antes de dibujar, para que no parpadee el tema equivocado. */
export function iniciarTema(): void {
  aplicarTema()
  consultaSistema().addEventListener('change', aplicarTema)
}

const escuchar = (f: () => void) => { oyentes.add(f); return () => { oyentes.delete(f) } }
/** Lo elegido y lo que se ve ahora. Los botones de tema se redibujan solos cuando cambia. */
export const usePreferencia = () => useSyncExternalStore(escuchar, preferenciaActual)
export const useTema = () => useSyncExternalStore(escuchar, () => document.documentElement.dataset.tema as Tema)
