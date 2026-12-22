import { useEffect, useRef, useState } from 'react'
import { Hoja } from '../componentes/Hoja'
import { recibirFactura } from '../datos/facturas'
import type { FacturaRecibida } from '../dominio/factura'
import { leerFactura, Lector } from '../dominio/qr'
import { useApp } from '../estado/contexto'

type Detector = (video: HTMLVideoElement) => Promise<string | undefined>

/** Android trae un lector de QR muy rápido. Donde no existe, se usa jsQR. */
async function crearDetector(): Promise<Detector> {
  const Nativo = (window as { BarcodeDetector?: { new (o: { formats: string[] }): { detect(v: HTMLVideoElement): Promise<{ rawValue: string }[]> }; getSupportedFormats(): Promise<string[]> } }).BarcodeDetector
  if (Nativo && (await Nativo.getSupportedFormats()).includes('qr_code')) {
    const d = new Nativo({ formats: ['qr_code'] })
    return async (v) => (await d.detect(v))[0]?.rawValue
  }
  const { default: jsQR } = await import('jsqr')
  const lienzo = document.createElement('canvas')
  const c = lienzo.getContext('2d', { willReadFrequently: true })!
  return async (v) => {
    const escala = Math.min(1, 800 / v.videoWidth)
    lienzo.width = v.videoWidth * escala
    lienzo.height = v.videoHeight * escala
    c.drawImage(v, 0, 0, lienzo.width, lienzo.height)
    const { data, width, height } = c.getImageData(0, 0, lienzo.width, lienzo.height)
    return jsQR(data, width, height, { inversionAttempts: 'dontInvert' })?.data
  }
}

export function HojaEscanear() {
  const { abrir, cerrar } = useApp()
  const video = useRef<HTMLVideoElement>(null)
  const [estado, setEstado] = useState('Abriendo la cámara…')
  const [error, setError] = useState('')
  const [sinCamara, setSinCamara] = useState(false)

  const recibir = async (f: FacturaRecibida) => abrir({ tipo: 'factura', id: await recibirFactura(f) })
  const recibirRef = useRef(recibir)
  recibirRef.current = recibir

  useEffect(() => {
    let activo = true
    let camara: MediaStream | undefined
    const lector = new Lector()

    const empezar = async () => {
      try {
        camara = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment', width: { ideal: 1280 } } })
      } catch {
        if (activo) { setSinCamara(true); setEstado('') }
        return
      }
      if (!activo) return camara.getTracks().forEach((t) => t.stop())
      const v = video.current!
      v.srcObject = camara
      await v.play()
      const detectar = await crearDetector()
      setEstado('Apunta al código que muestra el lector de facturas en tu PC.')
      let ultimo = ''
      while (activo) {
        const texto = v.videoWidth ? await detectar(v).catch(() => undefined) : undefined
        if (activo && texto && texto !== ultimo) {
          ultimo = texto
          try {
            const f = await lector.agregar(texto)
            setError('')
            if (f) return await recibirRef.current(f)
            setEstado(`Leídos ${lector.leidas} de ${lector.total} códigos. Sigue apuntando.`)
          } catch (e) { setError((e as Error).message) }
        }
        await new Promise((r) => setTimeout(r, 120))
      }
    }
    empezar().catch((e) => { console.error(e); if (activo) setSinCamara(true) })

    // Al cerrar la hoja hay que apagar la cámara, o quedaría encendida.
    return () => { activo = false; camara?.getTracks().forEach((t) => t.stop()) }
  }, [])

  return (
    <Hoja titulo="Escanear factura" alCerrar={cerrar}>
      <div className="formulario">
        {!sinCamara && <video ref={video} muted playsInline aria-label="Vista de la cámara" style={{ width: '100%', height: 340, objectFit: 'cover', borderRadius: 24, background: '#0b1720' }} />}
        {sinCamara && <p className="pista">No se pudo usar la cámara. Permítela en los ajustes del navegador o importa el archivo.</p>}
        {estado && <p role="status">{estado}</p>}
        {error && <p className="error" role="alert">{error}</p>}
        <label className="campo">
          <span>O importa el archivo de la factura</span>
          <input type="file" accept=".json,application/json" style={{ paddingTop: 13 }} onChange={async (e) => {
            const archivo = e.target.files?.[0]
            if (!archivo) return
            try {
              if (archivo.size > 500_000) throw new Error('El archivo es demasiado grande para ser una factura.')
              await recibir(leerFactura(await archivo.text()))
            } catch (x) { setError((x as Error).message) }
          }} />
        </label>
      </div>
    </Hoja>
  )
}
