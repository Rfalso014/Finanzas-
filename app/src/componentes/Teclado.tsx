import { useEffect, useRef } from 'react'
import { Icono } from './Icono'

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
export function Teclado({ alPulsar }: { alPulsar: (tecla: string) => void }) {
  const propio = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const escuchar = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || (e.target as HTMLElement).closest('input, select, textarea')) return
      // Con una hoja abierta solo escribe el teclado de la hoja, no el de la pantalla de detrás.
      const hoja = document.querySelector('dialog[open]')
      if (hoja && !hoja.contains(propio.current)) return
      const t = e.key === 'Backspace' ? '⌫' : e.key === ',' ? '.' : e.key
      if (TECLAS.includes(t)) alPulsar(t)
    }
    window.addEventListener('keydown', escuchar)
    return () => window.removeEventListener('keydown', escuchar)
  }, [alPulsar])
  return (
    <div ref={propio} role="group" aria-label="Teclado" className="teclado">
      {TECLAS.map((t) => (
        <button key={t} type="button" aria-label={t === '⌫' ? 'Borrar' : t === '.' ? 'Punto' : t} onClick={() => alPulsar(t)}>{t === '⌫' ? <Icono nombre="borrar" tamano={26} /> : t}</button>
      ))}
    </div>
  )
}

/** El monto que se está escribiendo con el teclado. */
export function MontoGrande({ simbolo, monto }: { simbolo: string; monto: string }) {
  return <output aria-live="polite" data-monto className={`monto-grande ${monto ? '' : 'cero'} ${monto.length > 7 ? 'largo' : ''}`}>{simbolo}{verMonto(monto)}</output>
}
