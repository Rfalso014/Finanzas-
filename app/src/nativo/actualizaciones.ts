import { registerPlugin } from '@capacitor/core'

export interface VersionPublicada { hayNueva: boolean; nombre: string; novedades: string; enlace: string }

/** El otro lado está en Java: android/app/src/main/java/…/ActualizacionesPlugin.java */
export const Actualizaciones = registerPlugin<{
  revisar(): Promise<VersionPublicada>
  descargar(o: { enlace: string }): Promise<void>
  avisosPermitidos(): Promise<{ permitidos: boolean }>
  abrirAjustesDeAvisos(): Promise<void>
}>('Actualizaciones')
