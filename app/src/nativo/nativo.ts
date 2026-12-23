import { App } from '@capacitor/app'
import { Capacitor, SystemBars, SystemBarsStyle, SystemBarType } from '@capacitor/core'
import { Directory, Encoding, Filesystem } from '@capacitor/filesystem'
import { Share } from '@capacitor/share'
import { NativeBiometric } from '@capgo/capacitor-native-biometric'
import { ErrorContable } from '../dominio/contabilidad'

/**
 * Todo lo que cambia cuando la app se abre como APK de Android en vez de en el navegador.
 * El resto del código no necesita saber dónde se está ejecutando.
 */
export const esNativa = Capacitor.isNativePlatform()

/** Botón (o gesto) atrás: cierra la hoja abierta, vuelve de pantalla o deja la app en segundo plano. */
export function escucharBotonAtras(): void {
  if (!esNativa) return
  void App.addListener('backButton', ({ canGoBack }) => {
    const hojas = document.querySelectorAll<HTMLDialogElement>('dialog[open]')
    const ultima = hojas[hojas.length - 1]
    if (ultima) return ultima.close() // <Hoja> escucha 'close' y avisa a la app
    if (canGoBack && location.pathname !== '/') return window.history.back()
    void App.minimizeApp()
  })
}

/** La hora y la batería van en blanco sobre un fondo oscuro (o el verde de Inicio) y en negro sobre uno claro. */
export function pintarBarras(): void {
  if (!esNativa) return
  const oscuro = document.documentElement.dataset.tema === 'oscuro'
  // En Capacitor, "Dark" es "para fondos oscuros": letras blancas.
  const estilo = (fondoOscuro: boolean) => (fondoOscuro ? SystemBarsStyle.Dark : SystemBarsStyle.Light)
  void SystemBars.setStyle({ bar: SystemBarType.StatusBar, style: estilo(oscuro || location.pathname === '/') })
  void SystemBars.setStyle({ bar: SystemBarType.NavigationBar, style: estilo(oscuro) })
}

export const hayHuellaNativa = async () => (await NativeBiometric.isAvailable({ useFallback: false })).isAvailable

/** Abre la ventana de huella de Android. Devuelve false si se cancela o no se reconoce. */
export async function pedirHuella(motivo: string): Promise<boolean> {
  try {
    await NativeBiometric.verifyIdentity({ title: 'Finanzas', subtitle: motivo, negativeButtonText: 'Usar PIN', maxAttempts: 3 })
    return true
  } catch {
    return false
  }
}

/** Dentro de un APK no existen las descargas del navegador: Android pregunta dónde guardar el archivo. */
export async function compartirArchivo(nombre: string, contenido: string): Promise<void> {
  const { uri } = await Filesystem.writeFile({ path: nombre, data: contenido, directory: Directory.Cache, encoding: Encoding.UTF8 })
  await Share.share({ title: nombre, files: [uri], dialogTitle: 'Guardar copia en…' }).catch(() => {
    throw new ErrorContable('No guardaste la copia. Vuelve a intentarlo y elige dónde guardarla.')
  })
}
