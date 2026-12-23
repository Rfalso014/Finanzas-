import { useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router'
import { Cifra, Pantalla, TramoRutas } from '../componentes/Cabecera'
import { colorCategoria, disco } from '../componentes/colores'
import { Chips, Progreso } from '../componentes/Controles'
import { FilaMovimiento } from '../componentes/FilaMovimiento'
import { Anillo, Barras, BarraPartida, type ParteColor } from '../componentes/Graficos'
import { Icono, iconoCategoria } from '../componentes/Icono'
import { Vacio } from '../componentes/Vacio'
import { resumir } from '../dominio/contabilidad'
import { porcentaje } from '../dominio/dinero'
import { agrupar, gastosEntre } from '../dominio/estadisticas'
import { cuandoFue, diasEntre, diaSemana, fechaLarga, finDeMes, hoy as fechaDe, mesDe, nombreMes, sumarDias } from '../dominio/fechas'
import { abonado, alDia, cuandoVence, pagosDelMes, porPagar } from '../dominio/plan'
import { alcanzados, estadoPresupuestos } from '../dominio/presupuestos'
import { GENERAL, METODOS, type Movimiento } from '../dominio/tipos'
import { useApp } from '../estado/contexto'
import { AvisoInstalar } from '../pwa/AvisoInstalar'
import css from './Inicio.module.css'

const VISTAS: [string, string][] = [['/', 'Resumen'], ['/gastos', 'Gastos'], ['/lista', 'Lista']]
const sumar = (ms: { monto: number }[]) => ms.reduce((s, m) => s + m.monto, 0)

/** Aviso que se puede tocar: límites, facturas, copia de seguridad. */
function Aviso({ clase = '', inicio, titulo, texto, alTocar }: { clase?: string; inicio: ReactNode; titulo: string; texto: string; alTocar: () => void }) {
  return (
    <button type="button" className={`fila fila-tarjeta ${clase}`} onClick={alTocar}>
      {inicio}<span className="crece"><b>{titulo}</b><span style={{ fontSize: '0.875rem' }}>{texto}</span></span><Icono nombre="seguir" tamano={20} />
    </button>
  )
}

/** Cuentas del mes que se está mirando. */
function useMes() {
  const { movimientos, hoy, mes, mesVisto } = useApp()
  const actual = mesVisto === mes
  const desde = `${mesVisto}-01`
  const hasta = actual ? hoy : finDeMes(mesVisto)
  return {
    actual, desde, hasta,
    r: resumir(movimientos, desde, hasta),
    delMes: movimientos.filter((m) => mesDe(m.fecha) === mesVisto),
    gastos: gastosEntre(movimientos, desde, hasta),
  }
}

/* ---------- Resumen ---------- */

export function Inicio() {
  const { movimientos, esperados, presupuestos, facturas, pagos, deudas, ajustes, hoy, mes, mesVisto, disponible, libre, $, abrir } = useApp()
  const navegar = useNavigate()
  const { actual, r, delMes } = useMes()

  const lista = pagosDelMes(pagos, movimientos, mes)
  const falta = actual ? porPagar(lista) : 0
  const queda = actual ? libre : r.saldoFinal
  const proximo = lista.find((p) => !p.pagado)
  const resta = (lado: 'cobrar' | 'pagar') => sumar(deudas.filter((d) => d.lado === lado).map((d) => ({ monto: d.total - abonado(d, movimientos) })))
  const porRecibir = sumar(esperados.filter((e) => e.estado === 'pendiente' && e.fecha <= finDeMes(mes)))

  // Las cuatro partes suman todo el dinero que tuviste este mes, incluido lo que traías del anterior.
  const partes = [
    { nombre: 'Gastado', monto: r.gastos, color: 'var(--gastado)', ruta: '/gastos' },
    { nombre: 'Por pagar', monto: falta, color: 'var(--por-pagar)', ruta: '/pagos' },
    { nombre: 'Ahorrado', monto: Math.max(0, r.ahorro), color: 'var(--ahorrado)', ruta: '/ahorros' },
    { nombre: actual ? 'Puedes gastar' : 'Quedó', monto: Math.max(0, queda), color: 'var(--libre)', ruta: actual ? '/alcanza' : '/lista' },
  ].filter((p) => p.monto > 0)

  const alertas = ajustes.avisos ? estadoPresupuestos(presupuestos, movimientos, mes).filter((e) => alcanzados(e, ajustes.umbrales).length) : []
  // Un solo aviso de límites, el peor: los demás se ven en Límites. Si no, taparían el resumen.
  const peor = [...alertas].sort((x, y) => y.usado - x.usado)[0]
  const mas = alertas.length > 1 ? `. Y ${alertas.length - 1} más` : ''
  const pendientes = facturas.filter((f) => f.estado === 'pendiente')
  const sinCopia = movimientos.length >= 10 && (!ajustes.ultimaCopia || diasEntre(fechaDe(new Date(ajustes.ultimaCopia)), hoy) > 30)

  const pie = !actual ? 'Mes cerrado'
    : movimientos.length === 0 ? 'Registra tu dinero para empezar'
    : queda > 0 ? `${$(alDia(queda, hoy))} al día hasta fin de mes`
    : disponible > 0 ? `Tienes ${$(disponible)}, pero te faltan pagos fijos` : queda < 0 ? 'Has gastado más de lo que registraste' : 'Ya usaste todo lo disponible'

  return (
    <Pantalla titulo="Mi dinero" conMes conAjustes arriba={<><TramoRutas rutas={VISTAS} /><Cifra rotulo={actual ? 'Puedes gastar' : 'Quedó sin gastar'} monto={queda} pie={pie} /></>}>
      {movimientos.length === 0 && (
        <>
          <Vacio icono="ingreso" titulo="Empieza con lo que tienes" texto="Escribe cuánto dinero tienes hoy. Después registra tus gastos e ingresos con el botón +." />
          <button type="button" className="boton-primario" onClick={() => abrir({ tipo: 'saldo' })}>Escribir mi saldo</button>
        </>
      )}
      <AvisoInstalar />
      {actual && (alertas.length > 0 || pendientes.length > 0 || sinCopia) && (
        <section className="pila" aria-label="Avisos">
          {peor && [peor].map((a) => (
            <Aviso key={a.categoria} clase={a.usado >= 100 ? 'aviso-malo' : 'aviso-ambar'} alTocar={() => navegar('/limites')}
              inicio={<span style={{ minWidth: 58, fontSize: '1.5rem', fontWeight: 800 }}>{Math.floor(a.usado)}%</span>}
              titulo={`${a.categoria === GENERAL ? 'Tu límite del mes' : a.categoria}: ${a.restante < 0 ? 'te pasaste' : a.restante === 0 ? 'llegaste al límite' : 'cerca del límite'}`}
              texto={a.restante < 0 ? `${$(-a.restante)} por encima${mas}` : `Te quedan ${$(a.restante)}${mas}`} />
          ))}
          {pendientes.map((f) => <Aviso key={f.id} inicio={<span className="insignia"><Icono nombre="factura" /></span>} titulo="Factura sin registrar" texto={`${f.comercio}, ${$(f.totalCentavos)}`} alTocar={() => abrir({ tipo: 'factura', id: f.id })} />)}
          {sinCopia && <Aviso inicio={<span className="insignia"><Icono nombre="candado" /></span>} titulo="Guarda una copia de seguridad" texto="Tus datos solo están en este teléfono" alTocar={() => abrir({ tipo: 'guardarCopia' })} />}
        </section>
      )}
      {partes.length > 0 && (
        <section className="tarjeta">
          <h2 style={{ marginBottom: 14 }}>{queda >= 0 ? `A dónde ${actual ? 'van' : 'fueron'} tus ${$(sumar(partes))}` : 'En qué se va tu dinero'}</h2>
          <BarraPartida partes={partes} alto={40} />
          <div className={css.reparto}>
            {partes.map((p) => (
              <button key={p.nombre} type="button" className={css.parte} onClick={() => navegar(p.ruta)}>
                <i style={{ background: p.color }} /><span><span>{p.nombre}</span><b>{$(p.monto)}</b></span>
              </button>
            ))}
          </div>
        </section>
      )}
      <div className={css.bento}>
        <button type="button" className={css.pagos} onClick={() => navegar('/pagos')}>
          <span><Icono nombre="pagos" tamano={20} />Pagos fijos</span>
          {proximo ? <><b>{proximo.pago.nombre}</b><b>{$(proximo.pago.monto)}</b><span>{cuandoVence(proximo.fecha, hoy)}</span></>
            : <><b>{lista.length ? 'Todo pagado' : 'Anota lo que pagas cada mes'}</b><span>{lista.length ? 'este mes' : 'Alquiler, Internet, luz…'}</span></>}
        </button>
        <button type="button" className={css.deudas} onClick={() => navegar('/deudas')}>
          <span><Icono nombre="deudas" tamano={20} />Deudas</span>
          {deudas.length ? <>Te deben {$(resta('cobrar'))}<br />Debes {$(resta('pagar'))}</> : 'Lo que debes y lo que te deben'}
        </button>
        <button type="button" className={css.alcanza} onClick={() => navegar('/alcanza')}><span><Icono nombre="alcanza" tamano={20} />¿Me alcanza?</span>Pruébalo antes de comprar</button>
        <button type="button" className={css.ingresos} onClick={() => navegar('/ingresos')}>
          <span><Icono nombre="ingreso" tamano={20} />Ingresos</span>
          Recibido {$(sumar(movimientos.filter((m) => m.tipo === 'ingreso' && mesDe(m.fecha) === mes)))}{porRecibir > 0 && `. Por recibir ${$(porRecibir)}, aún sin sumar`}
        </button>
      </div>
      {delMes.length > 0 && (
        <section>
          <div className="entre" style={{ padding: '0 6px' }}><h2>{actual ? 'Últimos movimientos' : `Movimientos de ${nombreMes(mesVisto)}`}</h2><button type="button" className="boton-texto" onClick={() => navegar('/lista')}>Ver todos</button></div>
          <ul className="lista">{delMes.slice(0, 4).map((m) => <FilaMovimiento key={m.id} m={m} />)}</ul>
        </section>
      )}
    </Pantalla>
  )
}

/* ---------- Gastos ---------- */

export function Gastos() {
  const { movimientos, hoy, mesVisto, $ } = useApp()
  const { actual, r, gastos } = useMes()
  const [elegida, setElegida] = useState('')
  const [dia, setDia] = useState(hoy)

  const total = sumar(gastos)
  const partes: ParteColor[] = agrupar(gastos, (m) => m.categoria).map((p) => ({ ...p, color: colorCategoria(p.nombre) }))
  const sel = partes.find((p) => p.nombre === elegida) ?? partes[0]
  const metodos = [...METODOS, 'Sin indicar'].map((nombre) => ({ nombre, monto: sumar(gastos.filter((m) => (m.metodo ?? 'Sin indicar') === nombre)) })).filter((p) => p.monto > 0)
  const semana = Array.from({ length: 7 }, (_, i) => sumarDias(hoy, i - 6)).map((f) => ({ clave: f, texto: f === hoy ? 'hoy' : diaSemana(f), completo: fechaLarga(f), monto: sumar(gastosEntre(movimientos, f, f)) }))
  const elegido = semana.find((d) => d.clave === dia) ?? semana[6]!

  return (
    <Pantalla titulo="Mi dinero" conMes conAjustes arriba={<><TramoRutas rutas={VISTAS} /><Cifra rotulo={`Gastado en ${nombreMes(mesVisto)}`} monto={total} pie={partes.length ? 'Toca una categoría para verla' : 'Sin gastos registrados'} /></>}>
      {!sel ? <Vacio icono="gasto" titulo="No hay gastos" texto={actual ? 'Toca + para registrar el primero.' : 'No registraste gastos en este mes.'} /> : (
        <>
          <section className="tarjeta">
            <Anillo partes={partes} elegida={sel.nombre} alElegir={setElegida}>
              <span className="insignia" style={{ ...disco(sel.color), borderRadius: '50%' }}><Icono nombre={iconoCategoria(sel.nombre)} /></span>
              <b style={{ marginTop: 4, fontSize: $(sel.monto).length > 10 ? '1.25rem' : '1.625rem', lineHeight: 1.2, fontWeight: 800, letterSpacing: '-0.03em' }}>{$(sel.monto)}</b>
              <span style={{ fontSize: '0.875rem', lineHeight: 1.25 }}>{sel.nombre}, {porcentaje(sel.monto, total)}%</span>
            </Anillo>
            <div style={{ margin: '12px -8px 0' }}>
              {partes.map((p) => (
                <button key={p.nombre} type="button" className={css.categoria} aria-pressed={p === sel} onClick={() => setElegida(p.nombre)}>
                  <span className="insignia" style={{ ...disco(p.color), width: 36, height: 36, borderRadius: 12 }}><Icono nombre={iconoCategoria(p.nombre)} tamano={19} /></span>
                  <span className="crece" style={{ fontWeight: 600 }}>{p.nombre}</span>
                  <span className="tenue" style={{ fontSize: '0.875rem' }}>{porcentaje(p.monto, total)}%</span>
                  <b style={{ minWidth: 78, textAlign: 'right' }}>{$(p.monto)}</b>
                </button>
              ))}
            </div>
          </section>
          <section className="tarjeta">
            <h2>Cómo pagaste</h2>
            {metodos.map((p) => (
              <div key={p.nombre} style={{ paddingTop: 14 }}>
                <div className="entre" style={{ marginBottom: 7, fontSize: '0.9375rem' }}><span>{p.nombre} <span className="tenue">{porcentaje(p.monto, total)}%</span></span><b>{$(p.monto)}</b></div>
                <Progreso valor={(p.monto / total) * 100} color="var(--acento)" alto={12} />
              </div>
            ))}
          </section>
        </>
      )}
      {actual && movimientos.length > 0 && (
        <section className="tarjeta">
          <div className="entre"><h2>Últimos 7 días</h2><b>{$(sumar(semana))}</b></div>
          <p className="tenue" aria-live="polite">{elegido.completo}: {$(elegido.monto)}</p>
          <Barras barras={semana} activa={elegido.clave} alElegir={setDia} alto={76} />
        </section>
      )}
      <section className="tarjeta">
        <h2 style={{ marginBottom: 8 }}>Balance del mes</h2>
        <div className="dato"><span>Saldo al empezar</span><span>{$(r.saldoInicial)}</span></div>
        <div className="dato"><span>Ingresos recibidos</span><span>+{$(r.ingresos)}</span></div>
        <div className="dato"><span>Gastos</span><span>−{$(r.gastos)}</span></div>
        <div className="dato"><span>{r.ahorro < 0 ? 'Retirado de metas' : 'Apartado a metas'}</span><span>{r.ahorro < 0 ? '+' : '−'}{$(Math.abs(r.ahorro))}</span></div>
        {r.deudas !== 0 && <div className="dato"><span>Préstamos y abonos</span><span>{r.deudas < 0 ? '−' : '+'}{$(Math.abs(r.deudas))}</span></div>}
        <div className="dato total"><span>{actual ? 'Dinero disponible' : 'Saldo al terminar'}</span><span>{$(r.saldoFinal)}</span></div>
      </section>
    </Pantalla>
  )
}

/* ---------- Lista ---------- */

const TODO = 'Todo'

export function Lista() {
  const { hoy, mesVisto, $ } = useApp()
  const { gastos, delMes } = useMes()
  const [filtro, setFiltro] = useState(TODO)
  // Solo se ofrecen los filtros que tienen algo este mes.
  const categorias = agrupar(gastos, (m) => m.categoria).map((p) => p.nombre)
  const filtros = [TODO, ...(delMes.some((m) => m.tipo === 'ingreso') ? ['Ingresos'] : []), ...categorias]
  const activo = filtros.includes(filtro) ? filtro : TODO
  const vistos = delMes.filter((m) => activo === TODO || (activo === 'Ingresos' ? m.tipo === 'ingreso' : m.tipo === 'gasto' && (m.categoria ?? 'Otros') === activo))
  const dias = new Map<string, Movimiento[]>()
  for (const m of vistos) dias.set(m.fecha, [...(dias.get(m.fecha) ?? []), m])
  const esIngreso = activo === 'Ingresos'
  const rotulo = `${esIngreso ? 'Recibido' : 'Gastado'} en ${activo === TODO || esIngreso ? nombreMes(mesVisto) : activo.toLowerCase()}`

  return (
    <Pantalla titulo="Mi dinero" conMes conAjustes arriba={<><TramoRutas rutas={VISTAS} /><Cifra rotulo={rotulo} monto={sumar(vistos.filter((m) => m.tipo === (esIngreso ? 'ingreso' : 'gasto')))} pie={`${vistos.length} ${vistos.length === 1 ? 'movimiento' : 'movimientos'}`} /></>}>
      {delMes.length === 0 ? <Vacio icono="detalles" titulo="No hay movimientos" texto="Toca + para registrar un gasto, un ingreso o un ahorro." /> : (
        <>
          {filtros.length > 2 && <Chips nombre="Filtro" deslizable opciones={filtros} activos={[activo]} alElegir={setFiltro} />}
          {[...dias].map(([f, ms]) => {
            const gastado = sumar(ms.filter((m) => m.tipo === 'gasto'))
            return (
              <section key={f}>
                <div className="entre" style={{ padding: '0 6px 7px', fontSize: '0.9375rem' }}><h2 style={{ fontSize: 'inherit' }}>{cuandoFue(f, hoy)}</h2>{gastado > 0 && <span className="tenue">{$(gastado)} gastado</span>}</div>
                <ul className="lista">{ms.map((m) => <FilaMovimiento key={m.id} m={m} agrupada />)}</ul>
              </section>
            )
          })}
        </>
      )}
    </Pantalla>
  )
}
