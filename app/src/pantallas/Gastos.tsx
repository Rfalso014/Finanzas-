import { useState } from 'react'
import { ElegirMes, Pantalla, TramoRutas } from '../componentes/Cabecera'
import { colorCategoria, disco, VERDE } from '../componentes/colores'
import { Chips, Desplegable, Insignia, Progreso } from '../componentes/Controles'
import { FilaMovimiento } from '../componentes/FilaMovimiento'
import { Anillo, type ParteColor } from '../componentes/Graficos'
import { Icono, iconoCategoria } from '../componentes/Icono'
import { Vacio } from '../componentes/Vacio'
import { resumir } from '../dominio/contabilidad'
import { porcentaje } from '../dominio/dinero'
import { agrupar, gastosEntre } from '../dominio/estadisticas'
import { cuandoFue, finDeMes, mesDe, nombreMes } from '../dominio/fechas'
import { pagosDelMes, porPagar } from '../dominio/plan'
import { estadoPresupuestos, fraseDeLimites, nivelDe, textoNivel } from '../dominio/presupuestos'
import { GENERAL, METODOS, nombreCategoria, type Movimiento } from '../dominio/tipos'
import { useApp } from '../estado/contexto'

const VISTAS: [string, string][] = [['/gastos', 'Categorías'], ['/lista', 'Lista']]
const sumar = (ms: { monto: number }[]) => ms.reduce((s, m) => s + m.monto, 0)
const BALANCE = 'balance'

export function Gastos() {
  const { movimientos, presupuestos, pagos, ajustes, hoy, mes, mesVisto, libre, $, abrir } = useApp()
  const [elegida, setElegida] = useState('')
  const [abierta, setAbierta] = useState('')
  const alternar = (c: string) => setAbierta(abierta === c ? '' : c)

  const actual = mesVisto === mes
  const desde = `${mesVisto}-01`
  const hasta = actual ? hoy : finDeMes(mesVisto)
  const r = resumir(movimientos, desde, hasta)
  const gastos = gastosEntre(movimientos, desde, hasta)
  const total = sumar(gastos)
  const partes: ParteColor[] = agrupar(gastos, (m) => m.categoria).map((p) => ({ ...p, color: colorCategoria(p.nombre) }))
  const sel = partes.find((p) => p.nombre === elegida) ?? partes[0]

  const estados = estadoPresupuestos(presupuestos, movimientos, mesVisto)
  const frase = fraseDeLimites(estados, ajustes.umbrales, !actual)
  const limites = new Map(estados.filter((e) => e.categoria !== GENERAL).map((e) => [e.categoria, e]))
  // Primero las que están más cerca de su límite; después, las que no tienen, por monto.
  const categorias = [...new Set([...limites.keys(), ...partes.map((p) => p.nombre)])]
  const falta = actual ? porPagar(pagosDelMes(pagos, movimientos, mes)) : 0

  return (
    <Pantalla titulo="Mis gastos" portada={<><ElegirMes /><TramoRutas rutas={VISTAS} /></>}>
      {!sel ? <Vacio icono="gasto" titulo="No hay gastos" texto={`Todavía no hay gastos en ${nombreMes(mesVisto)}. Toca + para registrar uno.`} /> : (
        <div className="visor">
          <Anillo partes={partes} elegida={sel.nombre} alElegir={setElegida}>
            <Insignia icono={iconoCategoria(sel.nombre)} color={sel.color} />
            <b style={{ marginTop: 8, fontSize: '1.25rem', lineHeight: 1.2 }}>{nombreCategoria(sel.nombre)}</b>
            <span className="tenue" style={{ fontSize: '0.875rem' }}>{porcentaje(sel.monto, total)}% de tus gastos</span>
          </Anillo>
          <p className="titular" style={{ marginTop: 14, textAlign: 'center' }}>{frase?.texto ?? `Lo que más pesa es ${nombreCategoria(partes[0]!.nombre)}`}</p>
        </div>
      )}
      <div>
        {categorias.map((c) => {
          const e = limites.get(c)
          const suyos = gastos.filter((m) => (m.categoria ?? 'Otros') === c)
          const nivel = e ? nivelDe(e, ajustes.umbrales) : 'bien'
          return (
            <Desplegable key={c} inicio={<Insignia icono={iconoCategoria(c)} color={colorCategoria(c)} />} titulo={nombreCategoria(c)} texto={e ? textoNivel(e, ajustes.umbrales) : 'Sin límite'} clase={nivel === 'bien' ? '' : nivel} abierto={abierta === c} alTocar={() => { alternar(c); setElegida(c) }}>
              {e && <Progreso valor={e.usado} color={colorCategoria(c)} />}
              <div className="cuadros">
                <div>Gastado<b>{$(sumar(suyos))}</b></div>
                {e && <div>{e.restante < 0 ? 'De más' : actual ? 'Te quedan' : 'Sobraron'}<b className={e.restante < 0 ? 'mal' : ''}>{$(Math.abs(e.restante))}</b></div>}
              </div>
              {suyos.slice(0, 8).map((m) => (
                <button key={m.id} type="button" className="fila" style={{ minHeight: 48, padding: '4px 0' }} onClick={() => abrir({ tipo: 'detalle', id: m.id })}>
                  <span className="crece">{m.descripcion} <span className="tenue">{cuandoFue(m.fecha, hoy).toLowerCase()}</span></span><span>{$(m.monto)}</span>
                </button>
              ))}
              {suyos.length > 8 && <p className="tenue">Y {suyos.length - 8} más en Lista.</p>}
              {actual && <button type="button" className="boton-suave" style={{ width: '100%', marginTop: 10 }} onClick={() => abrir({ tipo: 'limite', categoria: c })}>{e ? 'Cambiar límite' : 'Poner límite'}</button>}
            </Desplegable>
          )
        })}
      </div>
      {total > 0 && (
        <section className="tarjeta">
          <h2>Cómo pagaste</h2>
          {[...METODOS, undefined].map((k) => ({ k, monto: sumar(gastos.filter((m) => m.metodo === k)) })).filter((x) => x.monto > 0).map(({ k, monto }) => (
            <div key={k ?? '-'} style={{ paddingTop: 14 }}>
              <div className="entre" style={{ marginBottom: 6 }}><span>{k ?? 'Sin indicar'}</span><span className="tenue">{porcentaje(monto, total)}%</span></div>
              <Progreso valor={(monto / total) * 100} color="var(--acento)" />
            </div>
          ))}
        </section>
      )}
      <div>
        <Desplegable inicio={<span className="insignia" style={disco(VERDE)}><Icono nombre="detalles" /></span>} titulo="Balance del mes" texto="De dónde vino y a dónde fue" abierto={abierta === BALANCE} alTocar={() => alternar(BALANCE)}>
          <div className="ticket">
          <div className="dato"><span>Saldo al empezar</span><span>{$(r.saldoInicial)}</span></div>
          <div className="dato"><span>Ingresos recibidos</span><span>+{$(r.ingresos)}</span></div>
          <div className="dato"><span>Gastos</span><span>−{$(r.gastos)}</span></div>
          <div className="dato"><span>{r.ahorro < 0 ? 'Retirado de metas' : 'Apartado a metas'}</span><span>{r.ahorro < 0 ? '+' : '−'}{$(Math.abs(r.ahorro))}</span></div>
          {r.deudas !== 0 && <div className="dato"><span>Préstamos y abonos</span><span>{r.deudas < 0 ? '−' : '+'}{$(Math.abs(r.deudas))}</span></div>}
          <div className="dato total"><span>{actual ? 'Dinero disponible' : 'Saldo al terminar'}</span><span>{$(r.saldoFinal)}</span></div>
          {falta > 0 && <><div className="dato"><span>Gastos fijos que faltan</span><span>−{$(falta)}</span></div><div className="dato total"><span>Puedes gastar</span><span>{$(libre)}</span></div></>}
          </div>
        </Desplegable>
      </div>
    </Pantalla>
  )
}

