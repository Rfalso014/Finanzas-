import { Link, useLocation } from 'react-router'
import { useApp } from '../estado/contexto'
import css from './BarraNavegacion.module.css'
import { Icono, type NombreIcono } from './Icono'

/** Qué botón queda marcado. Las pantallas sin botón propio pertenecen a "Más". */
const duenia = (ruta: string) => (ruta === '/lista' ? '/gastos' : ['/', '/gastos', '/ahorros', '/buscar'].includes(ruta) ? ruta : '/mas')

function Enlace({ ruta, texto, icono }: { ruta: string; texto: string; icono: NombreIcono }) {
  const { pathname } = useLocation()
  const { verMes, mes } = useApp()
  const activo = duenia(pathname) === ruta
  return (
    // La barra siempre vuelve al mes en curso.
    <Link to={ruta} aria-current={activo ? 'page' : undefined} className={`${css.enlace} ${activo ? css.activo : ''}`} onClick={() => verMes(mes)}>
      <Icono nombre={icono} />
      <span>{texto}</span>
    </Link>
  )
}

export function BarraNavegacion({ alAgregar }: { alAgregar: () => void }) {
  return (
    <nav className={css.barra} aria-label="Principal">
      <Enlace ruta="/" texto="Inicio" icono="inicio" />
      <Enlace ruta="/gastos" texto="Gastos" icono="limites" />
      <button type="button" className={css.agregar} aria-label="Agregar" onClick={alAgregar}><Icono nombre="mas" tamano={30} grosor={2.2} /></button>
      <Enlace ruta="/ahorros" texto="Ahorros" icono="ahorros" />
      <Enlace ruta="/mas" texto="Más" icono="menu" />
    </nav>
  )
}
