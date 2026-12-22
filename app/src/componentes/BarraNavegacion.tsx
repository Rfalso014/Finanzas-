import { NavLink } from 'react-router'
import css from './BarraNavegacion.module.css'
import { Icono, type NombreIcono } from './Icono'

interface Destino {
  ruta: string
  texto: string
  icono: NombreIcono
}

const IZQUIERDA: Destino[] = [
  { ruta: '/', texto: 'Inicio', icono: 'inicio' },
  { ruta: '/movimientos', texto: 'Movimientos', icono: 'movimientos' },
]
const DERECHA: Destino[] = [
  { ruta: '/ahorros', texto: 'Ahorros', icono: 'ahorros' },
  { ruta: '/estadisticas', texto: 'Estadísticas', icono: 'estadisticas' },
]

function Enlace({ ruta, texto, icono }: Destino) {
  return (
    // NavLink sabe si su ruta está abierta. 'end' evita que "/" quede activo en todas.
    <NavLink to={ruta} end={ruta === '/'} className={({ isActive }) => `${css.enlace} ${isActive ? css.activo : ''}`}>
      {({ isActive }) => (
        <>
          <Icono nombre={icono} tamano={25} grosor={isActive ? 2.6 : 1.9} relleno={isActive && icono === 'inicio'} />
          <span>{texto}</span>
        </>
      )}
    </NavLink>
  )
}

export function BarraNavegacion({ alAgregar }: { alAgregar: () => void }) {
  return (
    <nav className={css.barra} aria-label="Principal">
      <div className={css.fondo} aria-hidden="true">
        <span className={css.lado} />
        <span className={css.curva}>
          <svg width="144" height="60" viewBox="0 0 144 60">
            <path
              fill="currentColor"
              d="M0 0H8C23 0 29 7 33 18C39 36 53 47 72 47C91 47 105 36 111 18C115 7 121 0 136 0H144V60H0Z"
            />
          </svg>
        </span>
        <span className={css.lado} />
      </div>
      <div className={css.enlaces}>
        {IZQUIERDA.map((d) => <Enlace key={d.ruta} {...d} />)}
        <span /> {/* espacio del botón central */}
        {DERECHA.map((d) => <Enlace key={d.ruta} {...d} />)}
      </div>
      <button type="button" className={css.agregar} aria-label="Agregar" onClick={alAgregar}>
        <Icono nombre="mas" tamano={30} />
      </button>
    </nav>
  )
}
