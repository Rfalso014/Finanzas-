import { useState } from 'react'
import { useApp } from '../estado/contexto'
import { estaInstalada, useEstadoInstalacion, useInstalar, type EstadoInstalacion } from './instalacion'

const CLAVE = 'instalar-despues'

const MENSAJES: Record<EstadoInstalacion, [titulo: string, texto: string]> = {
  'sin-empezar': ['Instala la app en tu teléfono', 'Tendrá su propio icono y funcionará sin Internet.'],
  instalando: ['Instalando…', 'No cierres Chrome. Puede tardar hasta un minuto.'],
  'sin-confirmar': ['Chrome no ha terminado de instalarla', 'Tus datos están a salvo. Toca «Ayuda» para ver qué hacer.'],
  terminada: ['Chrome avisó de que está instalada', 'Desliza hacia arriba en la pantalla de inicio y busca «Finanzas».'],
}

/** Invitación visible en Inicio. Después muestra cómo va la instalación. */
export function AvisoInstalar() {
  const { abrir } = useApp()
  const instalar = useInstalar()
  const estado = useEstadoInstalacion()
  const [oculto, setOculto] = useState(() => localStorage.getItem(CLAVE) === 'si')
  if (estaInstalada() || (oculto && estado === 'sin-empezar')) return null
  const [titulo, texto] = MENSAJES[estado]
  return (
    <section className="tarjeta" aria-label="Instalar la app">
      <h2>{titulo}</h2>
      <p className="tenue" role="status" style={{ margin: '4px 0 14px' }}>{texto}</p>
      {estado !== 'sin-empezar' ? (
        <button type="button" className="boton-borde" onClick={() => abrir({ tipo: 'instalar' })}>Ayuda</button>
      ) : <div className="fila-botones">
        <button type="button" className="boton-borde" onClick={() => { localStorage.setItem(CLAVE, 'si'); setOculto(true) }}>Ahora no</button>
        {/* Si el navegador ofrece instalar, se abre su ventana; si no, se explican los pasos. */}
        <button type="button" className="boton-primario" onClick={instalar ?? (() => abrir({ tipo: 'instalar' }))}>Instalar</button>
      </div>}
    </section>
  )
}
