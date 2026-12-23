import type { ReactNode } from 'react'
import { porcentaje } from '../dominio/dinero'
import type { Parte } from '../dominio/estadisticas'
import { useApp } from '../estado/contexto'

export interface ParteColor extends Parte { color: string; detalle?: string }

/** Barra horizontal repartida. Los números van aparte, en la leyenda. */
export function BarraPartida({ partes, alto = 14 }: { partes: ParteColor[]; alto?: number }) {
  const visibles = partes.filter((p) => p.monto > 0)
  return (
    <div aria-hidden="true" style={{ display: 'flex', gap: 4, height: alto, background: visibles.length ? undefined : 'var(--pista)', borderRadius: 11 }} className="crecer">
      {visibles.map((p) => <div key={p.nombre} style={{ flex: `${p.monto} 1 0`, minWidth: 6, borderRadius: Math.min(11, alto / 2), background: p.color }} />)}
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

/** Anillo de categorías: al tocar un tramo se elige. En el centro, lo elegido. */
export function Anillo({ partes, elegida, alElegir, children }: { partes: ParteColor[]; elegida: string; alElegir: (nombre: string) => void; children: ReactNode }) {
  const total = partes.reduce((s, p) => s + p.monto, 0) || 1
  const vuelta = 2 * Math.PI * 82
  // Las puntas son redondas y sobresalen: el hueco evita que se pisen. Con una sola parte no hace falta.
  const hueco = partes.length > 1 ? 24 : 0
  let recorrido = 0
  return (
    <div style={{ position: 'relative', width: 'min(100%, 258px)', margin: '0 auto', aspectRatio: '1' }}>
      <svg viewBox="0 0 200 200" fill="none" aria-hidden="true" style={{ width: '100%', display: 'block' }}>
        <circle cx="100" cy="100" r="82" stroke="var(--pista)" strokeWidth="6" />
        {partes.map((p) => {
          const largo = (p.monto / total) * vuelta
          const giro = ((recorrido + Math.min(hueco, largo) / 2) / vuelta) * 360 - 90
          recorrido += largo
          return <circle key={p.nombre} cx="100" cy="100" r="82" stroke={p.color} strokeLinecap="round" strokeWidth={p.nombre === elegida ? 22 : 17} strokeDasharray={`${Math.max(0.1, largo - hueco)} ${vuelta}`} transform={`rotate(${giro} 100 100)`} style={{ cursor: 'pointer', transition: 'stroke-width 200ms' }} onClick={() => alElegir(p.nombre)} />
        })}
      </svg>
      <div style={{ position: 'absolute', inset: '19%', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', textAlign: 'center', pointerEvents: 'none' }}>{children}</div>
    </div>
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
              <span style={{ width: 28, height: b.monto ? Math.max(4, Math.round((b.monto / mayor) * alto)) : 0, maxWidth: '70%', borderRadius: '8px 8px 0 0', background: marcada ? 'var(--acento)' : 'var(--otro-mes)' }} />
            </span>
            <span style={{ display: 'grid', placeItems: 'center', minHeight: 36, fontSize: '0.875rem', fontWeight: marcada ? 700 : 500 }}>{b.texto}</span>
          </button>
        )
      })}
    </div>
  )
}
