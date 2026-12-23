import { useCallback, useState } from 'react'
import { Pantalla } from '../componentes/Cabecera'
import { SelectorCategoria } from '../componentes/SelectorCategoria'
import { MontoGrande, pulsar, Teclado } from '../componentes/Teclado'
import { leerMonto } from '../dominio/dinero'
import { meAlcanza } from '../dominio/plan'
import { GENERAL, nombreCategoria } from '../dominio/tipos'
import { useApp } from '../estado/contexto'

const FONDO = { vacio: 'var(--superficie)', si: 'var(--suave)', limite: 'var(--ambar-suave)', no: 'var(--malo-suave)' }

export function Alcanza() {
  const { libre, presupuestos, movimientos, hoy, ajustes, $real, abrir } = useApp()
  const [monto, setMonto] = useState('')
  const [categoria, setCategoria] = useState('Alimentación')
  const tecla = useCallback((t: string) => setMonto((m) => pulsar(m, t)), [])

  const r = meAlcanza(leerMonto(monto) ?? 0, categoria, libre, presupuestos, movimientos, hoy)
  const [titular, detalle] = {
    vacio: ['¿Cuánto cuesta?', 'Escribe el precio y te digo si te alcanza.'],
    si: ['Sí, te alcanza', `Después podrías gastar ${$real(r.porDia)} al día.`],
    limite: ['Sí, pero con cuidado', r.pasa ? `Pasarías tu límite ${r.pasa.categoria === GENERAL ? 'del mes' : `de ${nombreCategoria(r.pasa.categoria)}`} por ${$real(r.pasa.exceso)}.` : ''],
    no: ['Este mes no', `Te faltarían ${$real(-r.queda)}.`],
  }[r.nivel] as [string, string]

  return (
    <Pantalla titulo="¿Me alcanza?" volver="/mas" portada={<MontoGrande simbolo={ajustes.simbolo} monto={monto} />}>
      {/* Altura fija: las teclas no se mueven cuando cambia la respuesta. */}
      <section aria-live="polite" aria-label="Respuesta" className="respuesta" style={{ minHeight: 106, padding: '18px 22px', background: FONDO[r.nivel], transition: 'background 250ms' }}>
        <b style={{ marginBottom: 4, fontSize: '1.5rem' }}>{titular}</b>{detalle}
      </section>
      <div className="fila-botones" style={{ minHeight: 52, visibility: r.nivel === 'vacio' ? 'hidden' : undefined }}>
        <button type="button" className="boton-suave" onClick={() => abrir({ tipo: 'meta', inicial: { nombre: `Compra de ${nombreCategoria(categoria).toLowerCase()}`, objetivo: monto } })}>Ahorrar para esto</button>
        {r.nivel !== 'no' && <button type="button" className="boton-primario" onClick={() => abrir({ tipo: 'agregar', clase: 'gasto', monto, categoria })}>Comprarlo</button>}
      </div>
      <Teclado alPulsar={tecla} />
      <b>¿En qué sería?</b>
      <SelectorCategoria valor={categoria} alElegir={setCategoria} />
    </Pantalla>
  )
}
