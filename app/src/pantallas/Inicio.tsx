import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router'
import { Pantalla } from '../componentes/Cabecera'
import { AMBAR, AZUL, colorCategoria, disco, MORADO, NARANJA, ROSA, VERDE } from '../componentes/colores'
import { Insignia, Ir } from '../componentes/Controles'
import { FilaMovimiento } from '../componentes/FilaMovimiento'
import { Icono, iconoCategoria, type NombreIcono } from '../componentes/Icono'
import { Vacio } from '../componentes/Vacio'
import { eliminarMovimiento } from '../datos/movimientos'
import { pagar } from '../datos/pagos'
import { resumir, saldo } from '../dominio/contabilidad'
import { cuandoFue, cuandoLlega, diasEntre, diaSemana, hoy as fechaDe, sumarDias } from '../dominio/fechas'
import { alDia, cuandoVence, pagosDelMes, porPagar } from '../dominio/plan'
import { estadoPresupuestos, fraseDeLimites } from '../dominio/presupuestos'
import { useApp, type HojaAbierta } from '../estado/contexto'
import { useNube } from '../nube/cuenta'
import { AvisoInstalar } from '../pwa/AvisoInstalar'
import css from './Inicio.module.css'

const sumar = (ms: { monto: number }[]) => ms.reduce((s, m) => s + m.monto, 0)
const VISTA = 'inicio-ver'

/** Hace correr la cifra hasta su valor nuevo. La primera vez aparece ya puesta. */
function useCuenta(valor: number): number {
  const [visto, setVisto] = useState(valor)
  const desde = useRef(valor)
  useEffect(() => {
    const inicio = desde.current
    desde.current = valor
    if (inicio === valor || matchMedia('(prefers-reduced-motion: reduce)').matches) { setVisto(valor); return }
    let cuadro = 0, primero = 0, vueltas = 0
    const avanzar = (t: number) => {
      primero ||= t
      const x = ++vueltas > 90 ? 1 : Math.min(1, (t - primero) / 450)
      // A mitad de camino se redondea a pesos: ver pasar centavos marea.
      setVisto(x === 1 ? valor : Math.round((inicio + (valor - inicio) * (1 - (1 - x) ** 3)) / 100) * 100)
      if (x < 1) cuadro = requestAnimationFrame(avanzar)
    }
    cuadro = requestAnimationFrame(avanzar)
    return () => cancelAnimationFrame(cuadro)
  }, [valor])
  return visto
}

/** El número de la app: lo que puedes gastar hoy. Al tocarlo enseña lo que queda del mes. */
function Dial() {
  const { movimientos, pagos, hoy, mes, libre, $ } = useApp()
  const navegar = useNavigate()
  const [delMes, setDelMes] = useState(() => localStorage.getItem(VISTA) === 'mes')
  const falta = libre < 0
  const cifra = useCuenta(falta ? -libre : delMes ? libre : alDia(libre, hoy))

  const r = resumir(movimientos, `${mes}-01`, hoy)
  const total = r.gastos + Math.max(0, r.ahorro) + porPagar(pagosDelMes(pagos, movimientos, mes)) + Math.max(0, libre)
  const parte = total > 0 ? Math.max(0, libre) / total : 0
  const vuelta = 2 * Math.PI * 124
  const texto = $(cifra)
  const cambiar = () => { localStorage.setItem(VISTA, delMes ? 'hoy' : 'mes'); setDelMes(!delMes) }

  return (
    <>
      <button type="button" className={css.dial} aria-describedby="dial-ayuda" onClick={cambiar}>
        <svg viewBox="0 0 276 276" fill="none" strokeWidth="22" strokeLinecap="round" aria-hidden="true">
          <circle cx="138" cy="138" r="124" stroke="#fff" strokeOpacity="0.18" />
          <circle cx="138" cy="138" r="124" stroke="#b9f5d4" strokeOpacity={parte ? 1 : 0} strokeDasharray={`${parte * vuelta} ${vuelta + 1}`} />
        </svg>
        <span>
          <span>{falta ? 'Este mes te faltan' : delMes ? 'Te quedan este mes' : 'Hoy puedes gastar'}</span>
          <strong data-cifra style={{ fontSize: texto.length > 12 ? 26 : texto.length > 9 ? 33 : texto.length > 7 ? 38 : 44 }}>{texto}</strong>
          {!falta && <i aria-hidden="true"><u className={delMes ? '' : css.aqui} /><u className={delMes ? css.aqui : ''} /></i>}
        </span>
      </button>
      <span id="dial-ayuda" hidden>Toca para cambiar entre hoy y el mes</span>
      <button type="button" className={css.busca} onClick={() => navegar('/buscar')}><Icono nombre="buscar" />Busca o pregunta algo</button>
    </>
  )
}

