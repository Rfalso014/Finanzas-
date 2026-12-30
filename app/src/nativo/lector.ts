import { registerPlugin } from '@capacitor/core'
import type { Fecha } from '../dominio/fechas'
import { BUENA, calidad, entenderPaginas, leerQrDgii, type LineaLeida, type Recibo } from '../dominio/recibo'

/** El otro lado está en Java: android/app/src/main/java/…/LectorPlugin.java */
const Lector = registerPlugin<{
  leer(o: { imagen: string }): Promise<{ lineas: LineaLeida[] }>
  escanear(): Promise<{ paginas: string[] }>
}>('Lector')

/** Suficiente para leer letra pequeña, sin llenar la memoria del teléfono. */
const PUNTOS = 9_000_000
/** Lo que debe medir el lado corto. Una factura larga y estrecha necesita ancho, no solo alto. */
const ANCHO = 1300

async function dibujar(archivo: Blob, puntos: number, corto = 0, filtro = 'none'): Promise<HTMLCanvasElement> {
  // createImageBitmap endereza la foto según cómo sujetabas el teléfono.
  const foto = await createImageBitmap(archivo)
  // Una foto pequeña, como las que llegan por WhatsApp, se agranda: el lector falla con letras diminutas.
  const agrandar = Math.max(1, Math.min(4, corto / Math.min(foto.width, foto.height)))
  const escala = Math.min(agrandar, Math.sqrt(puntos / (foto.width * foto.height)))
  const lienzo = document.createElement('canvas')
  lienzo.width = Math.round(foto.width * escala)
  lienzo.height = Math.round(foto.height * escala)
  const pincel = lienzo.getContext('2d', { willReadFrequently: true })!
  pincel.imageSmoothingQuality = 'high'
  pincel.filter = filtro
  pincel.drawImage(foto, 0, 0, lienzo.width, lienzo.height)
  foto.close()
  return lienzo
}

async function buscarQr(archivo: Blob) {
  const { default: jsQR } = await import('jsqr')
  const lienzo = await dibujar(archivo, 2_000_000)
  const { data, width, height } = lienzo.getContext('2d')!.getImageData(0, 0, lienzo.width, lienzo.height)
  return leerQrDgii(jsQR(data, width, height, { inversionAttempts: 'dontInvert' })?.data ?? '')
}

/** Lee cada foto por separado. Unirlas es trabajo de entenderPaginas(). */
async function leerPaginas(paginas: Blob[], filtro?: string): Promise<LineaLeida[][]> {
  const todas: LineaLeida[][] = []
  for (const pagina of paginas) {
    let lienzo: HTMLCanvasElement
    try { lienzo = await dibujar(pagina, PUNTOS, ANCHO, filtro) } catch { throw new Error('No se pudo abrir la foto. Prueba con otra.') }
    const imagen = lienzo.toDataURL('image/jpeg', 0.92)
    const { lineas } = await Lector.leer({ imagen: imagen.slice(imagen.indexOf(',') + 1) })
    todas.push(lineas)
  }
  return todas
}

/** Lee la factura en el propio teléfono. No la envía ni la guarda. */
export async function leerFoto(paginas: Blob[], hoy: Fecha): Promise<Recibo> {
  // El QR va primero: con el total exacto es mucho más fácil acertar los productos.
  let qr = null as ReturnType<typeof leerQrDgii>
  for (const p of paginas) qr ??= await buscarQr(p).catch(() => null)
  const lineas = await leerPaginas(paginas)
  let recibo: Recibo = { ...entenderPaginas(lineas, hoy, qr?.total), trozos: lineas }
  // Si algo no cuadra se intenta otra vez con más contraste (tinta gastada, sombras) y se queda la mejor de las dos.
  if (calidad(recibo) < BUENA) {
    const otro = await leerPaginas(paginas, 'grayscale(1) contrast(1.7) brightness(1.1)').then((l): Recibo => ({ ...entenderPaginas(l, hoy, qr?.total), trozos: l })).catch(() => null)
    if (otro && calidad(otro) > calidad(recibo)) recibo = otro
  }
  if (!qr && !recibo.leido.length) throw new Error('No encontré texto en la foto. Prueba con más luz y la factura estirada.')
  if (!qr) return recibo
  return { ...recibo, ...qr, ...(qr.fecha && qr.fecha > hoy && { fecha: recibo.fecha }) }
}

/** Abre el escáner de documentos, que busca los bordes, endereza y recorta. Devuelve [] si lo cierras. */
export async function escanearPapel(): Promise<Blob[]> {
  const { paginas } = await Lector.escanear()
  return paginas.map((p) => new Blob([Uint8Array.from(atob(p), (c) => c.charCodeAt(0))], { type: 'image/jpeg' }))
}
