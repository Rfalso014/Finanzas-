import { useRegisterSW } from 'virtual:pwa-register/react'
import css from './AvisoVersion.module.css'

/** Registra el service worker y avisa cuando hay una versión nueva. */
export function AvisoVersion() {
  const {
    needRefresh: [hayNueva, setHayNueva],
    updateServiceWorker,
  } = useRegisterSW()

  if (!hayNueva) return null
  return (
    <div className={css.aviso} role="status">
      <span>Hay una versión nueva.</span>
      <button type="button" onClick={() => setHayNueva(false)}>Después</button>
      <button type="button" onClick={() => void updateServiceWorker(true)}>Actualizar</button>
    </div>
  )
}
