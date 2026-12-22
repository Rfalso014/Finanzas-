import { porcentaje } from '../dominio/dinero'
import type { Parte } from '../dominio/estadisticas'
import { useApp } from '../estado/contexto'

export interface ParteColor extends Parte { color: string; detalle?: string }

/** Barra horizontal repartida. Los números van aparte, en la leyenda. */
export function BarraPartida({ partes }: { partes: ParteColor[] }) {
  const visibles = partes.filter((p) => p.monto > 0)
  return (
    <div aria-hidden="true" style={{ display: 'flex', gap: 2, height: 12, background: visibles.length ? undefined : 'var(--linea)', borderRadius: 4 }}>
      {visibles.map((p) => <div key={p.nombre} style={{ flex: `${p.monto} 1 0`, borderRadius: 4, background: p.color }} />)}
    </div>
  )
}

export function Leyenda({ partes }: { partes: ParteColor[] }) {
  const { $ } = useApp()
  const total = partes.reduce((s, p) => s + p.monto, 0)
  return (
    <ul style={{ margin: 0, padding: 0, listStyle: 'none' }}>
      {partes.map((p) => (
        <li key={p.nombre} style={{ display: 'flex', alignItems: 'center', gap: 10, minHeight: 36 }}>
          <span className="punto" style={{ background: p.color }} />
          <span className="crece">{p.nombre}{p.detalle && <span className="tenue" style={{ display: 'block', fontSize: '0.8125rem' }}>{p.detalle}</span>}</span>
          <span className="tenue">{porcentaje(p.monto, total)}%</span>
          <span style={{ minWidth: 84, textAlign: 'right', fontWeight: 600 }}>{$(p.monto)}</span>
        </li>
      ))}
    </ul>
  )
}

export function Dona({ partes, titulo }: { partes: ParteColor[]; titulo: string }) {
  const { $ } = useApp()
  const total = partes.reduce((s, p) => s + p.monto, 0)
  const vuelta = 2 * Math.PI * 74
  let recorrido = 0
  return (
    <svg width="180" height="180" viewBox="0 0 180 180" aria-hidden="true" style={{ display: 'block', margin: '14px auto' }}>
      {partes.map((p) => {
        const largo = (p.monto / total) * vuelta
        const inicio = recorrido
        recorrido += largo
        // Un hueco de 2 px separa las partes; con una sola parte no hace falta.
        return <circle key={p.nombre} cx="90" cy="90" r="74" fill="none" stroke={p.color} strokeWidth="22" strokeDasharray={`${partes.length > 1 ? Math.max(1, largo - 2) : largo} ${vuelta}`} strokeDashoffset={-inicio} transform="rotate(-90 90 90)" />
      })}
      <text x="90" y="88" textAnchor="middle" fill="currentColor" fontSize={$(total).length > 11 ? 16 : 22} fontWeight="640">{$(total)}</text>
      <text x="90" y="108" textAnchor="middle" fill="currentColor" fontSize="13">{titulo}</text>
    </svg>
  )
}

export interface Barra { clave: string; texto: string; monto: number; completo: string }

/** Barras verticales. Al tocar una se marca, y quien la usa muestra su cifra. */
export function Barras({ barras, activa, alElegir, alto = 128 }: { barras: Barra[]; activa: string; alElegir: (clave: string) => void; alto?: number }) {
  const { $ } = useApp()
  const mayor = Math.max(...barras.map((b) => b.monto), 1)
  return (
    <div style={{ display: 'grid', gridTemplateColumns: `repeat(${barras.length}, minmax(0, 1fr))`, marginTop: 10 }}>
      {barras.map((b) => {
        const marcada = b.clave === activa
        return (
          <button key={b.clave} type="button" aria-pressed={marcada} aria-label={`${b.completo}: ${$(b.monto)}`} onClick={() => alElegir(b.clave)} style={{ padding: 0, border: 0, background: 'none' }}>
            <span style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'center', height: alto + 8, borderBottom: '1px solid var(--linea)' }}>
              <span style={{ width: 24, height: b.monto ? Math.max(4, Math.round((b.monto / mayor) * alto)) : 0, borderRadius: '4px 4px 0 0', background: marcada ? 'var(--grafico-1)' : 'var(--barra-apagada)' }} />
            </span>
            <span style={{ display: 'grid', placeItems: 'center', minHeight: 36, fontSize: '0.875rem', fontWeight: marcada ? 640 : 420 }}>{b.texto}</span>
          </button>
        )
      })}
    </div>
  )
}
