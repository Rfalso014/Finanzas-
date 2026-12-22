import { useState, type FormEvent, type ReactNode } from 'react'
import { mesDe, nombreMes, sumarMeses, type Mes } from '../dominio/fechas'
import { useApp } from '../estado/contexto'
import { Icono } from './Icono'

export function Chips<T extends string | number>({ opciones, activos, alElegir, texto = String, deslizable = false, nombre }: {
  opciones: readonly T[]; activos: readonly T[]; alElegir: (v: T) => void; texto?: (v: T) => string; deslizable?: boolean; nombre: string
}) {
  return (
    <div className={`chips ${deslizable ? 'deslizable' : ''}`} role="group" aria-label={nombre}>
      {opciones.map((o) => (
        <button key={o} type="button" className="chip" aria-pressed={activos.includes(o)} onClick={() => alElegir(o)}>{texto(o)}</button>
      ))}
    </div>
  )
}

export function Campo({ rotulo, children }: { rotulo: string; children: ReactNode }) {
  return <label className="campo"><span>{rotulo}</span>{children}</label>
}

export function CampoMonto({ valor, alCambiar, rotulo = 'Monto' }: { valor: string; alCambiar: (v: string) => void; rotulo?: string }) {
  const { ajustes } = useApp()
  return (
    <Campo rotulo={rotulo}>
      <span className="campo-monto">
        <span>{ajustes.simbolo}</span>
        {/* inputMode muestra el teclado numérico sin las flechas ni los redondeos de type="number" */}
        <input inputMode="decimal" autoComplete="off" placeholder="0" maxLength={14} value={valor} onChange={(e) => alCambiar(e.target.value.replace(/[^\d.,]/g, ''))} />
      </span>
    </Campo>
  )
}

/** Formulario que no se envía dos veces y muestra el error junto al botón. */
export function Formulario({ alEnviar, boton, children, listo = true }: { alEnviar: () => Promise<string | null>; boton: string; children: ReactNode; listo?: boolean }) {
  const [error, setError] = useState<string | null>(null)
  const [ocupado, setOcupado] = useState(false)
  const enviar = async (e: FormEvent) => {
    e.preventDefault()
    if (ocupado) return
    setOcupado(true)
    setError(await alEnviar())
    setOcupado(false)
  }
  return (
    <form className="formulario" onSubmit={enviar} noValidate>
      {children}
      {error && <p className="error" role="alert">{error}</p>}
      <button type="submit" className="boton-primario" disabled={ocupado || !listo}>{boton}</button>
    </form>
  )
}

export function Interruptor({ nombre, detalle, activo, alCambiar }: { nombre: string; detalle: string; activo: boolean; alCambiar: () => void }) {
  return (
    <button type="button" role="switch" aria-checked={activo} className="interruptor" onClick={alCambiar}>
      <span className="crece">{nombre}<span className="tenue" style={{ display: 'block' }}>{detalle}</span></span>
      <i />
    </button>
  )
}

export function Progreso({ valor, color }: { valor: number; color: string }) {
  return <div className="progreso" aria-hidden="true"><span style={{ width: `${Math.max(0, Math.min(100, valor))}%`, background: color }} /></div>
}

export const colorLimite = (usado: number) => (usado >= 100 ? 'var(--malo)' : usado >= 85 ? 'var(--grafico-2)' : 'var(--grafico-1)')

export function SelectorMes({ mes, alCambiar }: { mes: Mes; alCambiar: (m: Mes) => void }) {
  const { hoy } = useApp()
  return (
    <div className="entre">
      <button type="button" className="boton-icono" aria-label="Mes anterior" onClick={() => alCambiar(sumarMeses(mes, -1))}><Icono nombre="anterior" /></button>
      <h2 aria-live="polite" style={{ textTransform: 'capitalize' }}>{nombreMes(mes)} {mes.slice(0, 4)}</h2>
      <button type="button" className="boton-icono" aria-label="Mes siguiente" disabled={mes >= mesDe(hoy)} style={{ opacity: mes >= mesDe(hoy) ? 0.3 : 1 }} onClick={() => alCambiar(sumarMeses(mes, 1))}><Icono nombre="seguir" /></button>
    </div>
  )
}
