import { useCallback, useEffect, useRef, useState } from 'react'
import { AMBAR, colorCategoria, COLORES_META, GRIS, NARANJA, VERDE } from '../componentes/colores'
import { Hoja } from '../componentes/Hoja'
import { Icono } from '../componentes/Icono'
import { Destinos, SelectorCategoria, type Destino } from '../componentes/SelectorCategoria'
import { MontoGrande, pulsar, Teclado } from '../componentes/Teclado'
import { anotarTicket, borrarTicket, type Linea } from '../datos/caja'
import { llano } from '../dominio/categorias'
import { sugerirCategoria } from '../dominio/clasificar'
import { saldo } from '../dominio/contabilidad'
import { aTexto, leerMonto } from '../dominio/dinero'
import { cuandoFue } from '../dominio/fechas'
import { abonado } from '../dominio/plan'
import { METODOS, metodoActual, nombreCategoria } from '../dominio/tipos'
import { useApp, type HojaAbierta } from '../estado/contexto'
import css from './HojaAgregar.module.css'

type Clase = 'gasto' | 'ingreso' | 'ahorro' | 'deuda'
const CLASES: [Clase, string][] = [['gasto', 'Gasto'], ['ingreso', 'Ingreso'], ['ahorro', 'Ahorro'], ['deuda', 'Deuda']]
const ULTIMO = 'ultimo-metodo'
const VUELO = 340
const sumar = (ls: Linea[]) => ls.reduce((s, l) => s + l.monto, 0)

/**
 * Botón +: una caja registradora. Escribes el monto, tocas una tecla de color y se imprime una línea
 * en el ticket. Puedes imprimir varias. "Anotar" guarda el ticket entero, y Deshacer lo quita entero.
 */
