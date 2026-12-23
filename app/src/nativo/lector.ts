import { registerPlugin } from '@capacitor/core'
import type { Fecha } from '../dominio/fechas'
import { entenderRecibo, leerQrDgii, type LineaLeida, type Recibo } from '../dominio/recibo'

/** El otro lado está en Java: android/app/src/main/java/…/LectorPlugin.java */
const Lector = registerPlugin<{ leer(o: { imagen: string }): Promise<{ lineas: LineaLeida[] }> }>('Lector')

/** Suficiente para leer letra pequeña, sin llenar la memoria del teléfono. */
const LADO = 2400

async function dibujar(archivo: Blob, lado: number, minimo = 0): Promise<HTMLCanvasElement> {
  // createImageBitmap endereza la foto según cómo sujetabas el teléfono.
  const foto = await createImageBitmap(archivo)
  const mayor = Math.max(foto.width, foto.height)
  // Una foto pequeña, como las que llegan por WhatsApp, se agranda: el lector falla con letras diminutas.
  const escala = mayor < minimo ? Math.min(4, minimo / mayor) : Math.min(1, lado / mayor)
  const lienzo = document.createElement('canvas')
  lienzo.width = Math.round(foto.width * escala)
  lienzo.height = Math.round(foto.height * escala)
  const pincel = lienzo.getContext('2d', { willReadFrequently: true })!
  pincel.imageSmoothingQuality = 'high'
  pincel.drawImage(foto, 0, 0, lienzo.width, lienzo.height)
  foto.close()
  return lienzo
}

async function buscarQr(archivo: Blob) {
  const { default: jsQR } = await import('jsqr')
  const lienzo = await dibujar(archivo, 1600)
  const { data, width, height } = lienzo.getContext('2d')!.getImageData(0, 0, lienzo.width, lienzo.height)
  return leerQrDgii(jsQR(data, width, height, { inversionAttempts: 'dontInvert' })?.data ?? '')
}

/** Lee la foto en el propio teléfono. No la envía ni la guarda. */
export async function leerFoto(archivo: Blob, hoy: Fecha): Promise<Recibo> {
  let imagen: string
  try {
    imagen = (await dibujar(archivo, LADO, 1800)).toDataURL('image/jpeg', 0.9)
  } catch { throw new Error('No se pudo abrir la foto. Prueba con otra.') }
  const { lineas } = await Lector.leer({ imagen: imagen.slice(imagen.indexOf(',') + 1) })
  const recibo = entenderRecibo(lineas, hoy)
  const qr = await buscarQr(archivo).catch(() => null)
  if (!qr && !lineas.length) throw new Error('No encontré texto en la foto. Prueba con más luz y la factura estirada.')
  if (!qr) return recibo
  const leidos = recibo.total && recibo.total !== qr.total ? [recibo.total, ...recibo.otros] : recibo.otros
  return { ...recibo, ...qr, seguro: true, otros: leidos.filter((n) => n !== qr.total).slice(0, 4), ...(qr.fecha && qr.fecha > hoy && { fecha: recibo.fecha }) }
}
