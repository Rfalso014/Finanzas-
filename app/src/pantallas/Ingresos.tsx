import { Cifra, Pantalla } from '../componentes/Cabecera'
import { FilaMovimiento } from '../componentes/FilaMovimiento'
import { BarraPartida, Leyenda } from '../componentes/Graficos'
import { Icono } from '../componentes/Icono'
import { Vacio } from '../componentes/Vacio'
import { eliminarMovimiento } from '../datos/movimientos'
import { confirmarEsperado } from '../datos/recurrentes'
import { agrupar } from '../dominio/estadisticas'
import { fechaCorta, finDeMes, mesDe, nombreMes } from '../dominio/fechas'
import { useApp } from '../estado/contexto'

const sumar = (ms: { monto: number }[]) => ms.reduce((s, m) => s + m.monto, 0)
const COLOR_FRECUENCIA: Record<string, string> = { Quincenal: '#a98bf0', Semanal: '#f7b24a', Ocasional: '#4fc49f', Mensual: '#6cabf2' }

export function Ingresos() {
  const { movimientos, esperados, reglas, hoy, mes, $, abrir, ejecutar, avisar } = useApp()
  const ingresos = movimientos.filter((m) => m.tipo === 'ingreso')
  const delMes = ingresos.filter((m) => mesDe(m.fecha) === mes)
  const partes = agrupar(delMes, (m) => m.frecuencia ?? 'Ocasional').map((p) => ({ ...p, color: COLOR_FRECUENCIA[p.nombre] ?? '#b3abc2' }))
  const pendientes = esperados.filter((e) => e.estado === 'pendiente')

  const porRecibir = sumar(pendientes.filter((e) => e.fecha <= finDeMes(mes)))

  return (
    <Pantalla titulo="Ingresos" volver="/" arriba={<Cifra rotulo={`Recibido en ${nombreMes(mes)}`} monto={sumar(delMes)} pie={porRecibir > 0 ? `${$(porRecibir)} por recibir este mes, aún sin sumar` : 'No hay ingresos pendientes este mes'} />}>
      <button type="button" className="boton-primario" onClick={() => abrir({ tipo: 'movimiento', clase: 'ingreso' })}>Agregar ingreso</button>
      {partes.length > 1 && <section className="tarjeta"><h2 style={{ marginBottom: 14 }}>Cada cuánto llegan</h2><BarraPartida partes={partes} /><div style={{ marginTop: 10 }}><Leyenda partes={partes} /></div></section>}
      {ingresos.length + pendientes.length + reglas.length === 0 && <Vacio icono="ingreso" titulo="No hay ingresos" texto="Toca + para registrar lo que recibiste o lo que esperas recibir." />}
      {pendientes.length > 0 && (
        <section className="pila">
          <h2>Por recibir</h2>
          {pendientes.map((e) => (
            <div key={e.id} className="fila fila-tarjeta" style={{ padding: '6px 12px 6px 0' }}>
              <button type="button" className="fila" style={{ flex: 1, minWidth: 0, paddingRight: 0 }} onClick={() => abrir({ tipo: 'esperado', id: e.id })}>
                <span className="crece"><b>{e.descripcion}</b><span className="tenue">{fechaCorta(e.fecha)}, {e.fecha < hoy ? 'atrasado' : e.frecuencia.toLowerCase()}</span><b>{$(e.monto)}</b></span>
              </button>
              <button type="button" className="boton-suave" onClick={async () => {
                const error = await ejecutar(() => confirmarEsperado(e.id), `Ingreso de ${$(e.monto)} recibido.`, eliminarMovimiento)
                if (error) avisar({ texto: error })
              }}>Ya lo recibí</button>
            </div>
          ))}
        </section>
      )}
      {reglas.length > 0 && (
        <section className="pila">
          <h2>Ingresos recurrentes</h2>
          <ul className="lista">
            {reglas.map((r) => (
              <li key={r.id}><button type="button" className="fila" onClick={() => abrir({ tipo: 'regla', regla: r })}><span className="crece"><b>{r.descripcion}</b><span className="tenue">{r.frecuencia}</span></span><strong>{$(r.monto)}</strong><Icono nombre="seguir" tamano={20} /></button></li>
            ))}
          </ul>
        </section>
      )}
      {ingresos.length > 0 && <section className="pila"><h2>Recibidos</h2><ul className="lista">{ingresos.map((m) => <FilaMovimiento key={m.id} m={m} />)}</ul></section>}
    </Pantalla>
  )
}
