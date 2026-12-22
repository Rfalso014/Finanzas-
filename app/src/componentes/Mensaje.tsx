import { ErrorContable } from '../dominio/contabilidad'
import { useApp } from '../estado/contexto'

export function Mensaje() {
  const { mensaje, avisar } = useApp()
  const deshacer = async () => {
    try {
      await mensaje!.deshacer!()
      avisar({ texto: 'Cambio deshecho' })
    } catch (e) {
      avisar({ texto: e instanceof ErrorContable ? e.message : 'No se pudo deshacer.' })
    }
  }
  // El contenedor siempre existe: así el lector de pantalla anuncia los textos que aparecen dentro.
  return (
    <div role="status">
      {mensaje && (
        <div className="mensaje">
          <span className="crece">{mensaje.texto}</span>
          {mensaje.deshacer && <button type="button" onClick={deshacer}>Deshacer</button>}
        </div>
      )}
    </div>
  )
}
