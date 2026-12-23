import { CATEGORIAS_GASTO } from '../dominio/tipos'
import { colorCategoria, disco } from './colores'
import { Icono, iconoCategoria } from './Icono'

/** Las categorías como iconos. Debajo se lee el nombre de la elegida. */
export function SelectorCategoria({ valor, alElegir }: { valor: string; alElegir: (c: string) => void }) {
  return (
    <div>
      <div role="group" aria-label="Categoría" style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: '2px 6px' }}>
        {CATEGORIAS_GASTO.map((c) => (
          <button key={c} type="button" aria-label={c} aria-pressed={c === valor} onClick={() => alElegir(c)}
            style={{ width: 'calc(20% - 6px)', minWidth: 48, height: 48, padding: 0, display: 'grid', placeItems: 'center', border: 0, borderRadius: 17, background: 'none', boxShadow: c === valor ? 'inset 0 0 0 2.5px var(--acento)' : 'none' }}>
            <span className="insignia" style={{ ...disco(colorCategoria(c)), width: 38, height: 38, borderRadius: 13 }}><Icono nombre={iconoCategoria(c)} tamano={21} /></span>
          </button>
        ))}
      </div>
      <p className="tenue" aria-live="polite" style={{ marginTop: 2, textAlign: 'center' }}>{valor}</p>
    </div>
  )
}
