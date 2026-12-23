import { useState, type FormEvent, type ReactNode } from 'react'
import { useApp } from '../estado/contexto'
import { disco } from './colores'
import { Icono, type NombreIcono } from './Icono'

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

export function Progreso({ valor, color, alto = 12 }: { valor: number; color: string; alto?: number }) {
  return <div className="progreso" aria-hidden="true" style={{ height: alto, borderRadius: alto }}><span className="crecer" style={{ width: `${Math.max(0, Math.min(100, valor))}%`, borderRadius: alto, background: color }} /></div>
}

/** Elegir una de dos o tres opciones. */
export function Segmentos<T extends string>({ opciones, activo, alElegir, nombre }: { opciones: readonly (readonly [T, string])[]; activo: T; alElegir: (v: T) => void; nombre: string  }) {
  return (
    <div className="segmentos" role="group" aria-label={nombre}>
      {opciones.map(([v, texto]) => <button key={v} type="button" aria-pressed={v === activo} className={v === activo ? 'activo' : ''} onClick={() => alElegir(v)}>{texto}</button>)}
    </div>
  )
}

/** Fila con icono que lleva a otra pantalla. El texto dice cómo va eso, sin cifras si se puede. */
export function Ir({ icono, color, titulo, texto, clase = '', alTocar }: { icono: NombreIcono; color: string; titulo: string; texto: string; clase?: string; alTocar: () => void }) {
  return (
    <button type="button" className="fila" onClick={alTocar}>
      <Insignia icono={icono} color={color} />
      <span className="crece"><b>{titulo}</b><span className={`tenue ${clase}`}>{texto}</span></span>
      <span className="flecha"><Icono nombre="seguir" tamano={20} /></span>
    </button>
  )
}

export function Insignia({ icono, color }: { icono: NombreIcono; color: string }) {
  return <span className="insignia" style={disco(color)}><Icono nombre={icono} /></span>
}

/** Fila que se abre al tocarla y enseña los detalles. */
export function Desplegable({ inicio, titulo, texto, clase = '', abierto, alTocar, children }: { inicio: ReactNode; titulo: string; texto: string; clase?: string; abierto: boolean; alTocar: () => void; children: ReactNode }) {
  return (
    <section className="caja" aria-label={titulo}>
      <button type="button" className="fila" aria-expanded={abierto} onClick={alTocar}>
        {inicio}
        <span className="crece"><b>{titulo}</b><span className={`tenue ${clase}`}>{texto}</span></span>
        <span className="flecha"><Icono nombre="seguir" tamano={20} /></span>
      </button>
      {abierto && <div className="dentro">{children}</div>}
    </section>
  )
}

/** Círculo para marcar algo como hecho. */
export function Hecho({ nombre, activo, alTocar }: { nombre: string; activo: boolean; alTocar: () => void }) {
  return <button type="button" className="hecho" aria-label={nombre} aria-pressed={activo} onClick={alTocar}><Icono nombre="listo" grosor={2.4} /></button>
}
