import { useEffect, useState } from 'react'
import css from '../pwa/AvisoVersion.module.css'
import { BarraAvance } from './BarraAvance'
import { Actualizaciones, actualizar, useAvance, type VersionPublicada } from './actualizaciones'

const UN_MINUTO = 60_000

/** Al abrir el APK (o volver a él) mira si hay una versión nueva en GitHub. Sin Internet no molesta. */
export function AvisoActualizacion() {
  const [nueva, setNueva] = useState<VersionPublicada | null>(null)

  useEffect(() => {
    let ultima = 0
    const revisar = () => {
      if (document.hidden || Date.now() - ultima < UN_MINUTO) return
      ultima = Date.now()
      Actualizaciones.revisar().then((v) => setNueva(v.hayNueva ? v : null)).catch(() => { ultima = 0 })
    }
    revisar()
    document.addEventListener('visibilitychange', revisar)
    return () => document.removeEventListener('visibilitychange', revisar)
  }, [])

  const avance = useAvance()
  if (!nueva) return null
  if (avance.fase !== 'quieta') return <div className={`${css.aviso} ${css.avance}`}><BarraAvance avance={avance} nueva={nueva} alCerrar={() => setNueva(null)} /></div>
  return (
    <div className={css.aviso} role="status">
      <span>Versión {nueva.nombre} disponible.</span>
      <button type="button" onClick={() => setNueva(null)}>Después</button>
      <button type="button" onClick={() => void actualizar()}>Actualizar</button>
    </div>
  )
}
