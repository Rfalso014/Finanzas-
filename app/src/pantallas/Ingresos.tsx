import { Pantalla } from '../componentes/Cabecera'
import { AMBAR, AZUL, GRIS, MORADO, VERDE } from '../componentes/colores'
import { Hecho, Insignia, Ir } from '../componentes/Controles'
import { FilaMovimiento } from '../componentes/FilaMovimiento'
import { BarraPartida, Leyenda } from '../componentes/Graficos'
import { Vacio } from '../componentes/Vacio'
import { eliminarMovimiento } from '../datos/movimientos'
import { confirmarEsperado } from '../datos/recurrentes'
import { agrupar } from '../dominio/estadisticas'
import { fechaCorta, finDeMes, mesDe, nombreMes } from '../dominio/fechas'
import { useApp } from '../estado/contexto'

const sumar = (ms: { monto: number }[]) => ms.reduce((s, m) => s + m.monto, 0)
const COLOR_FRECUENCIA: Record<string, string> = { Quincenal: MORADO, Semanal: AMBAR, Ocasional: VERDE, Mensual: AZUL }

export function Ingresos() {
  const { movimientos, esperados, reglas, hoy, mes, $, abrir, ejecutar, avisar } = useApp()
  const ingresos = movimientos.filter((m) => m.tipo === 'ingreso')
  const delMes = ingresos.filter((m) => mesDe(m.fecha) === mes)
  const partes = agrupar(delMes, (m) => m.frecuencia ?? 'Ocasional').map((p) => ({ ...p, color: COLOR_FRECUENCIA[p.nombre] ?? GRIS }))
  const pendientes = esperados.filter((e) => e.estado === 'pendiente')
  const porRecibir = sumar(pendientes.filter((e) => e.fecha <= finDeMes(mes)))
  const vacio = ingresos.length + pendientes.length + reglas.length === 0

  const recibir = async (id: string, monto: number) => {
    const error = await ejecutar(() => confirmarEsperado(id), `Ingreso de ${$(monto)} recibido.`, eliminarMovimiento)
    if (error) avisar({ texto: error })
  }

  return (
    <Pantalla titulo="Ingresos" volver="/mas">
      {vacio ? <Vacio icono="ingreso" titulo="No hay ingresos" texto="Registra lo que recibiste o lo que esperas recibir." /> : (
        <div>
          <p className="titular">Recibiste <span data-cifra>{$(sumar(delMes))}</span></p>
          <p className="tenue">En {nombreMes(mes)}.{porRecibir > 0 && ` Faltan ${$(porRecibir)} por llegar.`}</p>
        </div>
      )}
      {pendientes.length > 0 && (
        <section>
          <h2>Por recibir</h2>
          <p className="tenue">Toca el círculo cuando llegue.</p>
          <ul className="lista">
            {pendientes.map((e) => (
              <li key={e.id} style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <button type="button" className="fila" style={{ flex: 1, minWidth: 0 }} onClick={() => abrir({ tipo: 'esperado', id: e.id })}>
                  <Insignia icono="reloj" color={AZUL} />
                  <span className="crece"><b>{e.descripcion}</b><span className={`tenue ${e.fecha < hoy ? 'ojo' : ''}`}>{fechaCorta(e.fecha)}{e.fecha < hoy && ', atrasado'}, {$(e.monto)}</span></span>
                </button>
                <Hecho nombre={`Ya recibí ${e.descripcion}, ${fechaCorta(e.fecha)}`} activo={false} alTocar={() => void recibir(e.id, e.monto)} />
              </li>
            ))}
          </ul>
        </section>
      )}
      <button type="button" className={vacio ? 'boton-primario' : 'boton-suave'} onClick={() => abrir({ tipo: 'movimiento', clase: 'ingreso' })}>Agregar ingreso</button>
      {partes.length > 1 && <section><h2 style={{ marginBottom: 14 }}>Cada cuánto llegan</h2><BarraPartida partes={partes} /><div style={{ marginTop: 10 }}><Leyenda partes={partes} /></div></section>}
      {reglas.length > 0 && (
        <section>
          <h2>Se repiten</h2>
          <div className="lineas">{reglas.map((r) => <Ir key={r.id} icono="ingreso" color={VERDE} titulo={r.descripcion} texto={`${r.frecuencia}, ${$(r.monto)}`} alTocar={() => abrir({ tipo: 'regla', regla: r })} />)}</div>
        </section>
      )}
      {ingresos.length > 0 && <section><h2>Recibidos</h2><ul className="lista">{ingresos.slice(0, 30).map((m) => <FilaMovimiento key={m.id} m={m} />)}</ul></section>}
    </Pantalla>
  )
}
