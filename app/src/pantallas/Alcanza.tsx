import { useCallback, useState } from 'react'
import { Pantalla } from '../componentes/Cabecera'
import cab from '../componentes/Cabecera.module.css'
import { SelectorCategoria } from '../componentes/SelectorCategoria'
import { pulsar, Teclado, verMonto } from '../componentes/Teclado'
import { leerMonto } from '../dominio/dinero'
import { meAlcanza } from '../dominio/plan'
import { GENERAL } from '../dominio/tipos'
import { useApp } from '../estado/contexto'

const FONDO = { vacio: 'var(--tarjeta)', si: 'var(--bien-suave)', limite: 'var(--ambar-suave)', no: 'var(--malo-suave)' }

export function Alcanza() {
  const { libre, presupuestos, movimientos, hoy, ajustes, $, $real, abrir } = useApp()
  const [monto, setMonto] = useState('')
  const [categoria, setCategoria] = useState('Alimentación')
  const tecla = useCallback((t: string) => setMonto((m) => pulsar(m, t)), [])

  const precio = leerMonto(monto) ?? 0
  const r = meAlcanza(precio, categoria, libre, presupuestos, movimientos, hoy)
  const conLimite = presupuestos.some((p) => p.categoria === categoria)
  const [titular, detalle] = {
    vacio: ['Escribe el precio de lo que quieres comprar', 'Lo comparo con lo que puedes gastar y con tus límites.'],
    si: ['Sí, te alcanza', conLimite ? `Quedas dentro de tu límite de ${categoria}.` : 'Ya cuenta los pagos fijos que te faltan este mes.'],
    limite: ['Alcanza, pero pasas tu límite', r.pasa ? `Pasarías el límite ${r.pasa.categoria === GENERAL ? 'de todos tus gastos' : `de ${r.pasa.categoria}`} por ${$real(r.pasa.exceso)}.` : ''],
    no: ['No te alcanza este mes', `Te faltarían ${$real(-r.queda)}. Puedes ahorrar para comprarlo después.`],
  }[r.nivel] as [string, string]

  return (
    <Pantalla titulo="¿Me alcanza?" volver="/" arriba={
      <div className={cab.cifra}>
        <span className={cab.rotulo}>¿Cuánto cuesta?</span>
        <p className={cab.monto} aria-live="polite" data-precio style={{ fontSize: monto.length > 7 ? 40 : 54 }}><small>{ajustes.simbolo}</small>{verMonto(monto)}</p>
      </div>
    }>
      {/* Altura fija: las teclas no se mueven cuando cambia la respuesta. */}
      <section aria-live="polite" aria-label="Respuesta" style={{ minHeight: 232, padding: '16px 18px', display: 'flex', flexDirection: 'column', borderRadius: 24, background: FONDO[r.nivel], transition: 'background 250ms' }}>
        <h2 style={{ fontSize: '1.3125rem', lineHeight: 1.25, fontWeight: 800 }}>{titular}</h2>
        <p style={{ marginTop: 3, fontSize: '0.9375rem' }}>{detalle}</p>
        {r.nivel === 'vacio' ? <p className="tenue" style={{ marginTop: 'auto' }}>Ahora puedes gastar <b style={{ color: 'var(--tinta)' }}>{$(libre)}</b></p> : (
          <>
            <div className="dos" style={{ marginTop: 10 }}>
              <span style={{ fontSize: '0.875rem' }}>Te quedaría<b style={{ display: 'block', fontSize: '1.25rem', lineHeight: 1.3 }}>{$(r.queda)}</b></span>
              <span style={{ fontSize: '0.875rem' }}>Al día<b style={{ display: 'block', fontSize: '1.25rem', lineHeight: 1.3 }}>{$(r.porDia)}</b></span>
            </div>
            <div className="fila-botones" style={{ marginTop: 'auto', paddingTop: 10, gridAutoColumns: 'auto', fontSize: '0.9375rem' }}>
              <button type="button" className="boton-primario" style={{ padding: '0 8px', background: 'var(--tarjeta)', color: 'var(--tinta)' }} onClick={() => abrir({ tipo: 'meta', inicial: { nombre: `Compra de ${categoria.toLowerCase()}`, objetivo: monto } })}>Ahorrar para esto</button>
              {r.nivel !== 'no' && <button type="button" className="boton-primario" style={{ padding: '0 8px' }} onClick={() => abrir({ tipo: 'agregar', clase: 'gasto', monto, categoria })}>Comprarlo</button>}
            </div>
          </>
        )}
      </section>
      <SelectorCategoria valor={categoria} alElegir={setCategoria} />
      <Teclado alPulsar={tecla} alto={48} />
    </Pantalla>
  )
}
