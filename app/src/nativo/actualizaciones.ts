import { registerPlugin, type PluginListenerHandle } from '@capacitor/core'
import { useSyncExternalStore } from 'react'

export interface VersionPublicada { hayNueva: boolean; nombre: string; novedades: string; enlace: string }

/** El otro lado está en Java: android/app/src/main/java/…/ActualizacionesPlugin.java */
export const Actualizaciones = registerPlugin<{
  revisar(): Promise<VersionPublicada>
  /** Descarga e instala. Si todo va bien, Android cierra la app antes de contestar. */
  actualizar(): Promise<void>
  /** Plan B: abre la descarga en el navegador. */
  descargar(o: { enlace: string }): Promise<void>
  addListener(evento: 'progreso', f: (e: { porciento: number }) => void): Promise<PluginListenerHandle>
  addListener(evento: 'instalando', f: () => void): Promise<PluginListenerHandle>
  avisosPermitidos(): Promise<{ permitidos: boolean }>
  abrirAjustesDeAvisos(): Promise<void>
}>('Actualizaciones')

/** Cómo va la actualización. Lo comparten el aviso de abajo y Configuración. */
export type Avance =
  | { fase: 'quieta' }
  | { fase: 'preparando' }
  | { fase: 'bajando'; porciento: number }
  | { fase: 'instalando' }
  | { fase: 'error'; texto: string }

let avance: Avance = { fase: 'quieta' }
let escuchando = false
const oyentes = new Set<() => void>()
const poner = (a: Avance) => { avance = a; oyentes.forEach((f) => f()) }
export const useAvance = () => useSyncExternalStore((f) => { oyentes.add(f); return () => { oyentes.delete(f) } }, () => avance)

export async function actualizar(): Promise<void> {
  if (avance.fase !== 'quieta' && avance.fase !== 'error') return
  poner({ fase: 'preparando' })
  try {
    if (!escuchando) {
      escuchando = true
      await Actualizaciones.addListener('progreso', (e) => poner({ fase: 'bajando', porciento: e.porciento }))
      await Actualizaciones.addListener('instalando', () => poner({ fase: 'instalando' }))
    }
    await Actualizaciones.actualizar()
    poner({ fase: 'quieta' })
  } catch (e) {
    poner({ fase: 'error', texto: e instanceof Error && e.message ? e.message : 'No se pudo actualizar.' })
  }
}
