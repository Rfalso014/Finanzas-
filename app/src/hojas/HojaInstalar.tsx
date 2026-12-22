import { useState } from 'react'
import { Hoja } from '../componentes/Hoja'
import { useApp } from '../estado/contexto'
import { detectarEntorno, useEstadoInstalacion, useInstalar, type Entorno } from '../pwa/instalacion'

const PASOS: Record<Entorno, string[]> = {
  android: [
    'Toca los tres puntos ⋮ arriba a la derecha de Chrome.',
    'Toca «Añadir a pantalla de inicio» o «Agregar a la pantalla principal». En algunos teléfonos dice «Instalar app».',
    'Si te pregunta, elige «Instalar».',
  ],
  iphone: [
    'Toca el botón Compartir: un cuadrado con una flecha hacia arriba.',
    'Baja por la lista y toca «Añadir a pantalla de inicio».',
    'Toca «Añadir».',
  ],
  incrustado: [
    'Estás dentro de otra app, y desde aquí no se puede instalar.',
    'Copia la dirección con el botón de abajo.',
    'Abre Chrome, pégala y vuelve a tocar «Instalar».',
  ],
  pc: ['Busca el icono de instalar a la derecha de la barra de direcciones.', 'Si no aparece, abre el menú del navegador y busca «Instalar».'],
}

/** Se muestra cuando el navegador no ofrece su propia ventana de instalación. */
export function HojaInstalar() {
  const { cerrar } = useApp()
  const instalar = useInstalar()
  const estado = useEstadoInstalacion()
  const [copiada, setCopiada] = useState('')
  const entorno = detectarEntorno()
  const version = /(?:Chrome|CriOS|Version|Firefox)\/(\d+)/.exec(navigator.userAgent)?.[0] ?? 'desconocido'

  return (
    <Hoja titulo="Cómo instalarla" alCerrar={cerrar}>
      <div className="formulario">
        <ol style={{ margin: 0, paddingLeft: 22, display: 'grid', gap: 10 }}>{PASOS[entorno].map((p) => <li key={p}>{p}</li>)}</ol>
        {entorno === 'android' && (
          <div className="pista">
            <b>Si no aparece la opción</b>
            <ul style={{ margin: '6px 0 0', paddingLeft: 20, display: 'grid', gap: 6 }}>
              <li>Busca «Finanzas» entre tus apps: puede que ya esté instalada.</li>
              <li>Sal del modo incógnito: ahí Chrome no deja instalar.</li>
              <li>Actualiza Chrome desde Play Store y recarga la página.</li>
            </ul>
          </div>
        )}
        {instalar && <button type="button" className="boton-primario" onClick={() => { cerrar(); instalar() }}>Instalar ahora</button>}
        <button type="button" className="boton-suave" onClick={async () => {
          try { await navigator.clipboard.writeText(location.origin); setCopiada('Dirección copiada') } catch { setCopiada(location.origin) }
        }}>{copiada || 'Copiar dirección'}</button>
        <p className="tenue" style={{ fontSize: '0.8125rem' }}>Mientras tanto puedes usarla aquí, en el navegador. Datos para pedir ayuda: {entorno}, {version}, {instalar ? 'instalable' : 'sin oferta de instalación'}, {estado}.</p>
      </div>
    </Hoja>
  )
}
