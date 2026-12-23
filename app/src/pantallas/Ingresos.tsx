import { Pantalla } from '../componentes/Cabecera'
import { AMBAR, AZUL, GRIS, MORADO, ROSA, VERDE } from '../componentes/colores'
import { Hecho, Insignia, Ir } from '../componentes/Controles'
import { FilaMovimiento } from '../componentes/FilaMovimiento'
import { BarraPartida, Leyenda } from '../componentes/Graficos'
import { Vacio } from '../componentes/Vacio'
import { eliminarMovimiento } from '../datos/movimientos'
import { confirmarEsperado, confirmarVencidos } from '../datos/recurrentes'
import { agrupar } from '../dominio/estadisticas'
import { cuandoLlega, fechaCorta, finDeMes, mesDe, nombreMes } from '../dominio/fechas'
import { useApp } from '../estado/contexto'

const sumar = (ms: { monto: number }[]) => ms.reduce((s, m) => s + m.monto, 0)
const COLOR_FRECUENCIA: Record<string, string> = { Diario: ROSA, Quincenal: MORADO, Semanal: AMBAR, Ocasional: VERDE, Mensual: AZUL }

export function Ingresos() {
  const { movimientos, esperados, reglas, ajustes, hoy, mes, $, abrir, ejecutar, avisar } = useApp()
  const ingresos = movimientos.filter((m) => m.tipo === 'ingreso')
  const delMes = ingresos.filter((m) => mesDe(m.fecha) === mes)
  const partes = agrupar(delMes, (m) => m.frecuencia ?? 'Ocasional').map((p) => ({ ...p, color: COLOR_FRECUENCIA[p.nombre] ?? GRIS }))
  const pendientes = esperados.filter((e) => e.estado === 'pendiente')
  const porRecibir = sumar(pendientes.filter((e) => e.fecha <= finDeMes(mes)))
  const vacio = ingresos.length + pendientes.length + reglas.length === 0

  const salarios = reglas.filter((r) => r.categoria === 'Salario')
  const otros = reglas.filter((r) => r.categoria !== 'Salario')
  const atrasados = pendientes.filter((e) => e.fecha <= hoy)
  // De lo que se repite basta con enseñar el próximo. Ver treinta días seguidos no ayuda.
  const vistas = new Set<string>()
  const cercanos = pendientes.filter((e) => {
    if (e.fecha <= hoy || !e.reglaId) return true
    if (vistas.has(e.reglaId)) return false
    vistas.add(e.reglaId)
    return true
  })
  const cobro = (id: string) => pendientes.find((e) => e.reglaId === id && e.fecha > hoy)

  const recibirTodos = async () => {
    const error = await ejecutar(() => confirmarVencidos(hoy), `${atrasados.length} ingresos recibidos.`)
    if (error) avisar({ texto: error })
  }
  const recibir = async (id: string, monto: number) => {
    const error = await ejecutar(() => confirmarEsperado(id), `Ingreso de ${$(monto)} recibido.`, eliminarMovimiento)
    if (error) avisar({ texto: error })
  }

  return (
    <Pantalla titulo="Ingresos" volver="/mas" portada={!vacio && (
        <div className="visor">
          <p className="titular">Recibiste <span data-cifra>{$(sumar(delMes))}</span></p>
          <p className="tenue">En {nombreMes(mes)}.{porRecibir > 0 && ` Faltan ${$(porRecibir)} por llegar.`}</p>
        </div>
      )}>
      {vacio && <Vacio icono="ingreso" titulo="No hay ingresos" texto="Registra lo que recibiste o lo que esperas recibir." />}
      <section>
        <h2>Mi salario</h2>
        {salarios.length ? (
          <div className="lineas">{salarios.map((r) => {
            const e = cobro(r.id)
            return <Ir key={r.id} icono="ingreso" color={VERDE} titulo={`${r.descripcion}, ${r.frecuencia.toLowerCase()}`} texto={`${$(r.monto)}${e ? `. ${cuandoLlega(e.fecha, hoy)}` : ''}`} alTocar={() => abrir({ tipo: 'salario', regla: r })} />
          })}</div>
        ) : (
          <>
            <p className="tenue" style={{ margin: '4px 0 14px' }}>Dinos si cobras diario, semanal, quincenal o mensual, y la app anota tus próximos cobros.</p>
            <button type="button" className="boton-primario" style={{ width: '100%' }} onClick={() => abrir({ tipo: 'salario' })}>Poner mi salario</button>
          </>
        )}
      </section>
      {cercanos.length > 0 && (
        <section>
          <h2>Por recibir</h2>
          <p className="tenue">{ajustes.salarioAutomatico && salarios.length ? 'Tu salario se suma solo en su fecha. Si llega antes, toca el círculo.' : 'Toca el círculo cuando llegue.'}</p>
          <ul className="lista">
            {cercanos.map((e) => (
              <li key={e.id} style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <button type="button" className="fila" style={{ flex: 1, minWidth: 0 }} onClick={() => abrir({ tipo: 'esperado', id: e.id })}>
                  <Insignia icono="reloj" color={AZUL} />
                  <span className="crece"><b>{e.descripcion}</b><span className={`tenue ${e.fecha < hoy ? 'ojo' : ''}`}>{fechaCorta(e.fecha)}{e.fecha < hoy && ', atrasado'}, {$(e.monto)}</span></span>
                </button>
                <Hecho nombre={`Ya recibí ${e.descripcion}, ${fechaCorta(e.fecha)}`} activo={false} alTocar={() => void recibir(e.id, e.monto)} />
              </li>
            ))}
          </ul>
          {atrasados.length > 1 && <button type="button" className="boton-suave" style={{ width: '100%', marginTop: 10 }} onClick={() => void recibirTodos()}>Ya recibí los {atrasados.length} que tocaban</button>}
        </section>
      )}
      <button type="button" className="boton-suave" onClick={() => abrir({ tipo: 'movimiento', clase: 'ingreso' })}>Agregar otro ingreso</button>
      {partes.length > 1 && <section className="tarjeta"><h2 style={{ marginBottom: 14 }}>Cada cuánto llegan</h2><BarraPartida partes={partes} /><div style={{ marginTop: 10 }}><Leyenda partes={partes} /></div></section>}
      {otros.length > 0 && (
        <section>
          <h2>Otros que se repiten</h2>
          <div className="lineas">{otros.map((r) => <Ir key={r.id} icono="ingreso" color={VERDE} titulo={r.descripcion} texto={`${r.frecuencia}, ${$(r.monto)}`} alTocar={() => abrir({ tipo: 'regla', regla: r })} />)}</div>
        </section>
      )}
      {ingresos.length > 0 && <section className="ticket"><h2>Recibidos</h2><ul className="lista">{ingresos.slice(0, 30).map((m) => <FilaMovimiento key={m.id} m={m} />)}</ul></section>}
    </Pantalla>
  )
}
