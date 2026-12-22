import { App } from '@capacitor/app'
import { useEffect, useState } from 'react'
import { Actualizaciones, type VersionPublicada } from './actualizaciones'

/** Sección de Configuración que solo aparece en el APK. */
export function TarjetaVersion() {
  const [version, setVersion] = useState('')
  const [permitidos, setPermitidos] = useState(true)
  const [estado, setEstado] = useState('')
  const [nueva, setNueva] = useState<VersionPublicada | null>(null)

  useEffect(() => {
    App.getInfo().then((i) => setVersion(i.version)).catch(console.error)
    const mirar = () => { Actualizaciones.avisosPermitidos().then((r) => setPermitidos(r.permitidos)).catch(console.error) }
    mirar()
    // Al volver de los ajustes de Android, el permiso puede haber cambiado.
    document.addEventListener('visibilitychange', mirar)
    return () => document.removeEventListener('visibilitychange', mirar)
  }, [])

  const buscar = async () => {
    setEstado('Buscando…')
    try {
      const v = await Actualizaciones.revisar()
      setNueva(v.hayNueva ? v : null)
      setEstado(v.hayNueva ? `Versión ${v.nombre} disponible. ${v.novedades}` : 'Ya tienes la última versión.')
    } catch { setEstado('No se pudo comprobar. Revisa tu conexión a Internet.') }
  }

  return (
    <section className="tarjeta">
      <h2>Actualizaciones</h2>
      <p className="tenue" role="status" style={{ margin: '6px 0 14px' }}>{estado || `Tienes la versión ${version}. Te avisaremos cuando haya otra.`}</p>
      <div className="fila-botones">
        {nueva
          ? <button type="button" className="boton-primario" onClick={() => void Actualizaciones.descargar(nueva).catch(() => setEstado('No se pudo abrir la descarga.'))}>Descargar</button>
          : <button type="button" className="boton-suave" onClick={() => void buscar()}>Buscar ahora</button>}
        {!permitidos && <button type="button" className="boton-borde" onClick={() => void Actualizaciones.abrirAjustesDeAvisos().catch(console.error)}>Activar avisos</button>}
      </div>
    </section>
  )
}
