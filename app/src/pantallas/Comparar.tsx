import { useState } from 'react'
import { Pantalla } from '../componentes/Cabecera'
import { colorCategoria, disco, ROJO, VERDE } from '../componentes/colores'
import { Desplegable, Insignia, Progreso, Segmentos } from '../componentes/Controles'
import { Barras } from '../componentes/Graficos'
import { iconoCategoria } from '../componentes/Icono'
import { Vacio } from '../componentes/Vacio'
import { compararCon, observar, ultimosMeses } from '../dominio/estadisticas'
import { diaDe, fechaLarga, mesCorto, nombreMes, type Mes } from '../dominio/fechas'
import { nombreCategoria } from '../dominio/tipos'
import { useApp } from '../estado/contexto'

const mayuscula = (t: string) => t.charAt(0).toUpperCase() + t.slice(1)
const GRIS_BARRA = 'var(--tenue)'

export function Comparar() {
  const { movimientos, hoy, mes, ajustes, $ } = useApp()
  const [elegido, setElegido] = useState<Mes>('')
  const [parejo, setParejo] = useState(true)
  const [barra, setBarra] = useState(mes)
  const [abierta, setAbierta] = useState('')

  const seis = ultimosMeses(movimientos, mes)
  const otros = seis.slice(0, -1).filter((m) => m.monto > 0).reverse().slice(0, 3).map((m) => m.mes)
  const observaciones = ajustes.ocultarMontos ? [] : observar(movimientos, mes, hoy, ajustes.simbolo)
  const barras = seis.map((m) => ({ clave: m.mes, texto: mesCorto(m.mes), monto: m.monto, completo: `${mayuscula(nombreMes(m.mes))} ${m.mes.slice(0, 4)}` }))
  const vista = barras.find((b) => b.clave === barra) ?? barras[5]!

  const extras = (
    <>
      {seis.some((m) => m.monto > 0) && (
        <section className="visor">
          <h2>Gastos por mes</h2>
          <p className="tenue" aria-live="polite">{vista.completo}{vista.clave === mes ? ' (hasta hoy)' : ''}: {$(vista.monto)}</p>
          <Barras barras={barras} activa={vista.clave} alElegir={setBarra} />
        </section>
      )}
      {observaciones.length > 0 && (
        <section className="tarjeta">
          <h2>Lo que dicen tus datos</h2>
          {observaciones.map((o) => <div key={o.titulo} style={{ paddingTop: 14 }}><b>{o.titulo}</b><p className="tenue">{o.prueba}</p></div>)}
        </section>
      )}
    </>
  )

  const otro = otros.includes(elegido) ? elegido : otros[0]
  if (!otro) {
    return (
      <Pantalla titulo="Comparar" volver="/mas">
        <Vacio icono="comparar" titulo="Hace falta otro mes" texto="Cuando tengas gastos de dos meses distintos, aquí verás en qué gastas más y en qué menos." />
        {extras}
      </Pantalla>
    )
  }

  const c = compararCon(movimientos, otro, hoy, parejo)
  const n = c.ahora - c.antes
  const mayor = Math.max(c.ahora, c.antes, 1)
  const porCambio = [...c.categorias].sort((a, b) => b.ahora - b.antes - (a.ahora - a.antes))
  const sube = porCambio.find((x) => x.ahora > x.antes)
  const baja = porCambio.findLast((x) => x.ahora < x.antes)
  const linea = (nombre: string, monto: number, color: string) => <div style={{ marginTop: 10 }}><p style={{ marginBottom: 5 }}>{mayuscula(nombre)}</p><Progreso valor={(monto / mayor) * 100} color={color} alto={16} /></div>
  const ficha = (nombre: string, texto: string, color: string) => <div style={disco(color)}><Insignia icono={iconoCategoria(nombre)} color={color} /><b>{nombreCategoria(nombre)}</b>{texto}</div>

  return (
    <Pantalla titulo="Comparar" volver="/mas" portada={<>
      {otros.length > 1 && <Segmentos nombre="Comparar con" opciones={otros.map((m) => [m, mayuscula(nombreMes(m))] as const)} activo={otro} alElegir={setElegido} />}
      <div className="visor">
        <p className="titular">{n === 0 ? 'Gastaste lo mismo' : <><span data-cifra>{$(Math.abs(n))}</span> {n > 0 ? 'más' : 'menos'}</>} que en {nombreMes(otro)}</p>
        <p className="tenue">
          {c.desde ? `Tu primer gasto es del ${fechaLarga(c.desde)}: ese mes está incompleto.`
            : parejo ? `Los dos meses, hasta el día ${diaDe(hoy)}.` : `${mayuscula(nombreMes(otro))} completo; ${nombreMes(mes)} va por el día ${diaDe(hoy)}.`}
        </p>
        <button type="button" className="boton-texto" onClick={() => setParejo(!parejo)}>{parejo ? 'Ver mes completo' : `Ver hasta el día ${diaDe(hoy)}`}</button>
      {linea(nombreMes(mes), c.ahora, 'var(--acento)')}
      {linea(nombreMes(otro), c.antes, GRIS_BARRA)}
      </div>
      </>}>
      {(sube || baja) && <div className="fichas">{sube && ficha(sube.nombre, 'Fue lo que más subió', ROJO)}{baja && ficha(baja.nombre, 'Fue lo que más bajó', VERDE)}</div>}
      <section>
        <h2 style={{ marginBottom: 10 }}>Por categoría</h2>
        {porCambio.map((k) => {
          const tope = Math.max(k.ahora, k.antes, 1)
          const dif = k.ahora - k.antes
          return (
            <Desplegable key={k.nombre} inicio={<Insignia icono={iconoCategoria(k.nombre)} color={colorCategoria(k.nombre)} />} titulo={nombreCategoria(k.nombre)} texto={dif > 0 ? 'Subió' : dif < 0 ? 'Bajó' : 'Igual'} clase={dif > 0 ? 'mal' : ''} abierto={abierta === k.nombre} alTocar={() => setAbierta(abierta === k.nombre ? '' : k.nombre)}>
              <div style={{ display: 'grid', gap: 6 }}><Progreso valor={(k.ahora / tope) * 100} color={colorCategoria(k.nombre)} /><Progreso valor={(k.antes / tope) * 100} color={GRIS_BARRA} /></div>
              <div className="cuadros"><div>{mayuscula(nombreMes(mes))}<b>{$(k.ahora)}</b></div><div>{mayuscula(nombreMes(otro))}<b>{$(k.antes)}</b></div></div>
            </Desplegable>
          )
        })}
      </section>
      {extras}
    </Pantalla>
  )
}
