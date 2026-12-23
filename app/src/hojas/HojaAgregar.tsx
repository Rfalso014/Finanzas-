import { useCallback, useState } from 'react'
import { Chips, Segmentos } from '../componentes/Controles'
import { Hoja } from '../componentes/Hoja'
import { Icono } from '../componentes/Icono'
import { SelectorCategoria } from '../componentes/SelectorCategoria'
import { pulsar, Teclado, verMonto } from '../componentes/Teclado'
import { moverAhorro } from '../datos/metas'
import { crearMovimiento, eliminarMovimiento } from '../datos/movimientos'
import { saldo } from '../dominio/contabilidad'
import { leerMonto } from '../dominio/dinero'
import { CATEGORIAS_INGRESO, METODOS } from '../dominio/tipos'
import { useApp, type HojaAbierta } from '../estado/contexto'

type Clase = 'gasto' | 'ingreso' | 'ahorro'
const ULTIMO = 'ultimo-metodo'
const metodoInicial = () => METODOS.find((m) => m === localStorage.getItem(ULTIMO)) ?? 'Efectivo'

/** Botón +: registrar en pocos toques. Lo menos frecuente (fecha, notas...) está en "Más detalles". */
export function HojaAgregar({ inicial }: { inicial: Extract<HojaAbierta, { tipo: 'agregar' }> }) {
  const { hoy, mes, verMes, metas, movimientos, disponible, libre, ajustes, $, $real, abrir, cerrar, ejecutar } = useApp()
  const [clase, setClase] = useState<Clase>(inicial.clase ?? 'gasto')
  const [monto, setMonto] = useState(inicial.monto ?? '')
  const [categoria, setCategoria] = useState(inicial.categoria ?? 'Alimentación')
  const [entrada, setEntrada] = useState<string>('Salario')
  const [metodo, setMetodo] = useState<string>(metodoInicial)
  const [metaId, setMetaId] = useState(inicial.metaId ?? metas.find((m) => saldo(movimientos, m.id) < m.objetivo)?.id ?? metas[0]?.id)
  const [sacar, setSacar] = useState(!!inicial.sacar)
  const [error, setError] = useState<string | null>(null)
  const [ocupado, setOcupado] = useState(false)
  const tecla = useCallback((t: string) => { setError(null); setMonto((m) => pulsar(m, t)) }, [])

  const n = leerMonto(monto) ?? 0
  const meta = metas.find((m) => m.id === metaId)
  const guardado = meta ? saldo(movimientos, meta.id) : 0
  const falta = meta ? Math.max(0, meta.objetivo - guardado) : 0
  const pone = sacar ? n : Math.min(n, falta) // nunca se guarda más de lo que falta

  /** Qué pasará con el ahorro, y si se puede. */
  const nota = !meta ? '' : sacar
    ? n > guardado ? `Esta meta solo tiene ${$real(guardado)}` : `Tienes ${$real(guardado)} en esta meta`
    : falta === 0 ? 'Esta meta ya está completa'
    : pone > disponible ? `Solo tienes ${$real(Math.max(0, disponible))} disponibles`
    : pone > libre ? `Ojo: te faltarían ${$real(pone - libre)} para tus pagos fijos`
    : n > falta ? `Solo faltan ${$real(falta)}: guardarás eso` : `Faltan ${$real(falta)} para completarla`
  const puede = clase !== 'ahorro' ? n > 0 : !!meta && n > 0 && (sacar ? n <= guardado : falta > 0 && pone <= disponible)
  const texto = n === 0 ? 'Escribe un monto' : clase === 'gasto' ? 'Guardar gasto' : clase === 'ingreso' ? 'Guardar ingreso' : `${sacar ? 'Sacar' : 'Guardar'} ${$real(pone)}`

  const guardar = async () => {
    if (ocupado || !puede) return
    setOcupado(true)
    let fallo: string | null
    if (clase === 'gasto') {
      localStorage.setItem(ULTIMO, metodo)
      fallo = await ejecutar(() => crearMovimiento({ tipo: 'gasto', monto: n, fecha: hoy, descripcion: categoria, categoria, tipoGasto: 'Variable', metodo }), `Gasto de ${$(n)} guardado.`, eliminarMovimiento)
    } else if (clase === 'ingreso') {
      fallo = await ejecutar(() => crearMovimiento({ tipo: 'ingreso', monto: n, fecha: hoy, descripcion: entrada, categoria: entrada, frecuencia: 'Ocasional' }), `Ingreso de ${$(n)} guardado.`, eliminarMovimiento)
    } else {
      fallo = await ejecutar(() => moverAhorro(meta!.id, pone, sacar ? 'retirar' : 'aportar'), `${sacar ? 'Sacaste' : 'Guardaste'} ${$(pone)} ${sacar ? 'de' : 'en'} ${meta!.nombre}.`, eliminarMovimiento)
      if (!fallo && !sacar && pone === falta) return abrir({ tipo: 'fiesta', nombre: meta!.nombre })
    }
    if (fallo) { setError(fallo); setOcupado(false) } else verMes(mes)
  }

  return (
    <Hoja titulo="Agregar" alCerrar={cerrar}>
      <div className="pila">
        <Segmentos fijo nombre="Qué registras" opciones={[['gasto', 'Gasto'], ['ingreso', 'Ingreso'], ['ahorro', 'Ahorro']]} activo={clase} alElegir={(c) => { setClase(c); setSacar(false); setError(null) }} />
        {clase === 'ahorro' && !meta ? (
          <>
            <p style={{ padding: '20px 10px', textAlign: 'center' }}>Primero crea una meta: un viaje, un teléfono, una emergencia…</p>
            <button type="button" className="boton-primario" onClick={() => abrir({ tipo: 'meta' })}>Nueva meta</button>
          </>
        ) : (
          <>
            <output aria-live="polite" data-monto style={{ textAlign: 'center', fontSize: monto.length > 8 ? '2.25rem' : '3rem', lineHeight: 1.15, fontWeight: 800, letterSpacing: '-0.04em' }}>{ajustes.simbolo}{verMonto(monto)}</output>
            {clase === 'gasto' && (
              <>
                <SelectorCategoria valor={categoria} alElegir={setCategoria} />
                <Segmentos fijo nombre="Método de pago" opciones={METODOS.map((m) => [m, m] as const)} activo={metodo as (typeof METODOS)[number]} alElegir={setMetodo} />
              </>
            )}
            {clase === 'ingreso' && <Chips nombre="De dónde viene" opciones={CATEGORIAS_INGRESO} activos={[entrada as never]} alElegir={setEntrada} />}
            {clase === 'ahorro' && (
              <>
                <div className="chips deslizable" role="group" aria-label="Meta">
                  {metas.map((m) => <button key={m.id} type="button" className="chip" aria-pressed={m.id === meta?.id} onClick={() => setMetaId(m.id)}>{m.nombre}</button>)}
                  <button type="button" className="chip" onClick={() => abrir({ tipo: 'meta' })}>+ Nueva meta</button>
                </div>
                <Segmentos fijo nombre="Guardar o sacar" opciones={[['guardar', 'Guardar'], ['sacar', 'Sacar']]} activo={sacar ? 'sacar' : 'guardar'} alElegir={(v) => setSacar(v === 'sacar')} />
                <p className="tenue" role="status" style={{ textAlign: 'center' }}>{nota}</p>
              </>
            )}
            <Teclado alPulsar={tecla} />
            {error && <p className="error" role="alert">{error}</p>}
            <button type="button" className="boton-primario" style={{ minHeight: 56, fontSize: '1.0625rem' }} disabled={!puede || ocupado} onClick={() => void guardar()}>{texto}</button>
            {clase !== 'ahorro' && (
              <div className="fila-botones" style={{ margin: '-6px 0 -10px' }}>
                <button type="button" className="boton-texto" onClick={() => abrir({ tipo: 'movimiento', clase, inicial: { monto, categoria: clase === 'gasto' ? categoria : entrada, metodo } })}><span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}><Icono nombre="detalles" tamano={20} />Más detalles</span></button>
                {clase === 'gasto' && <button type="button" className="boton-texto" onClick={() => abrir({ tipo: 'escanear' })}><span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}><Icono nombre="escanear" tamano={20} />Escanear factura</span></button>}
              </div>
            )}
          </>
        )}
      </div>
    </Hoja>
  )
}
