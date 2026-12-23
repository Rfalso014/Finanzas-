import { useState } from 'react'
import { useNavigate } from 'react-router'
import cab from '../componentes/Cabecera.module.css'
import { FilaMovimiento } from '../componentes/FilaMovimiento'
import { Icono } from '../componentes/Icono'
import { buscar } from '../dominio/buscar'
import { useApp } from '../estado/contexto'

const IDEAS = ['¿Cuánto me queda?', '¿Cuánto gasté en comida?', '¿Qué pago sigue?', '¿Quién me debe?', '¿Cuánto he ahorrado?', '¿Cuánto gasté ayer?', '¿Cuánto gasté el mes pasado?']

export function Buscar() {
  const app = useApp()
  const navegar = useNavigate()
  const [texto, setTexto] = useState('')
  const r = buscar(texto, app)
  return (
    <main className={cab.pantalla}>
      <header className={cab.cabecera}>
        <div className={cab.fila}>
          <button type="button" className="boton-icono" aria-label="Volver" onClick={() => (window.history.state?.idx > 0 ? navegar(-1) : navegar('/'))}><Icono nombre="anterior" /></button>
          <label className="buscador"><Icono nombre="buscar" /><input type="search" enterKeyHint="search" aria-label="Buscar" autoComplete="off" autoFocus placeholder="Busca o pregunta algo" value={texto} onChange={(e) => setTexto(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur() }} /></label>
        </div>
      </header>
      <div className={cab.cuerpo} aria-live="polite">
        {r ? (
          <>
            <section className="respuesta ticket">{r.titulo}{r.valor && <b>{r.valor}</b>}{r.pie}</section>
            <ul className="lista">{r.movimientos.map((m) => <FilaMovimiento key={m.id} m={m} />)}</ul>
          </>
        ) : texto.trim().length > 1 ? (
          <p className="tarjeta">No encontré nada con eso. Prueba con una categoría, como «transporte», o con el nombre de un gasto.</p>
        ) : (
          <section className="pila">
            <h2>Prueba con</h2>
            <div className="chips">{IDEAS.map((i) => <button key={i} type="button" className="chip" onClick={() => setTexto(i)}>{i}</button>)}</div>
          </section>
        )}
      </div>
    </main>
  )
}
