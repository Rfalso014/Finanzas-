import { useEffect, useState } from 'react'
import css from '../pwa/AvisoVersion.module.css'
import { Actualizaciones, type VersionPublicada } from './actualizaciones'

const UNA_HORA = 3_600_000

/** Al abrir el APK (o volver a él) mira si hay una versión nueva en GitHub. Sin Internet no molesta. */
export function AvisoActualizacion() {
  const [nueva, setNueva] = useState<VersionPublicada | null>(null)

  useEffect(() => {
    let ultima = 0
    const revisar = () => {
      if (document.hidden || Date.now() - ultima < UNA_HORA) return
      ultima = Date.now()
      Actualizaciones.revisar().then((v) => setNueva(v.hayNueva ? v : null)).catch(() => { ultima = 0 })
    }
    revisar()
    document.addEventListener('visibilitychange', revisar)
    return () => document.removeEventListener('visibilitychange', revisar)
  }, [])

  if (!nueva) return null
  return (
    <div className={css.aviso} role="status">
      <span>Versión {nueva.nombre} disponible.</span>
      <button type="button" onClick={() => setNueva(null)}>Después</button>
      <button type="button" onClick={() => void Actualizaciones.descargar(nueva).catch(console.error)}>Descargar</button>
    </div>
  )
}
