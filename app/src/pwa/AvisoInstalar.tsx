import { useState } from 'react'
import { useApp } from '../estado/contexto'
import { useInstalada, useInstalar } from './instalacion'

const CLAVE = 'instalar-despues'

/** Invitación visible en Inicio. Desaparece al instalar o al tocar «Ahora no». */
export function AvisoInstalar() {
  const { abrir } = useApp()
  const instalar = useInstalar()
  const instalada = useInstalada()
  const [oculto, setOculto] = useState(() => localStorage.getItem(CLAVE) === 'si')
  if (oculto || instalada) return null
  return (
    <section className="tarjeta" aria-label="Instalar la app">
      <h2>Instala la app en tu teléfono</h2>
      <p className="tenue" style={{ margin: '4px 0 14px' }}>Tendrá su propio icono y funcionará sin Internet.</p>
      <div className="fila-botones">
        <button type="button" className="boton-borde" onClick={() => { localStorage.setItem(CLAVE, 'si'); setOculto(true) }}>Ahora no</button>
        {/* Si el navegador ofrece instalar, se abre su ventana; si no, se explican los pasos. */}
        <button type="button" className="boton-primario" onClick={instalar ?? (() => abrir({ tipo: 'instalar' }))}>Instalar</button>
      </div>
    </section>
  )
}
