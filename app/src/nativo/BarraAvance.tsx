import { Actualizaciones, actualizar, type Avance, type VersionPublicada } from './actualizaciones'

/** Barra de carga de la actualización: descarga, instalación y, si algo falla, qué hacer. */
export function BarraAvance({ avance, nueva, alCerrar }: { avance: Avance; nueva: VersionPublicada; alCerrar?: () => void }) {
  if (avance.fase === 'error') {
    return (
      <>
        <p role="alert">{avance.texto}</p>
        <div className="entre" style={{ flexWrap: 'wrap', gap: '0 16px' }}>
          {alCerrar && <button type="button" className="boton-texto" onClick={alCerrar}>Después</button>}
          <button type="button" className="boton-texto" onClick={() => void Actualizaciones.descargar(nueva).catch(console.error)}>Navegador</button>
          <button type="button" className="boton-texto" onClick={() => void actualizar()}>Reintentar</button>
        </div>
      </>
    )
  }
  const bajando = avance.fase === 'bajando'
  const porciento = bajando ? avance.porciento : undefined
  return (
    <>
      <p className="entre" role="status">
        <b>{bajando ? `Descargando ${nueva.nombre}` : avance.fase === 'instalando' ? 'Instalando' : 'Preparando la descarga'}</b>
        {bajando && <span aria-hidden="true">{porciento}%</span>}
      </p>
      <div className={`carga ${bajando ? '' : 'sin-medida'}`} role="progressbar" aria-label="Actualización" aria-valuemin={0} aria-valuemax={100} aria-valuenow={porciento}>
        <span style={bajando ? { width: `${porciento}%` } : undefined} />
      </div>
      <small>{avance.fase === 'instalando' ? 'La app se cerrará un momento. Vuelve a abrirla: tus datos siguen ahí.' : 'Puedes seguir usando la app.'}</small>
    </>
  )
}
