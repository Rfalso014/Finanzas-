import type { ReactNode } from 'react'
import { NavLink, useNavigate } from 'react-router'
import { nombreMes, sumarMeses } from '../dominio/fechas'
import { useApp } from '../estado/contexto'
import css from './Cabecera.module.css'
import { Icono } from './Icono'

interface Props {
  titulo: string
  /** Muestra la flecha para volver al Resumen (o a otra ruta). */
  volver?: string
  /** Muestra ‹ Diciembre › para ver otros meses. */
  conMes?: boolean
  conAjustes?: boolean
  /** Lo que va dentro del color: selector, cifra grande, barras. */
  arriba?: ReactNode
  children: ReactNode
}

/** Estructura común de todas las pantallas: cabecera de color y cuerpo claro encima. */
export function Pantalla({ titulo, volver, conMes, conAjustes, arriba, children }: Props) {
  const { mes, mesVisto, verMes } = useApp()
  const navegar = useNavigate()
  return (
    <main>
      <header className={css.cabecera}>
        <div className={css.fila}>
          {volver && <button type="button" className={`boton-icono ${css.oscuro}`} aria-label={volver === '/' ? 'Volver al resumen' : 'Volver'} onClick={() => navegar(volver)}><Icono nombre="anterior" grosor={2.4} /></button>}
          <h1>{titulo}</h1>
          {conMes && (
            <div className={css.mes}>
              <button type="button" className="boton-icono" aria-label="Mes anterior" onClick={() => verMes(sumarMeses(mesVisto, -1))}><Icono nombre="anterior" tamano={20} grosor={2.4} /></button>
              <b aria-live="polite">{nombreMes(mesVisto)}{mesVisto.slice(0, 4) !== mes.slice(0, 4) && ` ${mesVisto.slice(0, 4)}`}</b>
              <button type="button" className="boton-icono" aria-label="Mes siguiente" disabled={mesVisto >= mes} onClick={() => verMes(sumarMeses(mesVisto, 1))}><Icono nombre="seguir" tamano={20} grosor={2.4} /></button>
            </div>
          )}
          {conAjustes && <button type="button" className={`boton-icono ${css.oscuro}`} aria-label="Abrir configuración" onClick={() => navegar('/ajustes')}><Icono nombre="ajustes" /></button>}
        </div>
        {arriba}
      </header>
      <div className={`${css.cuerpo} entra`}>{children}</div>
    </main>
  )
}

/** La cifra que importa en cada pantalla. */
export function Cifra({ rotulo, monto, pie }: { rotulo: string; monto: number; pie?: ReactNode }) {
  const { $, ajustes } = useApp()
  const texto = $(monto)
  const corte = texto.indexOf(ajustes.simbolo) + ajustes.simbolo.length
  const numero = texto.slice(corte)
  // Un número largo se achica para no salirse de la pantalla.
  const tamano = numero.length > 12 ? 32 : numero.length > 9 ? 40 : numero.length > 7 ? 48 : 54
  return (
    <div className={css.cifra}>
      <span className={css.rotulo}>{rotulo}</span>
      <p className={css.monto} data-cifra aria-live="polite" style={{ fontSize: `min(${tamano}px, ${Math.round(tamano / 3.6)}vw)` }}><small>{texto.slice(0, corte)}</small>{numero}</p>
      {pie && <span className={css.pie}>{pie}</span>}
    </div>
  )
}

/** Barra blanca sobre el color de la cabecera. */
export function BarraClara({ parte, color = '#fff' }: { parte: number; color?: string }) {
  return (
    <div aria-hidden="true" style={{ height: 16, overflow: 'hidden', borderRadius: 16, background: '#0000003d' }}>
      <div className="crecer" style={{ width: `${Math.max(0, Math.min(1, parte)) * 100}%`, height: '100%', borderRadius: 16, background: color, transition: 'width 300ms' }} />
    </div>
  )
}

/** Resumen | Gastos | Lista. 'replace' evita llenar el historial del botón atrás. */
export function TramoRutas({ rutas }: { rutas: [ruta: string, texto: string][] }) {
  return (
    <nav className={css.tramo} aria-label="Vistas">
      {rutas.map(([ruta, texto]) => <NavLink key={ruta} to={ruta} end replace className={({ isActive }) => (isActive ? css.activo! : '')}>{texto}</NavLink>)}
    </nav>
  )
}

export function TramoBotones<T extends string>({ opciones, activo, alElegir, nombre }: { opciones: [T, string][]; activo: T; alElegir: (v: T) => void; nombre: string }) {
  return (
    <div className={css.tramo} role="group" aria-label={nombre}>
      {opciones.map(([v, texto]) => <button key={v} type="button" aria-pressed={v === activo} className={v === activo ? css.activo : ''} onClick={() => alElegir(v)}>{texto}</button>)}
    </div>
  )
}