/** Gastos de los últimos siete días. Al tocar un día se lee qué compraste. */
function Semana() {
  const { movimientos, hoy, $ } = useApp()
  const [elegido, setElegido] = useState('')
  const dias = Array.from({ length: 7 }, (_, i) => sumarDias(hoy, i - 6))
  const activo = dias.includes(elegido) ? elegido : hoy
  const de = (f: string) => movimientos.filter((m) => m.tipo === 'gasto' && m.fecha === f)
  const mayor = Math.max(1, ...dias.map((f) => sumar(de(f))))
  const suyos = de(activo)
  return (
    <section className="pila">
      <h2>Tu semana</h2>
      <div className={css.semana} role="group" aria-label="Gastos de los últimos siete días">
        {dias.map((f) => (
          <button key={f} type="button" aria-pressed={f === activo} aria-label={cuandoFue(f, hoy)} onClick={() => setElegido(f)}>
            <i style={{ height: Math.max(8, (sumar(de(f)) / mayor) * 92) }} />{f === hoy ? 'hoy' : diaSemana(f)}
          </button>
        ))}
      </div>
      <p className={css.linea} aria-live="polite">
        {cuandoFue(activo, hoy)}{suyos.length ? <>: {suyos.length > 2 ? `${suyos.length} gastos` : suyos.map((m) => m.descripcion).join(' y ')}, <b>{$(sumar(suyos))}</b></> : ' no gastaste nada'}
      </p>
    </section>
  )
}

const FICHAS: [NombreIcono, string, string, string, string | HojaAbierta][] = [
  ['deudas', VERDE, 'Deudas', 'Debo y me deben', '/deudas'],
  ['alcanza', MORADO, '¿Me alcanza?', 'Antes de comprar', '/alcanza'],
  ['comparar', AZUL, 'Comparar', 'Con otros meses', '/comparar'],
  ['escanear', ROSA, 'Escanear', 'Foto de una factura', { tipo: 'escanear' }],
]

