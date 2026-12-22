import { useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router'
import { FilaMovimiento } from '../componentes/FilaMovimiento'
import { Barras, BarraPartida, type ParteColor } from '../componentes/Graficos'
import { Icono } from '../componentes/Icono'
import { Vacio } from '../componentes/Vacio'
import { guardarAjuste } from '../datos/ajustes'
import { resumir, saldo } from '../dominio/contabilidad'
import { gastosEntre } from '../dominio/estadisticas'
import { diasEntre, diaSemana, fechaLarga, finDeMes, hoy as fechaDe, nombreMes, sumarDias } from '../dominio/fechas'
import { alcanzados, estadoPresupuestos } from '../dominio/presupuestos'
import { GENERAL } from '../dominio/tipos'
import { useApp } from '../estado/contexto'
import { AvisoInstalar } from '../pwa/AvisoInstalar'
import css from './Inicio.module.css'

/** Aviso que se puede tocar: límites, facturas, copia de seguridad. */
function Aviso({ clase = '', inicio, titulo, texto, alTocar }: { clase?: string; inicio: ReactNode; titulo: string; texto: string; alTocar: () => void }) {
  return (
    <button type="button" className={`fila fila-tarjeta ${clase}`} onClick={alTocar}>
      {inicio}<span className="crece"><b>{titulo}</b><span style={{ fontSize: '0.875rem' }}>{texto}</span></span><Icono nombre="seguir" tamano={20} />
    </button>
  )
}

export function Inicio() {
  const app = useApp()
  const { movimientos, metas, esperados, presupuestos, facturas, ajustes, hoy, mes, disponible, $, abrir } = app
  const navegar = useNavigate()
  const [dia, setDia] = useState(hoy)

  const r = resumir(movimientos, `${mes}-01`, hoy)
  const fin = finDeMes(mes)
  const diasRestantes = diasEntre(hoy, fin) + 1
  const porRecibir = esperados.filter((e) => e.estado === 'pendiente' && e.fecha <= fin).reduce((s, e) => s + e.monto, 0)
  const partes: ParteColor[] = [
    { nombre: 'Gastado', monto: r.gastos, color: 'var(--grafico-4)' },
    { nombre: 'Ahorrado', monto: r.ahorro, color: 'var(--grafico-2)' },
    { nombre: 'Disponible', monto: disponible, color: 'var(--grafico-1)' },
  ]
  const alertas = ajustes.avisos ? estadoPresupuestos(presupuestos, movimientos, mes).filter((e) => alcanzados(e, ajustes.umbrales).length) : []
  const pendientes = facturas.filter((f) => f.estado === 'pendiente')
  const sinCopia = movimientos.length >= 10 && (!ajustes.ultimaCopia || diasEntre(fechaDe(new Date(ajustes.ultimaCopia)), hoy) > 30)

  const semana = Array.from({ length: 7 }, (_, i) => sumarDias(hoy, i - 6)).map((f) => ({
    clave: f, texto: f === hoy ? 'hoy' : diaSemana(f), completo: fechaLarga(f), monto: gastosEntre(movimientos, f, f).reduce((s, m) => s + m.monto, 0),
  }))
  const elegido = semana.find((d) => d.clave === dia) ?? semana[6]!

  return (
    <main className="pantalla">
      <section className={css.portada}>
        <header className="encabezado">
          <h1>{nombreMes(mes)} {mes.slice(0, 4)}</h1>
          <button type="button" className="boton-icono" aria-pressed={ajustes.ocultarMontos} aria-label="Ocultar montos" onClick={() => guardarAjuste('ocultarMontos', !ajustes.ocultarMontos)}>
            <Icono nombre={ajustes.ocultarMontos ? 'ocultar' : 'ver'} />
          </button>
          <button type="button" className="boton-icono" aria-label="Abrir configuración" onClick={() => navegar('/ajustes')}><Icono nombre="ajustes" /></button>
        </header>
        <p className={css.etiqueta}>Disponible hoy</p>
        <p className={css.monto}>{$(disponible)}</p>
        <p className={css.porDia}>
          {disponible > 0 ? `Alcanza para ${$(Math.floor(disponible / diasRestantes / 100) * 100)} por día hasta fin de mes` : disponible < 0 ? 'Has gastado más de lo que registraste' : 'Registra tu dinero para empezar'}
        </p>
      </section>

      <section className={`tarjeta ${css.resumen}`} aria-label="Resumen del mes">
        <BarraPartida partes={partes} />
        {/* Con montos largos, la tercera cifra baja de línea en lugar de partirse. */}
        <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: '8px 12px', marginTop: 12 }}>
          {partes.map((p) => (
            <div key={p.nombre}>
              <span className="tenue" style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: '0.8125rem' }}><span className="punto" style={{ background: p.color }} />{p.nombre}</span>
              <b style={{ fontWeight: 620, whiteSpace: 'nowrap' }}>{$(p.monto)}</b>
            </div>
          ))}
        </div>
        <button type="button" className={css.pendiente} onClick={() => navegar('/movimientos/ingresos')}>
          <span className="crece">{porRecibir > 0 ? `${$(porRecibir)} por recibir este mes, aún sin sumar` : 'No hay ingresos pendientes este mes'}</span><Icono nombre="seguir" tamano={20} />
        </button>
      </section>

      <AvisoInstalar />

      {movimientos.length === 0 && (
        <>
          <Vacio icono="movimientos" titulo="Empieza con lo que tienes" texto="Escribe cuánto dinero tienes hoy. Después registra tus gastos e ingresos con el botón +." />
          <button type="button" className="boton-primario" onClick={() => abrir({ tipo: 'saldo' })}>Escribir mi saldo</button>
        </>
      )}

      {(alertas.length > 0 || pendientes.length > 0 || sinCopia) && (
        <section className="pila" aria-label="Avisos">
          {alertas.map((a) => (
            <Aviso key={a.categoria} clase={a.usado >= 100 ? 'aviso-malo' : 'aviso-ambar'} alTocar={() => abrir({ tipo: 'limite', categoria: a.categoria })}
              inicio={<span style={{ minWidth: 58, fontSize: '1.5rem', fontWeight: 660 }}>{Math.floor(a.usado)}%</span>}
              titulo={`${a.categoria === GENERAL ? 'Tu límite del mes' : a.categoria}: ${a.restante < 0 ? 'te pasaste' : a.restante === 0 ? 'llegaste al límite' : 'cerca del límite'}`}
              texto={a.restante < 0 ? `${$(-a.restante)} por encima de ${$(a.limite)}` : `Te quedan ${$(a.restante)} de ${$(a.limite)}`} />
          ))}
          {pendientes.map((f) => (
            <Aviso key={f.id} inicio={<span className="insignia"><Icono nombre="factura" /></span>} titulo="Factura sin registrar" texto={`${f.comercio}, ${$(f.totalCentavos)}`} alTocar={() => abrir({ tipo: 'factura', id: f.id })} />
          ))}
          {sinCopia && <Aviso inicio={<span className="insignia"><Icono nombre="candado" /></span>} titulo="Guarda una copia de seguridad" texto="Tus datos solo están en este teléfono" alTocar={() => abrir({ tipo: 'guardarCopia' })} />}
        </section>
      )}

      {metas.length > 0 && (
        <section className="pila">
          <div className="entre"><h2>Metas de ahorro</h2><button type="button" className="boton-texto" onClick={() => navegar('/ahorros')}>Ver todas</button></div>
          <div className={css.metas}>
            {metas.map((m) => {
              const parte = saldo(movimientos, m.id) / m.objetivo
              return (
                <button key={m.id} type="button" className={css.meta} onClick={() => abrir({ tipo: 'ahorro', meta: m, sentido: 'aportar' })}>
                  <span className={css.anillo}>
                    <svg width="76" height="76" viewBox="0 0 76 76" fill="none" strokeWidth="7" aria-hidden="true">
                      <circle cx="38" cy="38" r="33" stroke="var(--linea)" />
                      {parte > 0 && <circle cx="38" cy="38" r="33" stroke="var(--grafico-2)" strokeLinecap="round" strokeDasharray={`${Math.min(1, parte) * 2 * Math.PI * 33} 999`} transform="rotate(-90 38 38)" />}
                    </svg>
                    {m.imagen ? <img src={m.imagen} alt="" style={{ width: 52, height: 52, objectFit: 'cover', borderRadius: '50%' }} /> : <Icono nombre="ahorros" />}
                  </span>
                  <span><b>{Math.floor(parte * 100)}%</b>{m.nombre}</span>
                </button>
              )
            })}
          </div>
        </section>
      )}

      {movimientos.length > 0 && (
        <>
          <section className="tarjeta">
            <div className="entre"><h2>Gastos de 7 días</h2><b>{$(semana.reduce((s, d) => s + d.monto, 0))}</b></div>
            <p className="tenue" aria-live="polite">{elegido.completo}: {$(elegido.monto)}</p>
            <Barras barras={semana} activa={elegido.clave} alElegir={setDia} alto={62} />
          </section>
          <section className="pila">
            <div className="entre"><h2>Últimos movimientos</h2><button type="button" className="boton-texto" onClick={() => navegar('/movimientos')}>Ver todos</button></div>
            <ul className="lista">{movimientos.slice(0, 4).map((m) => <FilaMovimiento key={m.id} m={m} />)}</ul>
          </section>
        </>
      )}
    </main>
  )
}
