import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Icono } from '../componentes/Icono'
import { comprobarHuella, comprobarPin, espera } from '../datos/bloqueo'
import { useApp } from '../estado/contexto'

const TIEMPO_FUERA = 60_000

/** Mientras está bloqueada, la app no dibuja nada de su contenido. */
export function Candado({ children }: { children: ReactNode }) {
  const { ajustes, cerrar } = useApp()
  const activo = !!ajustes.bloqueo
  const [abierta, setAbierta] = useState(!activo)
  const salida = useRef(0)

  useEffect(() => {
    if (!activo) { setAbierta(true); return }
    const revisar = () => {
      if (document.hidden) salida.current = Date.now()
      else if (salida.current && Date.now() - salida.current > TIEMPO_FUERA) { cerrar(); setAbierta(false) }
    }
    document.addEventListener('visibilitychange', revisar)
    return () => document.removeEventListener('visibilitychange', revisar)
  }, [activo, cerrar])

  return abierta ? children : <Bloqueada huella={!!ajustes.bloqueo?.huella} alAbrir={() => setAbierta(true)} />
}

function Bloqueada({ huella, alAbrir }: { huella: boolean; alAbrir: () => void }) {
  const [pin, setPin] = useState('')
  const [error, setError] = useState('')
  const [segundos, setSegundos] = useState(espera)
  const [ayuda, setAyuda] = useState(false)

  useEffect(() => {
    if (segundos <= 0) return
    const t = setTimeout(() => setSegundos(espera()), 1000)
    return () => clearTimeout(t)
  }, [segundos])

  const escribir = async (v: string) => {
    const limpio = v.replace(/\D/g, '')
    setPin(limpio)
    setError('')
    if (limpio.length < 6) return
    if (await comprobarPin(limpio)) return alAbrir()
    setPin('')
    setSegundos(espera())
    setError('PIN incorrecto.')
  }

  return (
    <main style={{ minHeight: '100dvh', padding: 20, display: 'grid', alignContent: 'center', background: 'var(--cabecera)' }}>
      <section className="tarjeta formulario" style={{ background: 'var(--suelo)' }}>
        <div style={{ textAlign: 'center', color: 'var(--acento)' }}><Icono nombre="candado" tamano={40} /></div>
        <h1 style={{ textAlign: 'center' }}>Escribe tu PIN</h1>
        <label className="campo">
          <span>PIN de 6 números</span>
          <input type="password" inputMode="numeric" autoComplete="off" maxLength={6} autoFocus disabled={segundos > 0} value={pin} onChange={(e) => void escribir(e.target.value)} style={{ textAlign: 'center', fontSize: '1.75rem', letterSpacing: '0.3em' }} />
        </label>
        {(error || segundos > 0) && <p className="error" role="alert">{error} {segundos > 0 && `Podrás probar otra vez en ${segundos} s.`}</p>}
        {huella && <button type="button" className="boton-primario" onClick={async () => ((await comprobarHuella()) ? alAbrir() : setError('No se reconoció. Usa tu PIN.'))}>Usar huella o rostro</button>}
        <button type="button" className="boton-texto" onClick={() => setAyuda(!ayuda)}>Olvidé mi PIN</button>
        {ayuda && <p className="pista">El PIN no se puede recuperar. Borra los datos de esta app desde los ajustes del teléfono y restaura tu copia de seguridad.</p>}
      </section>
    </main>
  )
}