export function HojaAgregar({ inicial }: { inicial: Extract<HojaAbierta, { tipo: 'agregar' }> }) {
  const { hoy, mes, verMes, metas, deudas, movimientos, disponible, libre, ajustes, $, $real, abrir, cerrar, ejecutar } = useApp()
  const [clase, setClase] = useState<Clase>(inicial.clase ?? 'gasto')
  const [monto, setMonto] = useState(inicial.monto ?? '')
  const [metodo, setMetodo] = useState<string>(() => metodoActual(localStorage.getItem(ULTIMO)))
  const [sacar, setSacar] = useState(!!inicial.sacar)
  const [nombre, setNombre] = useState('')
  const [fecha, setFecha] = useState(hoy)
  const [lineas, setLineas] = useState<Linea[]>([])
  const [error, setError] = useState<string | null>(null)
  const [temblor, setTemblor] = useState(0)
  const [ocupado, setOcupado] = useState(false)
  const siguiente = useRef(0)
  const lista = useRef<HTMLUListElement>(null)
  const tecla = useCallback((t: string) => { setError(null); setMonto((m) => pulsar(m, t)) }, [])
  const caja = useRef<HTMLDivElement>(null)
  // La última línea y el botón rojo siempre quedan a la vista. En un teléfono corto, lo que sube es el ticket.
  useEffect(() => {
    lista.current?.scrollTo({ top: lista.current.scrollHeight })
    const hoja = caja.current!.closest('dialog')!
    hoja.scrollTo({ top: hoja.scrollHeight })
  }, [lineas.length, clase])

  const n = leerMonto(monto) ?? 0
  const fija = clase === 'ahorro' ? metas.find((m) => m.id === inicial.metaId) : undefined
  const total = sumar(lineas)
  const enTicket = (id: string) => sumar(lineas.filter((l) => l.destino === id))
  /** Lo que tendría la meta contando lo que ya está en el ticket. */
  const guardado = (id: string) => saldo(movimientos, id) + (sacar ? -1 : 1) * enTicket(id)
  const falta = (m: { id: string; objetivo: number }) => Math.max(0, m.objetivo - guardado(m.id))
  const queda = disponible - total

  /** Lo que se lee bajo el monto. */
  const pista = clase === 'deuda' ? 'Escribe cuánto y elige quién debe'
    : !n && lineas.length ? 'Otra cosa, o toca Anotar'
    : !n ? 'Escribe el monto'
    : clase !== 'ahorro' ? 'Ahora toca una tecla de color'
    : fija && sacar && n > guardado(fija.id) ? `Esta meta solo tiene ${$real(guardado(fija.id))}`
    : !sacar && n > queda ? `Solo tienes ${$real(Math.max(0, queda))} disponibles`
    : !sacar && n > libre - total ? `Ojo: te faltarían ${$real(n - libre + total)} para tus gastos fijos`
    : fija && !sacar && n > falta(fija) ? (falta(fija) ? `Completas la meta y guardas ${$real(n - falta(fija))} extra` : `Guardarás ${$real(n)} extra`)
    : fija ? (sacar ? `Tienes ${$real(guardado(fija.id))} en esta meta` : `Faltan ${$real(falta(fija))} para completarla`)
    : 'Ahora toca una meta'

  const noPuede = (texto: string) => { setError(texto); setTemblor((x) => x + 1) }
  /** Un ticket es de una sola cosa: no se cambia de clase con líneas impresas, para no perderlas. */
  const cambiar = (hacer: () => void) => () => {
    if (lineas.length) return noPuede('Primero anota o borra este ticket')
    setError(null)
    hacer()
  }

  const imprimir = (destino: string) => {
    if (!n) return noPuede('Primero escribe el monto')
    if (clase === 'ahorro') {
      const meta = metas.find((m) => m.id === destino)!
      if (sacar && n > guardado(destino)) return noPuede(`En ${meta.nombre} hay ${$real(guardado(destino))}`)
      if (!sacar && n > queda) return noPuede(`Solo tienes ${$real(Math.max(0, queda))} disponibles`)
    }
    setError(null)
    setLineas([...lineas, { id: siguiente.current++, destino, nombre: nombre.trim(), monto: n }])
    setMonto('')
    setNombre('')
  }

  const anotar = async (impresas: Linea[]) => {
    if (ocupado || clase === 'deuda') return
    if (!impresas.length) return noPuede(n ? 'Falta tocar en qué fue' : 'Primero escribe el monto')
    if (!fija && n) return noPuede(`Falta tocar en qué fueron los ${$real(n)}`)
    setError(null)
    setOcupado(true)
    // Primero el ticket sale volando; después se guarda, porque guardar cierra la caja.
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) await new Promise((ok) => setTimeout(ok, VUELO))
    if (clase === 'gasto') localStorage.setItem(ULTIMO, metodo)
    // Un nombre escrito después de tocar la tecla es para las líneas que no tienen.
    const listas = impresas.map((l) => ({ ...l, nombre: l.nombre || nombre.trim() }))
    const suma = $(sumar(listas))
    const uno = listas.length === 1 ? listas[0]! : null
    const meta = (id: string) => metas.find((m) => m.id === id)!
    const texto = clase === 'gasto' ? (uno ? `${suma} en ${nombreCategoria(uno.destino)}.` : `${listas.length} gastos anotados: ${suma}.`)
      : clase === 'ingreso' ? `Recibiste ${suma}.`
      : `${sacar ? 'Sacaste' : 'Guardaste'} ${suma}${uno ? ` ${sacar ? 'de' : 'en'} ${meta(uno.destino).nombre}` : ''}.`
    const faltaba = new Map(metas.map((m) => [m.id, Math.max(0, m.objetivo - saldo(movimientos, m.id))]))
    const fallo = await ejecutar(() => anotarTicket({ clase, lineas: listas, fecha, metodo, sacar }), texto, borrarTicket)
    setOcupado(false)
    if (fallo) return noPuede(fallo)
    verMes(mes)
    // Si alguna meta se completó, o ya lo estaba y esto fue extra, se celebra.
    const lograda = clase === 'ahorro' && !sacar && listas.find((l) => sumar(listas.filter((x) => x.destino === l.destino)) >= faltaba.get(l.destino)!)
    if (lograda) abrir({ tipo: 'fiesta', metaId: lograda.destino, primera: faltaba.get(lograda.destino)! > 0 })
  }
  /** Desde una meta concreta no hay nada que elegir: el botón rojo guarda directamente. */
  const enFija = () => {
    if (!n) return noPuede('Primero escribe el monto')
    if (sacar && n > guardado(fija!.id)) return noPuede(`En ${fija!.nombre} hay ${$real(guardado(fija!.id))}`)
    if (!sacar && n > queda) return noPuede(`Solo tienes ${$real(Math.max(0, queda))} disponibles`)
    void anotar([{ id: 0, destino: fija!.id, nombre: '', monto: n }])
  }

  // Si ya compraste algo con ese nombre, se señala la categoría que usaste entonces.
  const conocida = nombre.trim().length > 2 ? movimientos.find((m) => m.tipo === 'gasto' && llano(m.descripcion) === llano(nombre))?.categoria ?? sugerirCategoria(nombre) : 'Otros'
  const sugerida = conocida !== 'Otros' ? conocida : lineas.length ? undefined : inicial.categoria

  const colorMeta = (id: string) => COLORES_META[metas.findIndex((m) => m.id === id) % COLORES_META.length] ?? AMBAR
  const destinosMeta: Destino[] = [
    ...metas.filter((m) => !sacar || saldo(movimientos, m.id) > 0).map((m) => ({ clave: m.id, texto: m.nombre, icono: 'ahorros' as const, color: colorMeta(m.id) })),
    ...(sacar ? [] : [{ clave: 'nueva', texto: 'Nueva meta', icono: 'mas' as const, color: GRIS, accion: cambiar(() => abrir({ tipo: 'meta' })) }]),
  ]
  const abiertas = deudas.filter((d) => abonado(d, movimientos) < d.total)
  const conNombre = clase === 'gasto' || clase === 'ingreso'
  const suelta = lineas[0]

  return (
    <Hoja titulo="Agregar" entera alCerrar={cerrar} cabeza={
      <div className={css.clases} role="group" aria-label="Qué registras">
        {CLASES.map(([c, texto]) => <button key={c} type="button" aria-pressed={c === clase} onClick={c === clase ? undefined : cambiar(() => { setClase(c); setSacar(false) })}>{texto}</button>)}
      </div>
    }>
      <div className={css.mesa}>
        {/* «Más opciones» abre el formulario completo de un solo gasto: con dos cosas en el ticket no sabría de cuál. */}
        {conNombre && (lineas.length === 0 || (lineas.length === 1 && !n)) && (
          <div className={css.atajos}>
            {clase === 'gasto' && !suelta && <button type="button" aria-label="Escanear factura" onClick={() => abrir({ tipo: 'escanear' })}><Icono nombre="escanear" tamano={20} />Escanear</button>}
            {clase === 'ingreso' && !suelta && <button type="button" onClick={() => abrir({ tipo: 'salario' })}><Icono nombre="reloj" tamano={20} />Es mi salario</button>}
            <button type="button" onClick={() => abrir({ tipo: 'movimiento', clase, inicial: { monto: suelta ? aTexto(suelta.monto) : monto, categoria: suelta?.destino ?? sugerida ?? (clase === 'gasto' ? 'Alimentación' : 'Salario'), metodo, descripcion: suelta?.nombre || nombre, fecha } })}><Icono nombre="ajustes" tamano={20} />Más opciones</button>
          </div>
        )}
        {clase === 'deuda' && (
          <div className={css.sale}>
            <div className="ticket">
              {(['pagar', 'cobrar'] as const).map((lado) => <div key={lado} className="dato"><span>{lado === 'pagar' ? 'Debes' : 'Te deben'}</span><span>{$(abiertas.filter((d) => d.lado === lado).reduce((s, d) => s + d.total - abonado(d, movimientos), 0))}</span></div>)}
            </div>
          </div>
        )}
        {clase !== 'deuda' && (
          <div className={`${css.sale} ${ocupado ? css.vuela : ''}`}>
            <div className="ticket">
              {lineas.length > 0 && (
                <ul ref={lista} className={css.lineas} aria-label="Ticket">
                  {lineas.map((l) => {
                    const que = clase === 'ahorro' ? metas.find((m) => m.id === l.destino)?.nombre ?? '' : l.nombre || nombreCategoria(l.destino)
                    return (
                      <li key={l.id}>
                        <u style={{ background: clase === 'ahorro' ? colorMeta(l.destino) : colorCategoria(l.destino) }} />
                        <span className="crece">{que}</span><span>{$real(l.monto)}</span>
                        <button type="button" aria-label={`Quitar ${que}`} onClick={() => { setError(null); setLineas(lineas.filter((x) => x.id !== l.id)) }}><Icono nombre="cerrar" tamano={18} /></button>
                      </li>
                    )
                  })}
                </ul>
              )}
              {conNombre && (
                <div className={css.que}>
                  <input aria-label="Nombre" value={nombre} maxLength={80} enterKeyHint="done" autoComplete="off" placeholder={clase === 'gasto' ? '¿Qué compraste?' : '¿De qué fue?'} onChange={(e) => setNombre(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur() }} />
                  <label>{cuandoFue(fecha, hoy)}<input type="date" aria-label="Fecha" required value={fecha} max={hoy} onClick={(e) => { try { e.currentTarget.showPicker() } catch { /* el navegador ya lo abrió */ } }} onChange={(e) => setFecha(e.target.value || hoy)} /></label>
                </div>
              )}
              {fija && <div className="dato"><span>{fija.nombre}</span><span>{$(guardado(fija.id))}</span></div>}
              {clase === 'ahorro' && !fija && !lineas.length && <p style={{ textAlign: 'center' }}>{sacar ? 'Vas a sacar dinero de una meta' : metas.length ? 'Reparte entre tus metas' : 'Crea tu primera meta'}</p>}
              <div className={css.total}><span>TOTAL</span><b>{$real(fija ? n : total)}</b></div>
            </div>
          </div>
        )}
      </div>

      <div ref={caja} className={css.caja}>
        {/* La clave cambia con cada aviso para repetir el temblor. */}
        <div key={temblor} className={`${css.pantalla} ${temblor ? 'tiembla' : ''}`}>
          <div>
            {clase === 'gasto' && <button type="button" aria-label={`Pagaste con ${metodo}. Toca para cambiar`} onClick={() => setMetodo(METODOS[metodo === METODOS[0] ? 1 : 0])}><Icono nombre="deudas" tamano={18} />{metodo}</button>}
            {clase === 'ahorro' && !fija && <button type="button" aria-label={sacar ? 'Vas a sacar. Toca para guardar' : 'Vas a guardar. Toca para sacar'} onClick={cambiar(() => setSacar(!sacar))}><Icono nombre="deudas" tamano={18} />{sacar ? 'Sacar' : 'Guardar'}</button>}
            <MontoGrande simbolo={ajustes.simbolo} monto={monto} />
          </div>
          <p role={error ? 'alert' : 'status'} className={error ? css.fallo : ''}>{error ?? pista}</p>
        </div>

        {clase === 'gasto' && <SelectorCategoria valor={sugerida} alElegir={imprimir} espera={!n} />}
        {clase === 'ingreso' && <SelectorCategoria key="ingreso" clase="ingreso" alElegir={imprimir} espera={!n} />}
        {clase === 'ahorro' && !fija && (destinosMeta.length ? <Destinos nombre="Meta" opciones={destinosMeta} alElegir={imprimir} /> : <p className="tenue">Todavía no has guardado dinero en ninguna meta.</p>)}
        {clase === 'deuda' && abiertas.length > 0 && (
          <><b>Un abono</b><Destinos nombre="Abono" opciones={abiertas.map((d) => ({ clave: d.id, texto: `${d.lado === 'pagar' ? 'A' : 'De'} ${d.nombre}`, icono: d.lado === 'pagar' ? 'sube' : 'baja', color: d.lado === 'pagar' ? NARANJA : VERDE }))} alElegir={(id) => abrir({ tipo: 'abono', deuda: abiertas.find((d) => d.id === id)!, monto })} /></>
        )}
        <Teclado alPulsar={tecla} />
        {clase === 'deuda' ? (
          <div className="fila-botones">
            <button type="button" className="boton-suave" onClick={() => abrir({ tipo: 'deuda', lado: 'cobrar', monto })}>Me deben</button>
            <button type="button" className="boton-primario" onClick={() => abrir({ tipo: 'deuda', lado: 'pagar', monto })}>Yo debo</button>
          </div>
        ) : fija ? (
          <button type="button" className={`boton-primario ${css.anotar}`} onClick={enFija}>{sacar ? 'Sacar de' : 'Guardar en'} {fija.nombre}</button>
        ) : (
          <button type="button" className={`boton-primario ${css.anotar}`} onClick={() => void anotar(lineas)}>Anotar{total > 0 && ` ${$real(total)}`}</button>
        )}
      </div>
    </Hoja>
  )
}
