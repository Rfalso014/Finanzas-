import { Link, useLocation } from 'react-router'
import { useApp } from '../estado/contexto'
import css from './BarraNavegacion.module.css'
import { Icono, type NombreIcono } from './Icono'

/** Rutas sin botón propio: se llega a ellas desde Resumen, así que ese botón sigue marcado. */
const APARTE = ['/limites', '/ahorros', '/comparar']

function Enlace({ ruta, texto, icono }: { ruta: string; texto: string; icono: NombreIcono }) {
  const { pathname } = useLocation()
  const { verMes, mes } = useApp()
  const activo = ruta === '/' ? !APARTE.includes(pathname) : pathname === ruta
  return (
    // "Resumen" siempre vuelve al mes en curso.
    <Link to={ruta} aria-current={activo ? 'page' : undefined} className={`${css.enlace} ${activo ? css.activo : ''}`} onClick={() => { if (ruta === '/') verMes(mes) }}>
      <span><Icono nombre={icono} tamano={23} /></span>
      <span>{texto}</span>
    </Link>
  )
}

export function BarraNavegacion({ alAgregar }: { alAgregar: () => void }) {
  return (
    <nav className={css.barra} aria-label="Principal">
      <Enlace ruta="/" texto="Resumen" icono="inicio" />
      <Enlace ruta="/limites" texto="Límites" icono="limites" />
      <button type="button" className={css.agregar} aria-label="Agregar" onClick={alAgregar}><Icono nombre="mas" tamano={30} grosor={2.6} /></button>
      <Enlace ruta="/ahorros" texto="Ahorros" icono="ahorros" />
      <Enlace ruta="/comparar" texto="Comparar" icono="comparar" />
    </nav>
  )
}