export function Inicio() {
  const { movimientos, metas, reglas, esperados, presupuestos, facturas, pagos, ajustes, hoy, mes, abrir, ejecutar, avisar } = useApp()
  const navegar = useNavigate()
  const fijos = pagosDelMes(pagos, movimientos, mes)
  const proximo = fijos.find((p) => !p.pagado)
  const frase = ajustes.avisos ? fraseDeLimites(estadoPresupuestos(presupuestos, movimientos, mes), ajustes.umbrales) : null
  // La meta que está más cerca de completarse.
  const meta = metas.map((m) => ({ m, parte: saldo(movimientos, m.id) / m.objetivo })).filter((x) => x.parte < 1).sort((a, b) => b.parte - a.parte)[0]
  const llego = esperados.filter((e) => e.estado === 'pendiente' && e.fecha <= hoy)
  const salario = reglas.some((r) => r.categoria === 'Salario')
  const cobro = esperados.find((e) => e.estado === 'pendiente' && e.categoria === 'Salario' && e.fecha > hoy)
  const pendientes = facturas.filter((f) => f.estado === 'pendiente')
  const nube = useNube()
  const sinCopia = !nube.correo && movimientos.length >= 3 && (!ajustes.ultimaCopia || diasEntre(fechaDe(new Date(ajustes.ultimaCopia)), hoy) > 30)

  const yaPague = async () => {
    const error = await ejecutar(() => pagar(proximo!.pago.id, mes), `${proximo!.pago.nombre} pagado.`, eliminarMovimiento)
    if (error) avisar({ texto: error })
  }

  return (
    <Pantalla titulo="Finanzas" portada={<Dial />}>
      {movimientos.length === 0 && (
        <>
          <Vacio icono="ingreso" titulo="Empieza con lo que tienes" texto="Escribe cuánto dinero tienes hoy. Después registra tus gastos e ingresos con el botón +." />
          <button type="button" className="boton-primario" onClick={() => abrir({ tipo: 'saldo' })}>Escribir mi saldo</button>
          {!nube.correo && <button type="button" className="boton-texto" onClick={() => navegar('/cuenta')}>Ya tengo una cuenta</button>}
        </>
      )}
      <AvisoInstalar />
      {proximo && (
        <div className="fila fila-tarjeta">
          <Insignia icono={iconoCategoria(proximo.pago.categoria)} color={colorCategoria(proximo.pago.categoria)} />
          <span className="crece"><b>{proximo.pago.nombre}</b><span className="tenue">{cuandoVence(proximo.fecha, hoy)}</span></span>
          <button type="button" className="boton-primario" aria-label={`Marcar ${proximo.pago.nombre} como pagado`} onClick={() => void yaPague()}>Pagado</button>
        </div>
      )}
      <div className="lineas">
        {llego.length > 0 && <Ir icono="reloj" color={AZUL} titulo={llego[0]!.descripcion} texto="¿Ya lo recibiste?" clase="ojo" alTocar={() => abrir({ tipo: 'esperado', id: llego[0]!.id })} />}
        {pendientes.map((f) => <Ir key={f.id} icono="factura" color={ROSA} titulo="Factura sin registrar" texto={f.comercio} clase="ojo" alTocar={() => abrir({ tipo: 'factura', id: f.id })} />)}
        {nube.fase === 'caducada' && <Ir icono="copia" color={AZUL} titulo="Vuelve a entrar en tu cuenta" texto="Tus cambios no se están subiendo" clase="ojo" alTocar={() => navegar('/cuenta')} />}
        {sinCopia && <Ir icono="copia" color={AZUL} titulo="No pierdas tus datos" texto="Solo están en este teléfono" clase="ojo" alTocar={() => navegar('/cuenta')} />}
        <Ir icono="ingreso" color={VERDE} titulo="Mi salario" texto={cobro ? cuandoLlega(cobro.fecha, hoy) : salario ? 'Mira tus cobros' : '¿Cada cuánto cobras?'} alTocar={() => (salario || cobro ? navegar('/ingresos') : abrir({ tipo: 'salario' }))} />
        <Ir icono="pagos" color={MORADO} titulo="Gastos fijos" texto={proximo ? `Falta ${proximo.pago.nombre}` : fijos.length ? 'Todo pagado este mes' : 'Alquiler, Internet, luz…'} alTocar={() => navegar('/pagos')} />
        <Ir icono="limites" color={NARANJA} titulo="Mis gastos" texto={frase?.texto ?? 'Míralos por categoría'} clase={frase && frase.nivel !== 'bien' ? 'ojo' : ''} alTocar={() => navegar('/gastos')} />
        <Ir icono="ahorros" color={AMBAR} titulo="Mis ahorros" texto={meta ? `${meta.m.nombre}: ${fraseMeta(meta.parte).toLowerCase()}` : metas.length ? 'Lograste tus metas' : 'Crea tu primera meta'} alTocar={() => navegar('/ahorros')} />
      </div>
      <section className="pila">
        <h2>¿Qué quieres hacer?</h2>
        <div className="fichas">
          {FICHAS.map(([icono, color, titulo, texto, va]) => (
            <button key={titulo} type="button" style={disco(color)} onClick={() => (typeof va === 'string' ? navegar(va) : abrir(va))}><Insignia icono={icono} color={color} /><b>{titulo}</b>{texto}</button>
          ))}
        </div>
      </section>
      {movimientos.length > 0 && (
        <>
          <Semana />
          <section>
            <div className="entre"><h2>Lo último</h2><button type="button" className="boton-texto" onClick={() => navegar('/lista')}>Ver todo</button></div>
            <ul className="lista">{movimientos.slice(0, 3).map((m) => <FilaMovimiento key={m.id} m={m} />)}</ul>
          </section>
        </>
      )}
    </Pantalla>
  )
}

/** Cómo va una meta, en palabras. */
export const fraseMeta = (parte: number) => (parte > 1 ? 'Logrado, con extra' : parte === 1 ? 'Logrado' : parte >= 0.9 ? 'Ya casi' : parte >= 0.5 ? 'Pasaste la mitad' : parte > 0 ? 'Vas empezando' : 'Recién creada')
