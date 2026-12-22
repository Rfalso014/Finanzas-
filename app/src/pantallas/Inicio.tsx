import { useNavigate } from 'react-router'
import { Icono } from '../componentes/Icono'
import { Vacio } from '../componentes/Vacio'
import css from './Inicio.module.css'

const mesActual = () => {
  const hoy = new Date()
  return `${hoy.toLocaleDateString('es-DO', { month: 'long' })} ${hoy.getFullYear()}`
}

export function Inicio() {
  const navegar = useNavigate()
  return (
    <main className="pantalla">
      <section className={css.portada}>
        <header className="encabezado">
          <h1>{mesActual()}</h1>
          <button type="button" className="boton-icono" aria-label="Abrir configuración" onClick={() => navegar('/ajustes')}>
            <Icono nombre="ajustes" />
          </button>
        </header>
        <p className={css.etiqueta}>Disponible hoy</p>
        {/* Sin movimientos el disponible es cero. En la fase 2 este valor saldrá de la base de datos. */}
        <p className={css.monto}>RD$0</p>
      </section>
      <Vacio icono="movimientos" titulo="Aún no hay movimientos" texto="Aquí verás cuánto gastaste, cuánto ahorraste y cuánto te queda." />
    </main>
  )
}
