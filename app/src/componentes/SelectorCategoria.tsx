import { useState } from 'react'
import { LARGO_CATEGORIA, nombrarCategoria } from '../dominio/categorias'
import { nombreCategoria } from '../dominio/tipos'
import { useApp } from '../estado/contexto'
import { AZUL, colorCategoria, GRIS, MORADO, ROSA, VERDE } from './colores'
import { Insignia } from './Controles'
import { iconoCategoria, type NombreIcono } from './Icono'

export interface Destino { clave: string; texto: string; icono: NombreIcono; color: string; accion?: () => void }

/** Cuadrícula de iconos con su nombre: categorías, orígenes o metas. */
export function Destinos({ nombre, opciones, elegido, alElegir, espera = false }: { nombre: string; opciones: Destino[]; elegido?: string; alElegir: (clave: string) => void; espera?: boolean }) {
  return (
    <div role="group" aria-label={nombre} className={`destinos ${espera ? 'espera' : ''} ${opciones.length < 9 ? 'cuatro' : ''}`}>
      {opciones.map((o) => (
        <button key={o.clave} type="button" aria-pressed={elegido === undefined ? undefined : elegido === o.clave} onClick={() => (o.accion ? o.accion() : alElegir(o.clave))}>
          <Insignia icono={o.icono} color={o.color} />{o.texto}
        </button>
      ))}
    </div>
  )
}

const INGRESO: Record<string, [NombreIcono, string]> = { Salario: ['ingreso', VERDE], 'Trabajo independiente': ['mas', AZUL], Venta: ['alcanza', MORADO], Regalo: ['regalo', ROSA], Otros: ['Otros', GRIS] }

interface Props {
  valor?: string
  alElegir: (c: string) => void
  /** Todavía falta el monto: se ve atenuado y "Otros" no pregunta el nombre. */
  espera?: boolean
  clase?: 'gasto' | 'ingreso'
  /** Opciones que van delante, como "Todos los gastos" en los límites. */
  antes?: Destino[]
}

/** Elige una categoría. "Otros" permite escribir un nombre propio, que queda como una categoría más. */
export function SelectorCategoria({ valor, alElegir, espera, clase = 'gasto', antes = [] }: Props) {
  const { categorias, origenes } = useApp()
  const [nueva, setNueva] = useState<string | null>(null)
  const existentes = clase === 'gasto' ? categorias : origenes
  // Una recién inventada aún no la usa ningún gasto, pero debe verse elegida.
  const lista = valor && !existentes.includes(valor) && !antes.some((a) => a.clave === valor) ? [...existentes.slice(0, -1), valor, 'Otros'] : existentes
  const opciones = lista.map((c): Destino => {
    const [icono, color] = (clase === 'ingreso' && INGRESO[c]) || [iconoCategoria(c), colorCategoria(c)]
    return { clave: c, texto: nombreCategoria(c), icono, color }
  })
  const elegir = (c: string) => {
    if (c === 'Otros' && !espera) return setNueva('')
    setNueva(null)
    alElegir(c)
  }
  const usar = () => { const c = nombrarCategoria(nueva ?? '', existentes); setNueva(null); alElegir(c) }
  return (
    <>
      <Destinos nombre={clase === 'gasto' ? 'Categoría' : 'De dónde viene'} opciones={[...antes, ...opciones]} elegido={nueva !== null ? 'Otros' : valor} alElegir={elegir} espera={espera} />
      {nueva !== null && (
        <div className="nueva" ref={(e) => e?.scrollIntoView({ block: 'nearest' })}>
          <label className="campo"><span>¿Cómo se llama?</span>
            <input autoFocus value={nueva} maxLength={LARGO_CATEGORIA} enterKeyHint="done" placeholder={clase === 'gasto' ? 'Ej.: Mascota' : 'Ej.: Propinas'} onChange={(e) => setNueva(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); usar() } }} />
          </label>
          <p className="tenue">Quedará guardada para la próxima vez.</p>
          <div className="fila-botones">
            <button type="button" className="boton-suave" onClick={() => { setNueva(null); alElegir('Otros') }}>Sin nombre</button>
            <button type="button" className="boton-primario" disabled={!nueva.trim()} onClick={usar}>Usar nombre</button>
          </div>
        </div>
      )}
    </>
  )
}
