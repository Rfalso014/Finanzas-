import { useState } from 'react'
import { NavLink } from 'react-router'
import { Chips, colorLimite, Progreso } from '../componentes/Controles'
import { FilaMovimiento } from '../componentes/FilaMovimiento'
import { BarraPartida, Leyenda } from '../componentes/Graficos'
import { Icono } from '../componentes/Icono'
import { Vacio } from '../componentes/Vacio'
import { eliminarMovimiento } from '../datos/movimientos'
import { confirmarEsperado } from '../datos/recurrentes'
import { agrupar } from '../dominio/estadisticas'
import { fechaCorta, fechaLarga, mesDe, nombreMes, sumarDias } from '../dominio/fechas'
import { estadoPresupuestos, gastadoEn } from '../dominio/presupuestos'
import { CATEGORIAS_GASTO, GENERAL, type Movimiento } from '../dominio/tipos'
import { useApp } from '../estado/contexto'

const clase = ({ isActive }: { isActive: boolean }) => (isActive ? 'activo' : '')
const sumar = (ms: { monto: number }[]) => ms.reduce((s, m) => s + m.monto, 0)

export function Movimientos({ tipo }: { tipo: 'gastos' | 'ingresos' }) {
  return (
    <main className="pantalla">
      <header className="encabezado"><h1>Movimientos</h1></header>
      {/* 'replace': cambiar de pestaña no llena el historial del botón atrás */}
      <div className="segmentos">
        <NavLink to="/movimientos/gastos" replace className={clase}>Gastos</NavLink>
        <NavLink to="/movimientos/ingresos" replace className={clase}>Ingresos</NavLink>
      </div>
      {tipo === 'gastos' ? <Gastos /> : <Ingresos />}
    </main>
  )
}

const PERIODOS = ['Hoy', '7 días', 'Mes', 'Todo'] as const
const TODAS = 'Todas'

function Gastos() {
  const { movimientos, presupuestos, hoy, mes, $ } = useApp()
  const [categoria, setCategoria] = useState<string>(TODAS)
  const [periodo, setPeriodo] = useState<(typeof PERIODOS)[number]>('Mes')
  const gastos = movimientos.filter((m) => m.tipo === 'gasto')
  const limite = estadoPresupuestos(presupuestos.filter((p) => p.categoria === GENERAL), movimientos, mes)[0]

  const desde = { Hoy: hoy, '7 días': sumarDias(hoy, -6), Mes: `${mes}-01`, Todo: '' }[periodo]
  const filtrados = gastos.filter((m) => m.fecha >= desde && (categoria === TODAS || m.categoria === categoria))
  const dias = new Map<string, Movimiento[]>()
  for (const m of filtrados) dias.set(m.fecha, [...(dias.get(m.fecha) ?? []), m])
  const nombreDia = (f: string) => (f === hoy ? 'Hoy' : f === sumarDias(hoy, -1) ? 'Ayer' : fechaLarga(f))

  return (
    <>
      <section className="tarjeta">
        <span className="tenue">Gastado en {nombreMes(mes)}</span>
        <p className="cifra">{$(gastadoEn(movimientos, mes, GENERAL))}</p>
        {limite && (
          <>
            <Progreso valor={limite.usado} color={colorLimite(limite.usado)} />
            <p className="tenue" style={{ marginTop: 8 }}>{limite.restante < 0 ? `${$(-limite.restante)} por encima del límite de ${$(limite.limite)}` : `Te quedan ${$(limite.restante)} de tu límite de ${$(limite.limite)}`}</p>
          </>
        )}
      </section>
      {gastos.length === 0 ? <Vacio icono="gasto" titulo="No hay gastos" texto="Toca + para registrar el primero." /> : (
        <>
          <Chips nombre="Categoría" deslizable opciones={[TODAS, ...CATEGORIAS_GASTO]} activos={[categoria]} alElegir={setCategoria} />
          <Chips nombre="Período" opciones={PERIODOS} activos={[periodo]} alElegir={setPeriodo} />
          <section className="pila">
            <div className="entre"><h2>{categoria === TODAS ? 'Todos los gastos' : categoria}</h2><b>{$(sumar(filtrados))}</b></div>
            {filtrados.length === 0 && <p className="tenue">No hay gastos con este filtro. Prueba otra categoría o un período más largo.</p>}
            {[...dias].map(([f, ms]) => (
              <div key={f}>
                <div className="entre tenue" style={{ padding: '4px 4px 6px' }}><span>{nombreDia(f)}</span><span>{$(sumar(ms))}</span></div>
                <ul className="lista">{ms.map((m) => <FilaMovimiento key={m.id} m={m} agrupada />)}</ul>
              </div>
            ))}
          </section>
        </>
      )}
    </>
  )
}

const COLOR_FRECUENCIA: Record<string, string> = { Quincenal: 'var(--grafico-1)', Semanal: 'var(--grafico-2)', Ocasional: 'var(--grafico-3)', Mensual: 'var(--grafico-4)' }

function Ingresos() {
  const { movimientos, esperados, reglas, hoy, mes, $, abrir, ejecutar, avisar } = useApp()
  const ingresos = movimientos.filter((m) => m.tipo === 'ingreso')
  const delMes = ingresos.filter((m) => mesDe(m.fecha) === mes)
  const partes = agrupar(delMes, (m) => m.frecuencia ?? 'Ocasional').map((p) => ({ ...p, color: COLOR_FRECUENCIA[p.nombre] ?? 'var(--grafico-gris)' }))
  const pendientes = esperados.filter((e) => e.estado === 'pendiente')

  return (
    <>
      <section className="tarjeta">
        <span className="tenue">Recibido en {nombreMes(mes)}</span>
        <p className="cifra">{$(sumar(delMes))}</p>
        {partes.length > 0 && <><div style={{ margin: '14px 0 12px' }}><BarraPartida partes={partes} /></div><Leyenda partes={partes} /></>}
      </section>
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
    </>
  )
}
