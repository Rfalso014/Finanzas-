import { CATEGORIAS_GASTO, nombreCategoria } from '../dominio/tipos'
import { colorCategoria } from './colores'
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

const CATEGORIAS: Destino[] = CATEGORIAS_GASTO.map((c) => ({ clave: c, texto: nombreCategoria(c), icono: iconoCategoria(c), color: colorCategoria(c) }))

export function SelectorCategoria({ valor, alElegir, espera }: { valor?: string; alElegir: (c: string) => void; espera?: boolean }) {
  return <Destinos nombre="Categoría" opciones={CATEGORIAS} elegido={valor} alElegir={alElegir} espera={espera} />
}
