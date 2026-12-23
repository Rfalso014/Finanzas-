import { useCallback, useState, type ReactNode } from 'react'
import { AMBAR, AZUL, COLORES_META, disco, GRIS, NARANJA, VERDE } from '../componentes/colores'
import { Hoja } from '../componentes/Hoja'
import { Icono, type NombreIcono } from '../componentes/Icono'
import { Destinos, SelectorCategoria, type Destino } from '../componentes/SelectorCategoria'
import { MontoGrande, pulsar, Teclado } from '../componentes/Teclado'
import { moverAhorro } from '../datos/metas'
import { crearMovimiento, eliminarMovimiento } from '../datos/movimientos'
import { llano } from '../dominio/categorias'
import { sugerirCategoria } from '../dominio/clasificar'
import { saldo } from '../dominio/contabilidad'
import { leerMonto } from '../dominio/dinero'
import { cuandoFue } from '../dominio/fechas'
import { abonado } from '../dominio/plan'
import { METODOS, metodoActual, nombreCategoria } from '../dominio/tipos'
import { useApp, type HojaAbierta } from '../estado/contexto'

type Clase = 'gasto' | 'ingreso' | 'ahorro' | 'deuda'
const CLASES: [Clase, string, NombreIcono, string][] = [
  ['gasto', 'Gasto', 'gasto', NARANJA], ['ingreso', 'Ingreso', 'ingreso', VERDE], ['ahorro', 'Ahorro', 'ahorros', AMBAR], ['deuda', 'Deuda', 'deudas', AZUL],
]
const ULTIMO = 'ultimo-metodo'

