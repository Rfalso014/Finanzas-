import { useState } from 'react'
import { Pantalla } from '../componentes/Cabecera'
import { colorCategoria } from '../componentes/colores'
import { Hecho, Insignia } from '../componentes/Controles'
import { iconoCategoria } from '../componentes/Icono'
import { Vacio } from '../componentes/Vacio'
import { eliminarMovimiento, restaurarMovimiento } from '../datos/movimientos'
import { pagar } from '../datos/pagos'
import { diaDe, diasDelMes, nombreMes } from '../dominio/fechas'
import { clavePago, cuandoVence, pagosDelMes, porPagar, type PagoDelMes } from '../dominio/plan'
import { useApp } from '../estado/contexto'
import css from './Pagos.module.css'

const SEMANA = ['L', 'M', 'M', 'J', 'V', 'S', 'D']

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

  /** Marcar crea el gasto; desmarcar lo elimina. Las dos cosas se pueden deshacer. */
  const marcar = async (p: PagoDelMes) => {
    const gasto = movimientos.find((m) => m.pagoId === clavePago(p.pago.id, mes))
    const error = gasto
      ? await ejecutar(() => eliminarMovimiento(gasto.id), `${p.pago.nombre} vuelve a estar pendiente.`, () => restaurarMovimiento(gasto.id))
      : await ejecutar(() => pagar(p.pago.id, mes), `${p.pago.nombre} pagado.`, eliminarMovimiento)
    if (error) avisar({ texto: error })
  }

  return (
    <Pantalla titulo="Gastos fijos" volver="/mas" portada={pagos.length > 0 && (
          <div className="visor">
            <p className="titular">{proximo ? `${proximo.pago.nombre} ${cuandoVence(proximo.fecha, hoy).toLowerCase()}` : 'No falta ningún pago este mes'}</p>
            <p className="tenue">{proximo ? <>Faltan <span data-cifra>{$(porPagar(lista))}</span> este mes. Toca el círculo cuando pagues.</> : 'Todos los pagos están hechos.'}</p>
          </div>
    )}>
      {pagos.length === 0 ? <Vacio icono="pagos" titulo="Anota lo que pagas cada mes" texto="Alquiler, Internet, luz… Se restan de lo que puedes gastar y te avisamos antes de que venzan." /> : (
        <>
          <section className={css.calendario} aria-label={`Calendario de ${nombreMes(mes)}`}>
            {SEMANA.map((d, i) => <small key={i} aria-hidden="true">{d}</small>)}
            {Array.from({ length: diasDelMes(mes) }, (_, i) => i + 1).map((d) => {
              const suyos = lista.filter((p) => diaDe(p.fecha) === d)
              const estado = !suyos.length ? '' : suyos.every((p) => p.pagado) ? css.pagado : css.pendiente
              return (
                <button key={d} type="button" className={`${estado} ${d === diaDe(hoy) ? css.hoy : ''}`} aria-pressed={dia === d} aria-current={d === diaDe(hoy) ? 'date' : undefined} style={d === 1 ? { gridColumnStart: huecos + 1 } : undefined}
                  aria-label={`Día ${d}${suyos.length ? `, ${suyos.map((p) => `${p.pago.nombre}${p.pagado ? ' pagado' : ''}`).join(', ')}` : ''}`} onClick={() => setDia(dia === d ? 0 : d)}><span>{d}</span></button>
              )
            })}
          </section>
          <section>
            {dia > 0 && <div className="entre"><h2>Día {dia}</h2><button type="button" className="boton-texto" onClick={() => setDia(0)}>Ver todos</button></div>}
            <ul className="lista">
              {[...vistos].sort((a, b) => Number(a.pagado) - Number(b.pagado)).map((p) => (
                <li key={p.pago.id} style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <button type="button" className="fila" style={{ flex: 1, minWidth: 0 }} aria-label={`Editar ${p.pago.nombre}`} onClick={() => abrir({ tipo: 'pago', pago: p.pago })}>
                    <Insignia icono={iconoCategoria(p.pago.categoria)} color={colorCategoria(p.pago.categoria)} />
                    <span className="crece"><b>{p.pago.nombre}</b><span className="tenue">{p.pagado ? 'Pagado' : `Día ${diaDe(p.fecha)}, ${$(p.pago.monto)}`}</span></span>
                  </button>
                  <Hecho nombre={`Marcar ${p.pago.nombre} como pagado`} activo={p.pagado} alTocar={() => void marcar(p)} />
                </li>
              ))}
              {futuros.map((p) => (
                <li key={p.id}><button type="button" className="fila" aria-label={`Editar ${p.nombre}`} onClick={() => abrir({ tipo: 'pago', pago: p })}>
                  <Insignia icono={iconoCategoria(p.categoria)} color={colorCategoria(p.categoria)} />
                  <span className="crece"><b>{p.nombre}</b><span className="tenue">Empieza en {nombreMes(p.desde)}, día {p.dia}</span></span>
                </button></li>
              ))}
            </ul>
            {vistos.length + futuros.length === 0 && <p className="tenue">{dia ? 'No hay gastos fijos ese día.' : 'No hay gastos fijos este mes.'}</p>}
          </section>
        </>
      )}
      <button type="button" className={pagos.length ? 'boton-suave' : 'boton-primario'} onClick={() => abrir({ tipo: 'pago' })}>Agregar gasto fijo</button>
    </Pantalla>
  )
}
