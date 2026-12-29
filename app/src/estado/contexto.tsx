import { useLiveQuery } from 'dexie-react-hooks'
import { createContext, use, useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { leerAjustes, type Ajustes } from '../datos/ajustes'
import { bd } from '../datos/bd'
import { eliminarMovimiento } from '../datos/movimientos'
import { revisarAlertas } from '../datos/presupuestos'
import { generarEsperados, sumarLlegados } from '../datos/recurrentes'
import { categoriasGasto, categoriasIngreso } from '../dominio/categorias'
import { ErrorContable, saldo } from '../dominio/contabilidad'
import { formatear } from '../dominio/dinero'
import type { Factura } from '../dominio/factura'
import { hoy as fechaHoy, mesDe, type Fecha, type Mes } from '../dominio/fechas'
import { puedesGastar } from '../dominio/plan'
import type { Recibo } from '../dominio/recibo'
import { metodoActual, nombreCategoria, PRINCIPAL, type Deuda, type Esperado, type Meta, type Movimiento, type PagoFijo, type Presupuesto, type Regla } from '../dominio/tipos'

/** Qué panel está abierto y con qué datos. */
export type HojaAbierta =
  | { tipo: 'agregar'; clase?: 'gasto' | 'ingreso' | 'ahorro' | 'deuda'; monto?: string; categoria?: string; metaId?: string; sacar?: boolean }
  | { tipo: 'movimiento'; clase: 'gasto' | 'ingreso'; editar?: Movimiento; inicial?: { monto: string; categoria: string; metodo?: string; descripcion?: string; fecha?: Fecha } }
  | { tipo: 'detalle'; id: string }
  | { tipo: 'esperado'; id: string }
  | { tipo: 'regla'; regla: Regla }
  | { tipo: 'salario'; regla?: Regla }
  | { tipo: 'meta'; meta?: Meta; inicial?: { nombre: string; objetivo: string } }
  | { tipo: 'fiesta'; metaId: string; primera?: boolean }
  | { tipo: 'pago'; pago?: PagoFijo }
  | { tipo: 'deuda'; lado: Deuda['lado']; deuda?: Deuda; monto?: string }
  | { tipo: 'abono'; deuda: Deuda; monto?: string }
  | { tipo: 'limite'; categoria?: string }
  | { tipo: 'saldo' }
  | { tipo: 'escanear'; /** Partes de arriba de una factura larga. */ fotos?: Blob[] }
  | { tipo: 'recibo'; recibo: Recibo; fotos: Blob[] }
  | { tipo: 'factura'; id: string }
  | { tipo: 'pin' }
  | { tipo: 'guardarCopia' }
  | { tipo: 'restaurar' }
  | { tipo: 'instalar' }

interface Mensaje { texto: string; deshacer?: () => Promise<unknown> }

interface Contexto {
  /** Movimientos que cuentan, del más reciente al más antiguo. */
  movimientos: Movimiento[]
  metas: Meta[]
  reglas: Regla[]
  esperados: Esperado[]
  presupuestos: Presupuesto[]
  facturas: Factura[]
  pagos: PagoFijo[]
  deudas: Deuda[]
  /** Las de la app más las que has inventado. */
  categorias: string[]
  origenes: string[]
  ajustes: Ajustes
  hoy: Fecha
  mes: Mes
  /** Mes que se está mirando en Gastos y Lista. */
  mesVisto: Mes
  verMes: (m: Mes) => void
  disponible: number
  /** Disponible menos los gastos fijos que faltan este mes. */
  libre: number
  /** Escribe un monto. Respeta la opción de ocultar montos. */
  $: (centavos: number) => string
  /** Igual, pero siempre visible: para formularios. */
  $real: (centavos: number) => string
  hoja: HojaAbierta | null
  abrir: (h: HojaAbierta) => void
  cerrar: () => void
  mensaje: Mensaje | null
  avisar: (m: Mensaje | null) => void
  /** Ejecuta un cambio, cierra la hoja y avisa. Devuelve el texto del error, o null si salió bien. */
  ejecutar: <T>(tarea: () => Promise<T>, texto: string, deshacer?: (resultado: T) => Promise<unknown>) => Promise<string | null>
}

const ContextoApp = createContext<Contexto | null>(null)
export function useApp(): Contexto {
  const c = use(ContextoApp)
  if (!c) throw new Error('useApp solo funciona dentro de <Datos>')
  return c
}

export function Datos({ children }: { children: ReactNode }) {
  const [hoy, setHoy] = useState(fechaHoy)
  const [mesVisto, verMes] = useState(() => mesDe(fechaHoy()))
  const [hoja, setHoja] = useState<HojaAbierta | null>(null)
  const [mensaje, setMensaje] = useState<Mensaje | null>(null)

  // useLiveQuery repite la lectura cada vez que cambian esas tablas: la pantalla siempre está al día.
  const datos = useLiveQuery(async () => {
    const [movimientos, metas, reglas, esperados, presupuestos, facturas, pagos, deudas, ajustes] = await Promise.all([
      bd.movimientos.toArray(), bd.metas.toArray(), bd.reglas.toArray(), bd.esperados.toArray(),
      bd.presupuestos.toArray(), bd.facturas.toArray(), bd.pagos.toArray(), bd.deudas.toArray(), leerAjustes(),
    ])
    const vivos = movimientos.filter((m) => !m.eliminado).map((m) => (m.metodo ? { ...m, metodo: metodoActual(m.metodo) } : m))
    const fijos = pagos.filter((p) => !p.eliminado).map((p) => ({ ...p, metodo: metodoActual(p.metodo) }))
    return {
      categorias: categoriasGasto(vivos, presupuestos, fijos),
      origenes: categoriasIngreso(vivos, [...reglas.filter((r) => r.activa), ...esperados.filter((e) => e.estado === 'pendiente')]),
      movimientos: vivos.sort((a, b) => b.fecha.localeCompare(a.fecha) || b.creado.localeCompare(a.creado)),
      metas: metas.filter((m) => !m.eliminado).sort((a, b) => a.creado.localeCompare(b.creado)),
      reglas: reglas.filter((r) => r.activa),
      esperados: esperados.sort((a, b) => a.fecha.localeCompare(b.fecha)),
      pagos: fijos,
      deudas: deudas.filter((d) => !d.eliminado).sort((a, b) => b.creado.localeCompare(a.creado)),
      presupuestos, facturas, ajustes,
    }
  }, [])

  // Si la app queda abierta y pasa la medianoche, la fecha se actualiza al volver a ella.
  useEffect(() => {
    // Solo al volver, no al salir: si no, el aviso de un cobro saldría cuando ya nadie mira.
    const revisar = () => { if (document.visibilityState === 'visible') setHoy(fechaHoy()) }
    document.addEventListener('visibilitychange', revisar)
    return () => document.removeEventListener('visibilitychange', revisar)
  }, [])

  // Cada día nuevo se preparan los próximos cobros y se suma el salario que ya tocaba.
  const salario = datos?.ajustes.salarioAutomatico, otros = datos?.ajustes.ingresosAutomaticos
  useEffect(() => {
    if (salario === undefined || otros === undefined) return
    const ponerAlDia = async () => {
      await generarEsperados(hoy)
      const { ids, total, nombre } = await sumarLlegados({ salario, otros }, hoy)
      if (!ids.length) return
      const { ocultarMontos, simbolo } = await leerAjustes()
      const monto = ocultarMontos ? '' : `: ${formatear(total, simbolo)}`
      setMensaje({
        texto: ids.length === 1 ? `Llegó ${nombre}${monto}` : `Llegaron ${ids.length} cobros${monto}`,
        deshacer: async () => { for (const id of ids) await eliminarMovimiento(id) },
      })
    }
    ponerAlDia().catch(console.error)
  }, [hoy, salario, otros])

  useEffect(() => {
    if (!mensaje) return
    const t = setTimeout(() => setMensaje(null), 7000)
    return () => clearTimeout(t)
  }, [mensaje])

  const cerrar = useCallback(() => setHoja(null), [])

  const valor = useMemo<Contexto | null>(() => {
    if (!datos) return null
    const $real = (n: number) => formatear(n, datos.ajustes.simbolo)
    const $ = datos.ajustes.ocultarMontos ? () => `${datos.ajustes.simbolo}•••••` : $real
    return {
      ...datos, hoy, mes: mesDe(hoy), mesVisto, verMes, libre: puedesGastar(datos.movimientos, datos.pagos, mesDe(hoy)), disponible: saldo(datos.movimientos, PRINCIPAL), $, $real,
      hoja, mensaje, cerrar, avisar: setMensaje,
      abrir: (h) => { setMensaje(null); setHoja(h) },
      ejecutar: async (tarea, texto, deshacer) => {
        try {
          const resultado = await tarea()
          const alertas = await revisarAlertas()
          const extra = alertas.map((a) => (a.restante < 0 ? ` Pasaste el límite de ${nombreCategoria(a.categoria)}.` : ` ${nombreCategoria(a.categoria)} llegó al ${a.umbral}% del límite.`)).join('')
          setHoja(null)
          setMensaje({ texto: texto + extra, ...(deshacer && { deshacer: () => deshacer(resultado) }) })
          return null
        } catch (e) {
          if (e instanceof ErrorContable) return e.message
          console.error(e)
          return 'No se pudo guardar. Revisa que el teléfono tenga espacio libre.'
        }
      },
    }
  }, [datos, hoy, mesVisto, hoja, mensaje, cerrar])

  if (!valor) return null // dura milésimas de segundo: la base está en el propio teléfono
  return <ContextoApp value={valor}>{children}</ContextoApp>
}
