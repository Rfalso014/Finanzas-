import type { ReactNode } from 'react'
import { NavLink, useNavigate } from 'react-router'
import { nombreMes, sumarMeses } from '../dominio/fechas'
import { useApp } from '../estado/contexto'
import { guardarPreferencia, useTema } from '../tema/tema'
import css from './Cabecera.module.css'
import { Icono } from './Icono'

interface Props {
  titulo: string
  /** Muestra la flecha para volver. Es la pantalla a la que se va si no hay una anterior. */
  volver?: string
  /** Lo que va sobre el mostrador verde: la pantalla con la cifra, el mes o las pestañas. */
  portada?: ReactNode
  children: ReactNode
}

/** Estructura común de todas las pantallas: título, buscador, tema y contenido. */
export function Pantalla({ titulo, volver, portada, children }: Props) {
  const navegar = useNavigate()
  const tema = useTema()
  // idx lo escribe el router: mayor que 0 significa que se llegó desde otra pantalla de la app.
  const atras = () => (window.history.state?.idx > 0 ? navegar(-1) : navegar(volver!))
  return (
    <main className={css.pantalla}>
      <header className={css.cabecera}>
        <div className={css.fila}>
          {volver && <button type="button" className="boton-icono" aria-label="Volver" onClick={atras}><Icono nombre="anterior" /></button>}
          <h1>{titulo}</h1>
          <button type="button" className="boton-icono" aria-label="Buscar" onClick={() => navegar('/buscar')}><Icono nombre="buscar" /></button>
          <button type="button" className="boton-icono" aria-label={tema === 'oscuro' ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'} onClick={() => guardarPreferencia(tema === 'oscuro' ? 'claro' : 'oscuro')}><Icono nombre={tema === 'oscuro' ? 'sol' : 'luna'} /></button>
        </div>
        {portada}
      </header>
      <div className={`${css.cuerpo} entra`}>{children}</div>
    </main>
  )
}

/** ‹ Diciembre › */
export function ElegirMes() {
  const { mes, mesVisto, verMes } = useApp()
  return (
    <div className={css.mes}>
      <button type="button" className="boton-icono" aria-label="Mes anterior" onClick={() => verMes(sumarMeses(mesVisto, -1))}><Icono nombre="anterior" tamano={22} /></button>
      <b aria-live="polite">{nombreMes(mesVisto)}{mesVisto.slice(0, 4) !== mes.slice(0, 4) && ` ${mesVisto.slice(0, 4)}`}</b>
      <button type="button" className="boton-icono" aria-label="Mes siguiente" disabled={mesVisto >= mes} onClick={() => verMes(sumarMeses(mesVisto, 1))}><Icono nombre="seguir" tamano={22} /></button>
    </div>
  )
}

/** Categorías | Lista. 'replace' evita llenar el historial del botón atrás. */
export function TramoRutas({ rutas }: { rutas: [ruta: string, texto: string][] }) {
  return (
    <nav className="segmentos" aria-label="Vistas">
      {rutas.map(([ruta, texto]) => <NavLink key={ruta} to={ruta} end replace className={({ isActive }) => (isActive ? 'activo' : '')}>{texto}</NavLink>)}
    </nav>
  )
}