/** Botón +: escribes el monto, tocas en qué fue y queda guardado. Si te equivocas, está Deshacer. */
export function HojaAgregar({ inicial }: { inicial: Extract<HojaAbierta, { tipo: 'agregar' }> }) {
  const { hoy, mes, verMes, metas, deudas, movimientos, disponible, libre, ajustes, $, $real, abrir, cerrar, ejecutar } = useApp()
  const [clase, setClase] = useState<Clase>(inicial.clase ?? 'gasto')
  const [monto, setMonto] = useState(inicial.monto ?? '')
  const [metodo, setMetodo] = useState<string>(() => metodoActual(localStorage.getItem(ULTIMO)))
  const [sacar, setSacar] = useState(!!inicial.sacar)
  const [nombre, setNombre] = useState('')
  const [fecha, setFecha] = useState(hoy)
  const [error, setError] = useState<string | null>(null)
  const [temblor, setTemblor] = useState(0)
  const [ocupado, setOcupado] = useState(false)
  const tecla = useCallback((t: string) => { setError(null); setMonto((m) => pulsar(m, t)) }, [])

  const n = leerMonto(monto) ?? 0
  const fija = clase === 'ahorro' ? metas.find((m) => m.id === inicial.metaId) : undefined
  const guardado = (id: string) => saldo(movimientos, id)
  const falta = (m: { id: string; objetivo: number }) => Math.max(0, m.objetivo - guardado(m.id))

  /** Lo que se lee bajo el monto. */
  const pista = clase === 'deuda' ? 'Escribe cuánto y elige quién debe'
    : !n ? 'Escribe el monto'
    : clase !== 'ahorro' ? 'Ahora toca una opción y listo'
    : fija && sacar && n > guardado(fija.id) ? `Esta meta solo tiene ${$real(guardado(fija.id))}`
    : !sacar && n > disponible ? `Solo tienes ${$real(Math.max(0, disponible))} disponibles`
    : !sacar && n > libre ? `Ojo: te faltarían ${$real(n - libre)} para tus gastos fijos`
    : fija && !sacar && n > falta(fija) ? (falta(fija) ? `Completas la meta y guardas ${$real(n - falta(fija))} extra` : `Guardarás ${$real(n)} extra`)
    : fija ? (sacar ? `Tienes ${$real(guardado(fija.id))} en esta meta` : `Faltan ${$real(falta(fija))} para completarla`)
    : 'Ahora toca una meta y listo'

  const noPuede = (texto: string) => { setError(texto); setTemblor((x) => x + 1) }

  const guardar = async (tarea: () => Promise<string>, texto: string): Promise<boolean> => {
    if (ocupado) return false
    setOcupado(true)
    const fallo = await ejecutar(tarea, texto, eliminarMovimiento)
    setOcupado(false)
    if (fallo) noPuede(fallo)
    else verMes(mes)
    return !fallo
  }
  const gasto = (categoria: string) => {
    if (!n) return noPuede('Primero escribe el monto')
    localStorage.setItem(ULTIMO, metodo)
    void guardar(() => crearMovimiento({ tipo: 'gasto', monto: n, fecha, descripcion: nombre.trim() || nombreCategoria(categoria), categoria, tipoGasto: 'Variable', metodo }), `${$(n)} en ${nombreCategoria(categoria)}.`)
  }
  const ingreso = (categoria: string) => {
    if (!n) return noPuede('Primero escribe el monto')
    void guardar(() => crearMovimiento({ tipo: 'ingreso', monto: n, fecha, descripcion: nombre.trim() || nombreCategoria(categoria), categoria, frecuencia: 'Ocasional' }), `Recibiste ${$(n)}.`)
  }
  const ahorro = async (id: string) => {
    const meta = metas.find((m) => m.id === id)!
    if (!n) return noPuede('Primero escribe el monto')
    if (sacar && n > guardado(id)) return noPuede(`En ${meta.nombre} hay ${$real(guardado(id))}`)
    if (!sacar && n > disponible) return noPuede(`Solo tienes ${$real(Math.max(0, disponible))} disponibles`)
    const antes = falta(meta)
    if (await guardar(() => moverAhorro(id, n, sacar ? 'retirar' : 'aportar'), `${sacar ? 'Sacaste' : 'Guardaste'} ${$(n)} ${sacar ? 'de' : 'en'} ${meta.nombre}.`) && !sacar && n >= antes) abrir({ tipo: 'fiesta', metaId: id, primera: antes > 0 })
  }

  // Si ya compraste algo con ese nombre, se señala la categoría que usaste entonces.
  const conocida = nombre.trim().length > 2 ? movimientos.find((m) => m.tipo === 'gasto' && llano(m.descripcion) === llano(nombre))?.categoria ?? sugerirCategoria(nombre) : 'Otros'
  const sugerida = conocida === 'Otros' ? inicial.categoria : conocida

  const visibles = metas.filter((m) => !sacar || guardado(m.id) > 0)
  const destinosMeta: Destino[] = [
    ...visibles.map((m) => ({ clave: m.id, texto: m.nombre, icono: 'ahorros' as const, color: COLORES_META[metas.indexOf(m) % COLORES_META.length]! })),
    ...(sacar ? [] : [{ clave: 'nueva', texto: 'Nueva meta', icono: 'mas' as const, color: GRIS, accion: () => abrir({ tipo: 'meta' }) }]),
  ]
  const abiertas = deudas.filter((d) => abonado(d, movimientos) < d.total)
  const titulo = (texto: string, lado?: ReactNode) => <div className="entre" style={{ flexWrap: 'wrap', gap: '0 8px', margin: '8px 0 6px' }}><b style={{ whiteSpace: 'nowrap' }}>{texto}</b>{lado}</div>

  return (
    <Hoja titulo="Agregar" alCerrar={cerrar} cabeza={
      <div className="clases" role="group" aria-label="Qué registras">
        {CLASES.map(([c, texto, icono, color]) => <button key={c} type="button" style={disco(color)} aria-pressed={c === clase} onClick={() => { setClase(c); setSacar(false); setError(null) }}><Icono nombre={icono} tamano={22} />{texto}</button>)}
      </div>
    }>
      {/* La clave cambia con cada aviso para repetir el temblor. */}
      <div key={temblor} className={temblor ? 'tiembla' : ''}><MontoGrande simbolo={ajustes.simbolo} monto={monto} /></div>
      <p role={error ? 'alert' : 'status'} className={error ? 'mal' : 'tenue'} style={{ minHeight: 24, margin: '2px 0 8px', textAlign: 'center' }}>{error ?? pista}</p>
      {(clase === 'gasto' || clase === 'ingreso') && (
        <div className="que-fue">
          <input aria-label="Nombre" value={nombre} maxLength={80} enterKeyHint="done" autoComplete="off" placeholder={clase === 'gasto' ? '¿Qué compraste? (opcional)' : 'Nombre (opcional)'} onChange={(e) => setNombre(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur() }} />
          <label>{cuandoFue(fecha, hoy)}<input type="date" aria-label="Fecha" required value={fecha} max={hoy} onClick={(e) => { try { e.currentTarget.showPicker() } catch { /* el navegador ya lo abrió */ } }} onChange={(e) => setFecha(e.target.value || hoy)} /></label>
        </div>
      )}
      <Teclado alPulsar={tecla} />

      {clase === 'gasto' && (
        <>
          {titulo('¿En qué fue?', (
            <div className="metodos" role="group" aria-label="Método de pago">
              {METODOS.map((m) => <button key={m} type="button" aria-pressed={m === metodo} onClick={() => setMetodo(m)}>{m}</button>)}
            </div>
          ))}
          <SelectorCategoria valor={sugerida} alElegir={gasto} espera={!n} />
        </>
      )}
      {clase === 'ingreso' && <>{titulo('¿De dónde vino?')}<SelectorCategoria clase="ingreso" alElegir={ingreso} espera={!n} /></>}
      {clase === 'ahorro' && (fija ? (
        <button type="button" className="boton-primario" style={{ width: '100%', marginTop: 12 }} disabled={ocupado} onClick={() => void ahorro(fija.id)}>{sacar ? 'Sacar de' : 'Guardar en'} {fija.nombre}</button>
      ) : (
        <>
          {titulo(sacar ? '¿De qué meta?' : '¿Para qué meta?', (
            <div className="metodos" role="group" aria-label="Guardar o sacar">
              {[false, true].map((s) => <button key={String(s)} type="button" aria-pressed={s === sacar} onClick={() => { setSacar(s); setError(null) }}>{s ? 'Sacar' : 'Guardar'}</button>)}
            </div>
          ))}
          {destinosMeta.length ? <Destinos nombre="Meta" opciones={destinosMeta} alElegir={(id) => void ahorro(id)} espera={!n} /> : <p className="tenue">Todavía no has guardado dinero en ninguna meta.</p>}
        </>
      ))}
      {clase === 'deuda' && (
        <>
          {titulo('Deuda nueva')}
          <div className="fila-botones">
            <button type="button" className="boton-primario" onClick={() => abrir({ tipo: 'deuda', lado: 'pagar', monto })}>Yo debo</button>
            <button type="button" className="boton-suave" onClick={() => abrir({ tipo: 'deuda', lado: 'cobrar', monto })}>Me deben</button>
          </div>
          {abiertas.length > 0 && <>{titulo('O un abono')}<Destinos nombre="Abono" opciones={abiertas.map((d) => ({ clave: d.id, texto: `${d.lado === 'pagar' ? 'A' : 'De'} ${d.nombre}`, icono: d.lado === 'pagar' ? 'sube' : 'baja', color: d.lado === 'pagar' ? NARANJA : VERDE }))} alElegir={(id) => abrir({ tipo: 'abono', deuda: abiertas.find((d) => d.id === id)!, monto })} /></>}
        </>
      )}

      {(clase === 'gasto' || clase === 'ingreso') && (
        <div className="entre" style={{ marginTop: 6, flexWrap: 'wrap', gap: '0 8px' }}>
          <button type="button" className="boton-texto" onClick={() => abrir({ tipo: 'movimiento', clase, inicial: { monto, categoria: sugerida ?? (clase === 'gasto' ? 'Alimentación' : 'Salario'), metodo, descripcion: nombre, fecha } })}>Más opciones</button>
          {clase === 'ingreso' && <button type="button" className="boton-texto" onClick={() => abrir({ tipo: 'salario' })}>Es mi salario fijo</button>}
          {clase === 'gasto' && <button type="button" className="boton-texto" onClick={() => abrir({ tipo: 'pago', inicial: { monto, nombre } })}>Es un gasto fijo</button>}
          {clase === 'gasto' && <button type="button" className="boton-texto" aria-label="Escanear factura" onClick={() => abrir({ tipo: 'escanear' })}><span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}><Icono nombre="escanear" tamano={20} />Escanear</span></button>}
        </div>
      )}
    </Hoja>
  )
}
