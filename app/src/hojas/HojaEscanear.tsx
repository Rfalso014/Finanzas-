import { useEffect, useRef, useState, type ChangeEvent } from 'react'
import { ROSA } from '../componentes/colores'
import { Insignia } from '../componentes/Controles'
import { Hoja } from '../componentes/Hoja'
import { recibirFactura } from '../datos/facturas'
import type { FacturaRecibida } from '../dominio/factura'
import { leerFactura, Lector } from '../dominio/qr'
import { useApp } from '../estado/contexto'
import { escanearPapel, leerFoto } from '../nativo/lector'
import { esNativa } from '../nativo/nativo'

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

const SIN_FOTOS: Blob[] = []

/** El final de la última foto, para saber desde dónde seguir. */
function FinalDeFoto({ foto }: { foto: Blob }) {
  const [url, setUrl] = useState('')
  useEffect(() => {
    const u = URL.createObjectURL(foto)
    setUrl(u)
    return () => URL.revokeObjectURL(u)
  }, [foto])
  return url ? <img src={url} alt="Final de la última foto" style={{ display: 'block', width: '100%', height: 150, objectFit: 'cover', objectPosition: 'bottom', borderRadius: 20 }} /> : null
}

/** Foto de la factura; si es larga, en varias partes. Los códigos del lector de Windows quedan como segunda opción. */
export function HojaEscanear({ previas = SIN_FOTOS }: { previas?: Blob[] }) {
  const { hoy, abrir, cerrar } = useApp()
  const [codigos, setCodigos] = useState(!esNativa) // fuera del APK no hay lector de fotos
  const [leyendo, setLeyendo] = useState(false)
  const [fotos, setFotos] = useState(previas)
  const [larga, setLarga] = useState(previas.length > 0)
  const [error, setError] = useState('')
  // Si cierras la hoja mientras lee, el resultado ya no debe abrir nada.
  const abierta = useRef(true)
  useEffect(() => { abierta.current = true; return () => { abierta.current = false } }, [])
  if (codigos) return <HojaCodigos />

  const leer = async (pedir: () => Promise<Blob[]>) => {
    setError('')
    setLeyendo(true)
    try {
      const nuevas = await pedir()
      const paginas = [...fotos, ...nuevas]
      if (!nuevas.length || (larga && paginas.length < 2)) {
        setFotos(paginas)
        return setLeyendo(false)
      }
      const recibo = await leerFoto(paginas, hoy)
      if (abierta.current) abrir({ tipo: 'recibo', recibo, fotos: paginas })
    } catch (x) {
      setLeyendo(false)
      setError(x instanceof Error && x.message ? x.message : 'No se pudo leer la foto.')
    }
  }
  const elegir = (e: ChangeEvent<HTMLInputElement>) => {
    const foto = e.target.files?.[0]
    e.target.value = '' // permite elegir otra vez la misma
    if (foto) void leer(async () => [foto])
  }
  const boton = (texto: string, clase: string, camara: boolean) => (
    <label className={`${clase} boton-archivo`} aria-disabled={leyendo}>
      {texto}<input type="file" accept="image/*" {...(camara && { capture: 'environment' as const })} disabled={leyendo} onChange={elegir} />
    </label>
  )
  return (
    <Hoja titulo="Escanear factura" alCerrar={cerrar}>
      <div className="formulario">
        <div style={{ textAlign: 'center' }}>
          <span style={{ display: 'inline-flex', marginBottom: 8 }}><Insignia icono="factura" color={ROSA} /></span>
          <p role="status"><b>{leyendo ? 'Leyendo la factura…' : !larga ? 'Escanéala y se llena sola' : fotos.length ? `Foto ${fotos.length + 1}: lo que sigue hacia abajo` : 'Foto 1: la parte de arriba'}</b></p>
          <p className="tenue">{!larga ? 'Ponla sobre una mesa de otro color, con buena luz. El escáner la recorta y la endereza. Todo se lee en tu teléfono.'
            : fotos.length ? 'Que salgan otra vez las últimas tres líneas de esta foto. Lo repetido se cuenta una sola vez.'
            : 'Acércate para que la letra se vea grande. Después tomas la parte de abajo.'}</p>
        </div>
        {fotos.length > 0 && <FinalDeFoto foto={fotos.at(-1)!} />}
        {error && <p className="error" role="alert">{error}</p>}
        <button type="button" className="boton-primario" disabled={leyendo} onClick={() => void leer(escanearPapel)}>Escanear</button>
        <div className="fila-botones">
          {boton('Tomar foto', 'boton-suave', true)}
          {boton('Elegir una foto', 'boton-suave', false)}
        </div>
        {!larga && <button type="button" className="boton-suave" disabled={leyendo} onClick={() => setLarga(true)}>Es muy larga: en 2 fotos</button>}
        {larga && <button type="button" className="boton-texto" disabled={leyendo} onClick={() => { setFotos([]); setLarga(false); setError('') }}>Empezar de nuevo con una sola foto</button>}
        {!larga && <button type="button" className="boton-texto" disabled={leyendo} onClick={() => setCodigos(true)}>Usar un código de la PC</button>}
      </div>
    </Hoja>
  )
}

function HojaCodigos() {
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
        {!esNativa && <p className="pista">Para leer la foto de una factura de papel hace falta la app de Android. Aquí solo se leen los códigos del lector de Windows.</p>}
        {!sinCamara && <video ref={video} muted playsInline aria-label="Vista de la cámara" style={{ width: '100%', height: 340, objectFit: 'cover', borderRadius: 24, background: '#0b1720' }} />}
        {sinCamara && <p className="pista">No se pudo usar la cámara. Permítela en los ajustes del teléfono o importa el archivo.</p>}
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
