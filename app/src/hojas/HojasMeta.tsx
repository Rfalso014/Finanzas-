import { useState } from 'react'
import { Campo, CampoMonto, Formulario } from '../componentes/Controles'
import { Hoja } from '../componentes/Hoja'
import { eliminarMeta, guardarMeta, moverAhorro } from '../datos/metas'
import { eliminarMovimiento } from '../datos/movimientos'
import { saldo } from '../dominio/contabilidad'
import { aTexto, leerMonto } from '../dominio/dinero'
import type { Meta } from '../dominio/tipos'
import { useApp } from '../estado/contexto'

/** Reduce la foto antes de guardarla: una de 4 MB queda en unos 40 KB. */
async function reducir(archivo: File): Promise<string> {
  const foto = await createImageBitmap(archivo)
  const escala = Math.min(1, 480 / Math.max(foto.width, foto.height))
  const lienzo = document.createElement('canvas')
  lienzo.width = Math.round(foto.width * escala)
  lienzo.height = Math.round(foto.height * escala)
  lienzo.getContext('2d')!.drawImage(foto, 0, 0, lienzo.width, lienzo.height)
  foto.close()
  return lienzo.toDataURL('image/jpeg', 0.8)
}

export function HojaMeta({ meta }: { meta?: Meta }) {
  const { movimientos, $real, cerrar, ejecutar } = useApp()
  const [nombre, setNombre] = useState(meta?.nombre ?? '')
  const [objetivo, setObjetivo] = useState(meta ? aTexto(meta.objetivo) : '')
  const [fechaLimite, setFechaLimite] = useState(meta?.fechaLimite ?? '')
  const [descripcion, setDescripcion] = useState(meta?.descripcion ?? '')
  const [imagen, setImagen] = useState(meta?.imagen)
  const [avisoFoto, setAvisoFoto] = useState('')
  const [borrar, setBorrar] = useState(false)
  const guardado = meta ? saldo(movimientos, meta.id) : 0

  return (
    <Hoja titulo={meta ? 'Editar meta' : 'Nueva meta'} alCerrar={cerrar}>
      <Formulario
        boton={meta ? 'Guardar cambios' : 'Crear meta'}
        listo={!!nombre.trim() && !!leerMonto(objetivo)}
        alEnviar={() => ejecutar(() => guardarMeta({ nombre, objetivo: leerMonto(objetivo) ?? 0, fechaLimite: fechaLimite || undefined, descripcion: descripcion.trim() || undefined, imagen }, meta?.id), `Meta ${nombre.trim()} ${meta ? 'actualizada' : 'creada'}.`)}
      >
        <Campo rotulo="Nombre de la meta"><input value={nombre} maxLength={60} placeholder="Ej.: Laptop nueva" onChange={(e) => setNombre(e.target.value)} /></Campo>
        <CampoMonto rotulo="Cantidad objetivo" valor={objetivo} alCambiar={setObjetivo} />
        <Campo rotulo="Fecha límite (opcional)"><input type="date" value={fechaLimite} onChange={(e) => setFechaLimite(e.target.value)} /></Campo>
        <Campo rotulo="Descripción (opcional)"><input value={descripcion} maxLength={200} onChange={(e) => setDescripcion(e.target.value)} /></Campo>
        <Campo rotulo="Imagen (opcional)">
          <input type="file" accept="image/*" style={{ paddingTop: 13 }} onChange={async (e) => {
            const archivo = e.target.files?.[0]
            if (!archivo) return
            try { setImagen(await reducir(archivo)); setAvisoFoto('') } catch { setAvisoFoto('No se pudo abrir esa imagen. Prueba con otra.') }
          }} />
        </Campo>
        {avisoFoto && <p className="error" role="alert">{avisoFoto}</p>}
        {imagen && (
          <div className="entre">
            <img src={imagen} alt="Imagen de la meta" style={{ width: 72, height: 72, objectFit: 'cover', borderRadius: 18 }} />
            <button type="button" className="boton-texto" onClick={() => setImagen(undefined)}>Quitar imagen</button>
          </div>
        )}
      </Formulario>
      {meta && (
        <div className="formulario" style={{ marginTop: 16 }}>
          {borrar && <p className="pista">{guardado > 0 ? `${$real(guardado)} volverán a tu disponible.` : 'Esta meta no tiene dinero guardado.'} La meta desaparecerá de la lista.</p>}
          <button type="button" className="boton-peligro" onClick={() => (borrar ? void ejecutar(() => eliminarMeta(meta.id), `Meta ${meta.nombre} eliminada.`) : setBorrar(true))}>
            {borrar ? 'Sí, eliminar meta' : 'Eliminar meta'}
          </button>
        </div>
      )}
    </Hoja>
  )
}

export function HojaAhorro({ meta, sentido }: { meta: Meta; sentido: 'aportar' | 'retirar' }) {
  const { disponible, movimientos, $, $real, cerrar, ejecutar } = useApp()
  const [monto, setMonto] = useState('')
  const centavos = leerMonto(monto) ?? 0
  const aportar = sentido === 'aportar'
  const tope = aportar ? disponible : saldo(movimientos, meta.id)
  const pista =
    centavos > tope ? (aportar ? `Solo tienes ${$real(tope)} disponibles.` : `La meta solo tiene ${$real(tope)}.`)
    : aportar ? `Pasa de tu disponible a la meta. Te quedarán ${$real(disponible - centavos)}.`
    : `Vuelve a tu disponible: ${$real(disponible + centavos)}. No cuenta como ingreso.`
  return (
    <Hoja titulo={`${aportar ? 'Agregar a' : 'Retirar de'} ${meta.nombre}`} alCerrar={cerrar}>
      <Formulario boton={aportar ? 'Agregar a la meta' : 'Retirar'} listo={centavos > 0 && centavos <= tope}
        alEnviar={() => ejecutar(() => moverAhorro(meta.id, centavos, sentido), `${aportar ? 'Aporte' : 'Retiro'} de ${$(centavos)} guardado.`, eliminarMovimiento)}>
        <CampoMonto valor={monto} alCambiar={setMonto} />
        <div className="fila-botones">
          {[500, 1000, 2000].map((n) => <button key={n} type="button" className="boton-borde" style={{ padding: 0 }} onClick={() => setMonto(aTexto(centavos + n * 100))}>+{$real(n * 100)}</button>)}
        </div>
        <p className="pista">{pista}</p>
      </Formulario>
    </Hoja>
  )
}
