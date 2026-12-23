import { useEffect } from 'react'

const TECLAS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '.', '0', '⌫']

/** Añade una tecla al monto. Como mucho 8 cifras y 2 decimales. */
export function pulsar(monto: string, tecla: string): string {
  if (tecla === '⌫') return monto.slice(0, -1)
  if (tecla === '.') return monto.includes('.') ? monto : `${monto || '0'}.`
  if (monto === '0') return tecla
  return /^\d{1,8}(\.\d{0,2})?$/.test(monto + tecla) ? monto + tecla : monto
}

/** Lo que se ve mientras escribes: "1250.5" → "1,250.5". */
export const verMonto = (monto: string) => {
  const [enteros = '', decimales] = (monto || '0').split('.')
  return Number(enteros).toLocaleString('en-US') + (decimales === undefined ? '' : `.${decimales}`)
}

/** Teclado propio: no tapa la pantalla como el de Android. También acepta un teclado físico. */
export function Teclado({ alPulsar, alto = 50 }: { alPulsar: (tecla: string) => void; alto?: number }) {
  useEffect(() => {
    const escuchar = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || (e.target as HTMLElement).closest('input, select, textarea')) return
      const t = e.key === 'Backspace' ? '⌫' : e.key === ',' ? '.' : e.key
      if (TECLAS.includes(t)) alPulsar(t)
    }
    window.addEventListener('keydown', escuchar)
    return () => window.removeEventListener('keydown', escuchar)
  }, [alPulsar])
  return (
    <div role="group" aria-label="Teclado" style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 7 }}>
      {TECLAS.map((t) => (
        <button key={t} type="button" aria-label={t === '⌫' ? 'Borrar' : t === '.' ? 'Punto' : t} onClick={() => alPulsar(t)}
          style={{ height: alto, padding: 0, border: 0, borderRadius: 16, background: 'var(--tarjeta)', fontSize: '1.375rem', fontWeight: 700 }}>{t}</button>
      ))}
    </div>
  )
}
