import { useState } from 'react'
import { BarraClara, Cifra, Pantalla, TramoBotones } from '../componentes/Cabecera'
import { colorCategoria } from '../componentes/colores'
import { Segmentos } from '../componentes/Controles'
import { Barras } from '../componentes/Graficos'
import { Icono } from '../componentes/Icono'
import { Vacio } from '../componentes/Vacio'
import { compararCon, observar, ultimosMeses } from '../dominio/estadisticas'
import { diaDe, fechaLarga, mesCorto, nombreMes, type Mes } from '../dominio/fechas'
import { useApp } from '../estado/contexto'

const mayuscula = (t: string) => t.charAt(0).toUpperCase() + t.slice(1)

export function Comparar() {
  const { movimientos, hoy, mes, ajustes, $ } = useApp()
  const [elegido, setElegido] = useState<Mes>('')
  const [modo, setModo] = useState<'parejo' | 'completo'>('parejo')
  const [barra, setBarra] = useState(mes)

  const seis = ultimosMeses(movimientos, mes)
  const otros = seis.slice(0, -1).filter((m) => m.monto > 0).reverse().slice(0, 3).map((m) => m.mes)
  const observaciones = ajustes.ocultarMontos ? [] : observar(movimientos, mes, hoy, ajustes.simbolo)
  const barras = seis.map((m) => ({ clave: m.mes, texto: mesCorto(m.mes), monto: m.monto, completo: `${mayuscula(nombreMes(m.mes))} ${m.mes.slice(0, 4)}` }))
  const vista = barras.find((b) => b.clave === barra) ?? barras[5]!

  const extras = (
    <>
      {seis.some((m) => m.monto > 0) && (
        <section className="tarjeta">
          <h2>Gastos por mes</h2>
          <p className="tenue" aria-live="polite">{vista.completo}{vista.clave === mes ? ' (hasta hoy)' : ''}: {$(vista.monto)}</p>
          <Barras barras={barras} activa={vista.clave} alElegir={setBarra} />
        </section>
      )}
      {observaciones.length > 0 && (
        <section className="tarjeta">
          <h2>Lo que dicen tus datos</h2>
          {observaciones.map((o) => <div key={o.titulo} style={{ paddingTop: 14 }}><b style={{ fontWeight: 600 }}>{o.titulo}</b><p className="tenue" style={{ fontSize: '0.875rem' }}>{o.prueba}</p></div>)}
        </section>
      )}
    </>
  )

  const otro = otros.includes(elegido) ? elegido : otros[0]
  if (!otro) {
    return (
      <Pantalla titulo="Comparar">
        <Vacio icono="comparar" titulo="Hace falta otro mes" texto={`Cuando tengas gastos de dos meses distintos, aquí verás en qué gastas más y en qué menos.`} />
        {extras}
      </Pantalla>
    )
  }

  const c = compararCon(movimientos, otro, hoy, modo === 'parejo')
  const mayor = Math.max(c.ahora, c.antes, 1)
  const tapa = Math.max(...c.categorias.flatMap((k) => [k.ahora, k.antes]), 1)
  const dif = (n: number) => (n === 0 ? 'Igual' : `${$(Math.abs(n))} ${n > 0 ? 'más' : 'menos'}`)
  const porCambio = [...c.categorias].sort((a, b) => b.ahora - b.antes - (a.ahora - a.antes))
  const sube = porCambio[0] && porCambio[0].ahora > porCambio[0].antes ? porCambio[0] : undefined
  const ultima = porCambio.at(-1)
  const baja = ultima && ultima.ahora < ultima.antes ? ultima : undefined
  const n = c.ahora - c.antes

  const linea = (nombre: string, monto: number, color: string) => (
    <div><div className="entre" style={{ marginBottom: 5, fontSize: '0.9375rem' }}><span>{mayuscula(nombre)}</span><b>{$(monto)}</b></div><BarraClara parte={monto / mayor} color={color} /></div>
  )
  const barrita = (monto: number, color: string, apagada = false) => (
    <div className={apagada ? 'tenue' : ''} style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: '0.875rem' }}>
      <div style={{ flex: 1 }}><div className="crecer" style={{ width: `${(monto / tapa) * 100}%`, height: 14, borderRadius: 7, background: color, transition: 'width 300ms' }} /></div>
      <span style={{ minWidth: 80, textAlign: 'right', fontWeight: apagada ? 400 : 700 }}>{$(monto)}</span>
    </div>
  )

  return (
    <Pantalla titulo="Comparar" arriba={
      <>
        {otros.length > 1 && <TramoBotones nombre="Comparar con" opciones={otros.map((m) => [m, mayuscula(nombreMes(m))])} activo={otro} alElegir={setElegido} />}
        <Cifra rotulo={n === 0 ? 'Has gastado lo mismo' : 'Has gastado'} monto={Math.abs(n)} pie={n === 0 ? `que en ${nombreMes(otro)}` : `${n > 0 ? 'más' : 'menos'} que en ${nombreMes(otro)}`} />
        <div style={{ display: 'grid', gap: 9, marginTop: 16 }}>{linea(nombreMes(mes), c.ahora, '#fff')}{linea(nombreMes(otro), c.antes, '#9dbdf5')}</div>
      </>
    }>
      <div>
        <Segmentos nombre="Período" opciones={[['parejo', `Hasta el día ${diaDe(hoy)}`], ['completo', 'Mes completo']]} activo={modo} alElegir={setModo} />
        <p className="tenue" style={{ margin: '8px 6px 0', fontSize: '0.875rem' }}>
          {c.desde ? `Tu primer gasto registrado es del ${fechaLarga(c.desde)}: ese mes está incompleto.`
            : modo === 'parejo' ? `Los dos meses, del día 1 al ${diaDe(hoy)}.` : `${mayuscula(nombreMes(mes))} aún no termina: va por el día ${diaDe(hoy)}.`}
        </p>
      </div>
      <div className="fila-botones" style={{ gap: 12 }}>
        <div className="aviso-malo" style={{ padding: '15px 16px', borderRadius: 24 }}>
          <span style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: '0.875rem', fontWeight: 600 }}><Icono nombre="sube" tamano={18} grosor={2.4} />Más subió</span>
          <b style={{ display: 'block', marginTop: 8, lineHeight: 1.3 }}>{sube?.nombre ?? 'Ninguna'}</b><b style={{ fontSize: '1.25rem', fontWeight: 800 }}>{$(sube ? sube.ahora - sube.antes : 0)}</b>
        </div>
        <div style={{ padding: '15px 16px', borderRadius: 24, background: 'var(--bien-suave)', color: 'var(--bien)' }}>
          <span style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: '0.875rem', fontWeight: 600 }}><Icono nombre="baja" tamano={18} grosor={2.4} />Más bajó</span>
          <b style={{ display: 'block', marginTop: 8, lineHeight: 1.3 }}>{baja?.nombre ?? 'Ninguna'}</b><b style={{ fontSize: '1.25rem', fontWeight: 800 }}>{$(baja ? baja.antes - baja.ahora : 0)}</b>
        </div>
      </div>
      <section className="tarjeta">
        <h2>Por categoría</h2>
        {c.categorias.map((k) => (
          <div key={k.nombre} style={{ paddingTop: 18 }}>
            <div className="entre" style={{ marginBottom: 8 }}><b style={{ fontWeight: 600 }}>{k.nombre}</b><b style={{ fontSize: '0.9375rem', color: k.ahora > k.antes ? 'var(--malo)' : k.ahora < k.antes ? 'var(--bien)' : undefined }}>{dif(k.ahora - k.antes)}</b></div>
            {barrita(k.ahora, colorCategoria(k.nombre))}{barrita(k.antes, 'var(--otro-mes)', true)}
          </div>
        ))}
      </section>
      {extras}
    </Pantalla>
  )
}