const TODO = 'Todo'
const INGRESOS = 'Ingresos'

export function Lista() {
  const { movimientos, hoy, mesVisto, $ } = useApp()
  const [filtro, setFiltro] = useState(TODO)
  const delMes = movimientos.filter((m) => mesDe(m.fecha) === mesVisto)
  // Solo se ofrecen los filtros que tienen algo este mes.
  const categorias = agrupar(delMes.filter((m) => m.tipo === 'gasto'), (m) => m.categoria).map((p) => p.nombre)
  const filtros = [TODO, ...(delMes.some((m) => m.tipo === 'ingreso') ? [INGRESOS] : []), ...categorias]
  const activo = filtros.includes(filtro) ? filtro : TODO
  const vistos = delMes.filter((m) => activo === TODO || (activo === INGRESOS ? m.tipo === 'ingreso' : m.tipo === 'gasto' && (m.categoria ?? 'Otros') === activo))
  const dias = new Map<string, Movimiento[]>()
  for (const m of vistos) dias.set(m.fecha, [...(dias.get(m.fecha) ?? []), m])

  return (
    <Pantalla titulo="Mis gastos" portada={<><ElegirMes /><TramoRutas rutas={VISTAS} /></>}>
      {delMes.length === 0 ? <Vacio icono="detalles" titulo="No hay movimientos" texto="Toca + para registrar un gasto, un ingreso o un ahorro." /> : (
        <>
          {filtros.length > 2 && <Chips nombre="Filtro" deslizable opciones={filtros} activos={[activo]} texto={nombreCategoria} alElegir={setFiltro} />}
          {activo !== TODO && <p className="tenue">{activo === INGRESOS ? 'Recibiste' : 'Gastaste'} <b data-cifra style={{ color: 'var(--tinta)' }}>{$(sumar(vistos))}</b></p>}
          {[...dias].map(([f, ms]) => (
            <section key={f} className="ticket">
              <h2>{cuandoFue(f, hoy)}</h2>
              <ul className="lista">{ms.map((m) => <FilaMovimiento key={m.id} m={m} agrupada />)}</ul>
            </section>
          ))}
        </>
      )}
    </Pantalla>
  )
}
