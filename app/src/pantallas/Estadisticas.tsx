import { useState } from 'react'
import { SelectorMes } from '../componentes/Controles'
import { Barras, Dona, Leyenda, type ParteColor } from '../componentes/Graficos'
import { Vacio } from '../componentes/Vacio'
import { resumir } from '../dominio/contabilidad'
import { porcentaje } from '../dominio/dinero'
import { agrupar, comparar, gastosEntre, observar, ultimosMeses } from '../dominio/estadisticas'
import { finDeMes, mesCorto, nombreMes, sumarMeses } from '../dominio/fechas'
import { useApp } from '../estado/contexto'

// Cada categoría conserva su color aunque cambie de posición. Las demás se juntan en gris:
// con más de cinco colores ya no se distinguen bien.
const COLORES: Record<string, string> = { Vivienda: 'var(--grafico-1)', Alimentación: 'var(--grafico-2)', Servicios: 'var(--grafico-3)', Transporte: 'var(--grafico-4)' }

export function Estadisticas() {
  const { movimientos, hoy, mes: actual, ajustes, $ } = useApp()
  const [mes, setMes] = useState(actual)
  const [barra, setBarra] = useState(actual)

  if (!movimientos.some((m) => m.tipo === 'gasto' || m.tipo === 'ingreso')) {
    return (
      <main className="pantalla">
        <header className="encabezado"><h1>Estadísticas</h1></header>
        <Vacio icono="estadisticas" titulo="Faltan datos" texto="Los gráficos aparecerán cuando registres movimientos." />
      </main>
    )
  }

  const hasta = mes === actual ? hoy : finDeMes(mes)
  const r = resumir(movimientos, `${mes}-01`, hasta)
  const categorias = agrupar(gastosEntre(movimientos, `${mes}-01`, hasta), (m) => m.categoria)
  const otras = categorias.filter((c) => !COLORES[c.nombre])
  const partes: ParteColor[] = categorias.filter((c) => COLORES[c.nombre]).map((c) => ({ ...c, color: COLORES[c.nombre]! }))
  if (otras.length) {
    partes.push({ nombre: otras.length === 1 ? otras[0]!.nombre : 'Otras categorías', monto: otras.reduce((s, c) => s + c.monto, 0), color: 'var(--grafico-gris)', detalle: otras.length > 1 ? otras.map((c) => `${c.nombre} ${$(c.monto)}`).join(', ') : undefined })
  }
  const observaciones = ajustes.ocultarMontos ? [] : observar(movimientos, mes, hoy, ajustes.simbolo)
  const comparacion = comparar(movimientos, mes, hoy)
  const meses = ultimosMeses(movimientos, mes).map((m) => ({ clave: m.mes, texto: mesCorto(m.mes), monto: m.monto, completo: `${nombreMes(m.mes)} ${m.mes.slice(0, 4)}` }))
  const elegida = meses.find((m) => m.clave === barra) ?? meses[5]!
  const cambio = (ahora: number, antes: number) => {
    if (antes === 0) return 'Nuevo'
    if (ahora === antes) return 'Igual'
    return `${ahora > antes ? '▲ +' : '▼ −'}${porcentaje(Math.abs(ahora - antes), antes)}%`
  }

  return (
    <main className="pantalla">
      <header className="encabezado"><h1>Estadísticas</h1></header>
      <SelectorMes mes={mes} alCambiar={(m) => { setMes(m); setBarra(m) }} />

      {observaciones.length > 0 && (
        <section className="pila">
          <h2>Lo que dicen tus datos</h2>
          {observaciones.map((o) => <div key={o.titulo} className="tarjeta" style={{ borderRadius: 20, padding: '14px 16px' }}><b style={{ fontWeight: 600 }}>{o.titulo}</b><p className="tenue">{o.prueba}</p></div>)}
        </section>
      )}

      <section className="tarjeta">
        <h2>Gastos por mes</h2>
        <p className="tenue" aria-live="polite" style={{ textTransform: 'none' }}>{elegida.completo}{elegida.clave === actual ? ' (hasta hoy)' : ''}: {$(elegida.monto)}</p>
        <Barras barras={meses} activa={elegida.clave} alElegir={setBarra} />
      </section>

      <section className="tarjeta">
        <h2>En qué gastaste</h2>
        {partes.length ? <><Dona partes={partes} titulo={`en ${nombreMes(mes)}`} /><Leyenda partes={partes} /></> : <p className="tenue" style={{ marginTop: 6 }}>No hay gastos en {nombreMes(mes)}.</p>}
      </section>

      <section className="tarjeta">
        <h2>Comparado con {nombreMes(sumarMeses(mes, -1))}</h2>
        {comparacion ? (
          <>
            <p className="tenue" style={{ marginBottom: 8 }}>{comparacion.hastaDia ? `Ambos meses del 1 al ${comparacion.hastaDia}` : 'Meses completos'}</p>
            {comparacion.categorias.map((c) => (
              <div key={c.nombre} className="dato"><span>{c.nombre}<span className="tenue" style={{ display: 'block', fontSize: '0.8125rem' }}>{$(c.ahora)} ahora, {$(c.antes)} antes</span></span><b style={{ fontWeight: 600, whiteSpace: 'nowrap' }}>{cambio(c.ahora, c.antes)}</b></div>
            ))}
          </>
        ) : <p className="tenue" style={{ marginTop: 6 }}>Hace falta el mes anterior completo para comparar.</p>}
      </section>

      <section className="tarjeta">
        <h2 style={{ marginBottom: 8 }}>Balance del mes</h2>
        <div className="dato"><span>Saldo al empezar</span><span>{$(r.saldoInicial)}</span></div>
        <div className="dato"><span>Ingresos recibidos</span><span>+{$(r.ingresos)}</span></div>
        <div className="dato"><span>Gastos</span><span>−{$(r.gastos)}</span></div>
        <div className="dato"><span>{r.ahorro < 0 ? 'Retirado de metas' : 'Apartado a metas'}</span><span>{r.ahorro < 0 ? '+' : '−'}{$(Math.abs(r.ahorro))}</span></div>
        <div className="dato total"><span>{mes === actual ? 'Disponible' : 'Saldo al terminar'}</span><span>{$(r.saldoFinal)}</span></div>
      </section>
    </main>
  )
}
