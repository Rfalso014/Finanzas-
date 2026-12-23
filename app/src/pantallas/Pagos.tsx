import { useState } from 'react'
import { Cifra, Pantalla } from '../componentes/Cabecera'
import { colorCategoria, disco } from '../componentes/colores'
import { Icono, iconoCategoria } from '../componentes/Icono'
import { Vacio } from '../componentes/Vacio'
import { eliminarMovimiento } from '../datos/movimientos'
import { pagar } from '../datos/pagos'
import { diaDe, diasDelMes, nombreMes } from '../dominio/fechas'
import { cuandoVence, pagosDelMes, porPagar, type PagoDelMes } from '../dominio/plan'
import { useApp } from '../estado/contexto'

const SEMANA = ['lun', 'mar', 'mié', 'jue', 'vie', 'sáb', 'dom']

export function Pagos() {
  const { pagos, movimientos, hoy, mes, $, abrir, ejecutar, avisar } = useApp()
  const [dia, setDia] = useState(0)
  const lista = pagosDelMes(pagos, movimientos, mes)
  const proximo = lista.find((p) => !p.pagado)
  const vistos = lista.filter((p) => !dia || diaDe(p.fecha) === dia)
  // Los que empiezan el mes que viene también deben verse: si no, parecería que no se guardaron.
  const futuros = dia ? [] : pagos.filter((p) => p.desde > mes)
  // getUTCDay cuenta desde el domingo; aquí la semana empieza el lunes.
  const huecos = (new Date(`${mes}-01T00:00:00Z`).getUTCDay() + 6) % 7

  const yaPague = async (p: PagoDelMes) => {
    const error = await ejecutar(() => pagar(p.pago.id, mes), `${p.pago.nombre} pagado.`, eliminarMovimiento)
    if (error) avisar({ texto: error })
  }
  const fila = (p: PagoDelMes) => (
    <li key={p.pago.id} style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '6px 0' }}>
      <button type="button" aria-label={`Editar ${p.pago.nombre}`} onClick={() => abrir({ tipo: 'pago', pago: p.pago })} style={{ flex: 1, minWidth: 0, minHeight: 56, padding: 0, display: 'flex', alignItems: 'center', gap: 12, border: 0, background: 'none', textAlign: 'left' }}>
        <span className="insignia" style={disco(colorCategoria(p.pago.categoria))}><Icono nombre={iconoCategoria(p.pago.categoria)} tamano={22} /></span>
        <span className="crece"><b>{p.pago.nombre}</b><span className="tenue" style={{ fontSize: '0.875rem' }}>{p.pagado ? `Pagado, día ${diaDe(p.fecha)}` : cuandoVence(p.fecha, hoy)}</span></span>
      </button>
      <span style={{ display: 'grid', justifyItems: 'end', gap: 3 }}>
        <b className={p.pagado ? 'tenue' : ''} style={{ fontSize: '1rem' }}>{$(p.pago.monto)}</b>
        {!p.pagado && <button type="button" className="boton-suave" aria-label={`Marcar ${p.pago.nombre} como pagado`} style={{ minHeight: 44, padding: '0 14px', borderRadius: 14, fontSize: '0.875rem' }} onClick={() => void yaPague(p)}>Ya lo pagué</button>}
      </span>
    </li>
  )

  return (
    <Pantalla titulo="Pagos fijos" volver="/" arriba={<Cifra rotulo="Falta por pagar" monto={porPagar(lista)} pie={proximo ? `Sigue ${proximo.pago.nombre}: ${cuandoVence(proximo.fecha, hoy).toLowerCase()}` : lista.length ? 'Ya pagaste todo este mes' : `Nada pendiente en ${nombreMes(mes)}`} />}>
      <section className="tarjeta" aria-label={`Calendario de ${nombreMes(mes)}`} style={{ padding: '16px 12px 12px' }}>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, minmax(0, 1fr))', textAlign: 'center' }}>
          {SEMANA.map((d) => <span key={d} className="tenue" style={{ fontSize: '0.8125rem' }}>{d}</span>)}
          {Array.from({ length: diasDelMes(mes) }, (_, i) => i + 1).map((d) => {
            const suyos = lista.filter((p) => diaDe(p.fecha) === d)
            const activo = dia === d
            const esHoy = d === diaDe(hoy)
            return (
              <button key={d} type="button" aria-pressed={activo} aria-current={esHoy ? 'date' : undefined}
                aria-label={`Día ${d}${suyos.length ? `, ${suyos.map((p) => `${p.pago.nombre}${p.pagado ? ' pagado' : ''}`).join(', ')}` : ''}`} onClick={() => setDia(activo ? 0 : d)}
                style={{ gridColumnStart: d === 1 ? huecos + 1 : undefined, height: 46, padding: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 4, border: 0, borderRadius: 14, fontSize: '0.9375rem', lineHeight: 1.1, background: activo ? 'var(--seccion)' : esHoy ? 'var(--suave)' : 'none', color: activo ? '#fff' : undefined, fontWeight: esHoy || suyos.length ? 700 : 400 }}>
                {d}<span style={{ width: 16, height: 5, borderRadius: 3, background: !suyos.length ? 'transparent' : activo ? '#fff' : suyos.every((p) => p.pagado) ? '#4fc49f' : 'var(--por-pagar)' }} />
              </button>
            )
          })}
        </div>
      </section>
      {pagos.length === 0 ? <Vacio icono="pagos" titulo="Anota lo que pagas cada mes" texto="Alquiler, Internet, luz… Se restan de lo que puedes gastar y te avisamos antes de que venzan." /> : (
        <section className="tarjeta">
          <div className="entre" style={{ minHeight: 36 }}><h2>{dia ? `Día ${dia}` : 'Este mes'}</h2>{dia > 0 && <button type="button" className="boton-texto" style={{ margin: '-6px 0' }} onClick={() => setDia(0)}>Ver todos</button>}</div>
          <ul style={{ margin: 0, padding: 0, listStyle: 'none' }}>
            {vistos.filter((p) => !p.pagado).map(fila)}
            {vistos.filter((p) => p.pagado).map(fila)}
            {futuros.map((p) => (
              <li key={p.id}><button type="button" className="fila" aria-label={`Editar ${p.nombre}`} style={{ padding: '6px 0' }} onClick={() => abrir({ tipo: 'pago', pago: p })}>
                <span className="insignia" style={disco(colorCategoria(p.categoria))}><Icono nombre={iconoCategoria(p.categoria)} tamano={22} /></span>
                <span className="crece"><b>{p.nombre}</b><span className="tenue" style={{ fontSize: '0.875rem' }}>Empieza en {nombreMes(p.desde)}, día {p.dia}</span></span><b className="tenue" style={{ fontSize: '1rem' }}>{$(p.monto)}</b>
              </button></li>
            ))}
          </ul>
          {vistos.length + futuros.length === 0 && <p className="tenue" style={{ margin: '6px 0' }}>No hay pagos fijos ese día.</p>}
        </section>
      )}
      <button type="button" className="boton-primario" onClick={() => abrir({ tipo: 'pago' })}>Agregar pago fijo</button>
    </Pantalla>
  )
}
