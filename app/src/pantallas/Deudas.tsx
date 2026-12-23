import { useState } from 'react'
import { Pantalla } from '../componentes/Cabecera'
import { Progreso } from '../componentes/Controles'
import { Vacio } from '../componentes/Vacio'
import { abonar } from '../datos/deudas'
import { eliminarMovimiento } from '../datos/movimientos'
import { abonado } from '../dominio/plan'
import type { Deuda } from '../dominio/tipos'
import { useApp } from '../estado/contexto'
import css from './Deudas.module.css'

export function Deudas() {
  const { deudas, movimientos, $, abrir, ejecutar, avisar } = useApp()
  const [lado, setLado] = useState<Deuda['lado']>(() => (deudas.length && !deudas.some((d) => d.lado === 'cobrar') ? 'pagar' : 'cobrar'))
  const cobro = lado === 'cobrar'
  const falta = (d: Deuda) => d.total - abonado(d, movimientos)
  const total = (l: Deuda['lado']) => deudas.filter((d) => d.lado === l).reduce((s, d) => s + falta(d), 0)
  // Las saldadas van al final.
  const lista = deudas.filter((d) => d.lado === lado).sort((a, b) => Number(falta(a) === 0) - Number(falta(b) === 0))

  const saldar = async (d: Deuda) => {
    const error = await ejecutar(() => abonar(d.id, falta(d)), `Deuda con ${d.nombre} saldada.`, eliminarMovimiento)
    if (error) avisar({ texto: error })
  }

  return (
    <Pantalla titulo="Deudas y préstamos" volver="/" arriba={
      <div className={css.lados} role="group" aria-label="Tipo de deuda">
        <button type="button" aria-pressed={cobro} onClick={() => setLado('cobrar')}>Me deben <b>{$(total('cobrar'))}</b></button>
        <button type="button" aria-pressed={!cobro} onClick={() => setLado('pagar')}>Debo <b>{$(total('pagar'))}</b></button>
      </div>
    }>
      {lista.length === 0 && <Vacio icono="deudas" titulo={cobro ? 'Nadie te debe dinero' : 'No debes dinero'} texto={cobro ? 'Anota aquí lo que prestes para no olvidarlo.' : 'Anota aquí lo que te presten o compres a plazos.'} />}
      {lista.map((d) => {
        const resta = falta(d)
        return (
          <section key={d.id} className="tarjeta" aria-label={d.nombre}>
            <button type="button" aria-label={`Editar deuda de ${d.nombre}`} onClick={() => abrir({ tipo: 'deuda', lado, deuda: d })} style={{ width: '100%', padding: 0, display: 'flex', alignItems: 'center', gap: 12, border: 0, background: 'none', textAlign: 'left' }}>
              <span className="insignia" style={{ width: 48, height: 48, background: 'var(--suave)', color: 'var(--acento)', fontSize: '1.1875rem', fontWeight: 700 }}>{d.nombre.charAt(0).toUpperCase()}</span>
              <span className="crece"><b style={{ fontSize: '1.0625rem' }}>{d.nombre}</b>{d.nota && <span className="tenue" style={{ fontSize: '0.875rem' }}>{d.nota}</span>}</span>
              <span style={{ textAlign: 'right' }}><b style={{ display: 'block', fontSize: '1.3125rem', lineHeight: 1.2, fontWeight: 800, letterSpacing: '-0.02em' }}>{$(resta)}</b><span className="tenue" style={{ fontSize: '0.875rem' }}>por pagar</span></span>
            </button>
            <div style={{ margin: '14px 0 7px' }}><Progreso valor={((d.total - resta) / d.total) * 100} color="#1f8fa9" /></div>
            <span style={{ fontSize: '0.875rem' }}>Pagado {$(d.total - resta)} de {$(d.total)}</span>
            {resta === 0 ? <b className="positivo" style={{ display: 'block', marginTop: 8 }}>Deuda saldada</b> : (
              <div className="fila-botones" style={{ marginTop: 12 }}>
                <button type="button" className="boton-suave" aria-label={`Abonar, ${d.nombre}`} onClick={() => abrir({ tipo: 'abono', deuda: d })}>Abonar</button>
                <button type="button" className="boton-primario" aria-label={`${cobro ? 'Me pagó todo' : 'Pagué todo'}, ${d.nombre}`} onClick={() => void saldar(d)}>{cobro ? 'Me pagó todo' : 'Pagué todo'}</button>
              </div>
            )}
          </section>
        )
      })}
      <button type="button" className="boton-primario" onClick={() => abrir({ tipo: 'deuda', lado })}>{cobro ? 'Alguien me debe' : 'Le debo a alguien'}</button>
      <p className="tenue" style={{ margin: '0 10px', textAlign: 'center', fontSize: '0.875rem' }}>Los abonos cambian tu dinero, pero no cuentan como ingreso ni gasto.</p>
    </Pantalla>
  )
}
