import { useCallback, useState, type ReactNode } from 'react'
import { Campo, Segmentos } from '../componentes/Controles'
import { AZUL, COLORES_META, GRIS, MORADO, ROSA, VERDE } from '../componentes/colores'
import { Hoja } from '../componentes/Hoja'
import { Icono } from '../componentes/Icono'
import { Destinos, SelectorCategoria, type Destino } from '../componentes/SelectorCategoria'
import { MontoGrande, pulsar, Teclado } from '../componentes/Teclado'
import { moverAhorro } from '../datos/metas'
import { crearMovimiento, eliminarMovimiento } from '../datos/movimientos'
import { saldo } from '../dominio/contabilidad'
import { leerMonto } from '../dominio/dinero'
import { METODOS, nombreCategoria } from '../dominio/tipos'
import { useApp, type HojaAbierta } from '../estado/contexto'

type Clase = 'gasto' | 'ingreso' | 'ahorro'
const ULTIMO = 'ultimo-metodo'
const metodoInicial = () => METODOS.find((m) => m === localStorage.getItem(ULTIMO)) ?? 'Efectivo'

const ORIGENES: Destino[] = ([['Salario', 'ingreso', VERDE], ['Trabajo independiente', 'mas', AZUL], ['Venta', 'alcanza', MORADO], ['Regalo', 'regalo', ROSA], ['Otros', 'Otros', GRIS]] as const)
  .map(([clave, icono, color]) => ({ clave, texto: nombreCategoria(clave), icono, color }))

/** Botón +: escribes el monto, tocas en qué fue y queda guardado. Si te equivocas, está Deshacer. */
export function HojaAgregar({ inicial }: { inicial: Extract<HojaAbierta, { tipo: 'agregar' }> }) {
  const { hoy, mes, verMes, metas, movimientos, disponible, libre, ajustes, $, $real, abrir, cerrar, ejecutar } = useApp()
  const [clase, setClase] = useState<Clase>(inicial.clase ?? 'gasto')
  const [monto, setMonto] = useState(inicial.monto ?? '')
  const [metodo, setMetodo] = useState<string>(metodoInicial)
  const [sacar, setSacar] = useState(!!inicial.sacar)
  const [detalles, setDetalles] = useState(false)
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
  // Nunca se guarda más de lo que falta para completar la meta.
  const pone = fija && !sacar ? Math.min(n, falta(fija)) : n

  /** Lo que se lee bajo el monto. */
  const pista = !n ? 'Escribe el monto'
    : clase !== 'ahorro' ? 'Ahora toca una opción y listo'
    : fija && sacar && n > guardado(fija.id) ? `Esta meta solo tiene ${$real(guardado(fija.id))}`
    : !sacar && pone > disponible ? `Solo tienes ${$real(Math.max(0, disponible))} disponibles`
    : !sacar && pone > libre ? `Ojo: te faltarían ${$real(pone - libre)} para tus pagos fijos`
    : fija && !sacar && n > falta(fija) ? `Solo faltan ${$real(falta(fija))}: guardarás eso`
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
    const cuanto = sacar ? n : Math.min(n, falta(meta))
    if (sacar && n > guardado(id)) return noPuede(`En ${meta.nombre} hay ${$real(guardado(id))}`)
    if (!sacar && cuanto > disponible) return noPuede(`Solo tienes ${$real(Math.max(0, disponible))} disponibles`)
    const completa = !sacar && cuanto === falta(meta)
    if (await guardar(() => moverAhorro(id, cuanto, sacar ? 'retirar' : 'aportar'), `${sacar ? 'Sacaste' : 'Guardaste'} ${$(cuanto)} ${sacar ? 'de' : 'en'} ${meta.nombre}.`) && completa) abrir({ tipo: 'fiesta', nombre: meta.nombre })
  }

  const visibles = metas.filter((m) => (sacar ? guardado(m.id) > 0 : falta(m) > 0))
  const destinosMeta: Destino[] = [
    ...visibles.map((m) => ({ clave: m.id, texto: m.nombre, icono: 'ahorros' as const, color: COLORES_META[metas.indexOf(m) % COLORES_META.length]! })),
    ...(sacar ? [] : [{ clave: 'nueva', texto: 'Nueva meta', icono: 'mas' as const, color: GRIS, accion: () => abrir({ tipo: 'meta' }) }]),
  ]
  const titulo = (texto: string, lado?: ReactNode) => <div className="entre" style={{ flexWrap: 'wrap', gap: '0 8px', margin: '8px 0 6px' }}><b style={{ whiteSpace: 'nowrap' }}>{texto}</b>{lado}</div>

  return (
    <Hoja titulo="Agregar" alCerrar={cerrar} cabeza={
      <Segmentos nombre="Qué registras" opciones={[['gasto', 'Gasto'], ['ingreso', 'Ingreso'], ['ahorro', 'Ahorro']]} activo={clase} alElegir={(c) => { setClase(c); setSacar(false); setError(null) }} />
    }>
      {/* La clave cambia con cada aviso para repetir el temblor. */}
      <div key={temblor} className={temblor ? 'tiembla' : ''}><MontoGrande simbolo={ajustes.simbolo} monto={monto} /></div>
      <p role={error ? 'alert' : 'status'} className={error ? 'mal' : 'tenue'} style={{ minHeight: 24, margin: '2px 0 8px', textAlign: 'center' }}>{error ?? pista}</p>
      {detalles && clase !== 'ahorro' && (
        <div className="dos" style={{ marginBottom: 10 }}>
          <Campo rotulo="Nombre"><input value={nombre} maxLength={80} placeholder="Opcional" onChange={(e) => setNombre(e.target.value)} /></Campo>
          <Campo rotulo="Fecha"><input type="date" required value={fecha} max={hoy} onChange={(e) => setFecha(e.target.value || hoy)} /></Campo>
        </div>
      )}
      <Teclado alPulsar={tecla} />

      {clase === 'gasto' && (
        <>
          {titulo('¿En qué fue?', (
            <div className="metodos" role="group" aria-label="Método de pago">
              {METODOS.map((m) => <button key={m} type="button" aria-label={m} aria-pressed={m === metodo} onClick={() => setMetodo(m)}>{m === 'Transferencia' ? 'Transf.' : m}</button>)}
            </div>
          ))}
          <SelectorCategoria valor={inicial.categoria} alElegir={gasto} espera={!n} />
        </>
      )}
      {clase === 'ingreso' && <>{titulo('¿De dónde vino?')}<Destinos nombre="De dónde viene" opciones={ORIGENES} alElegir={ingreso} espera={!n} /></>}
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

      {clase !== 'ahorro' && (
        <div className="entre" style={{ marginTop: 6 }}>
          {detalles
            ? <button type="button" className="boton-texto" onClick={() => abrir({ tipo: 'movimiento', clase, inicial: { monto, categoria: inicial.categoria ?? (clase === 'gasto' ? 'Alimentación' : 'Salario'), metodo, descripcion: nombre, fecha } })}>Más opciones</button>
            : <button type="button" className="boton-texto" onClick={() => setDetalles(true)}>Nombre y fecha</button>}
          {clase === 'ingreso' && <button type="button" className="boton-texto" onClick={() => abrir({ tipo: 'salario' })}>Es mi salario fijo</button>}
          {clase === 'gasto' && <button type="button" className="boton-texto" onClick={() => abrir({ tipo: 'escanear' })}><span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}><Icono nombre="escanear" tamano={20} />Escanear factura</span></button>}
        </div>
      )}
    </Hoja>
  )
}
