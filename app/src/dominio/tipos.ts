import type { Centavos } from './dinero'
import type { Fecha, Mes } from './fechas'

/** Cuenta de donde sale y a donde entra el dinero de todos los días. */
export const PRINCIPAL = 'principal'

export const CATEGORIAS_GASTO = [
  'Alimentación', 'Transporte', 'Vivienda', 'Servicios', 'Entretenimiento',
  'Salud', 'Tecnología', 'Compras personales', 'Otros',
] as const
/** Cómo se lee en pantalla. Lo guardado conserva el nombre largo: así los datos anteriores siguen sirviendo. */
const CORTO: Record<string, string> = { Alimentación: 'Comida', Vivienda: 'Casa', Entretenimiento: 'Diversión', 'Compras personales': 'Compras', 'Trabajo independiente': 'Extra', Salario: 'Sueldo' }
export const nombreCategoria = (c = 'Otros') => CORTO[c] ?? c
export const CATEGORIAS_INGRESO = ['Salario', 'Trabajo independiente', 'Venta', 'Regalo', 'Otros'] as const
export const METODOS = ['Efectivo', 'Tarjeta'] as const
/** Hasta la 1.7 existía "Transferencia". Lo guardado no se toca: se lee como tarjeta. */
export const metodoActual = (m?: string | null) => (m === 'Transferencia' ? 'Tarjeta' : m || 'Efectivo')
export const TIPOS_GASTO = ['Variable', 'Fijo'] as const
export const FRECUENCIAS = ['Ocasional', 'Diario', 'Semanal', 'Quincenal', 'Mensual'] as const
export type Frecuencia = (typeof FRECUENCIAS)[number]
export type FrecuenciaFija = Exclude<Frecuencia, 'Ocasional'>

/**
 * Todo lo que mueve dinero es un Movimiento. El balance se calcula sumándolos.
 *  - apertura:      dinero que ya tenías al empezar. No es un ingreso.
 *  - ingreso:       entra desde fuera.
 *  - gasto:         sale hacia fuera.
 *  - transferencia: pasa entre tus cuentas (por ejemplo, a una meta). Ni ingreso ni gasto.
 *  - deuda:         dinero prestado o devuelto. Cambia lo que tienes, pero tampoco es ingreso ni gasto.
 */
export type TipoMovimiento = 'apertura' | 'ingreso' | 'gasto' | 'transferencia' | 'deuda'

export interface Producto { nombre: string; monto: Centavos }

export interface Movimiento {
  id: string
  tipo: TipoMovimiento
  monto: Centavos
  fecha: Fecha
  descripcion: string
  /** Cuenta de donde sale. Vacía si el dinero viene de fuera. */
  origen?: string
  /** Cuenta a donde entra. Vacía si el dinero sale de tus cuentas. */
  destino?: string
  categoria?: string
  frecuencia?: Frecuencia
  tipoGasto?: string
  metodo?: string
  notas?: string
  /** Lo que traía la factura. Suman el monto, con los impuestos como una línea más. */
  productos?: Producto[]
  /** Ingreso esperado del que salió este movimiento. */
  esperadoId?: string
  /** Factura de la que salió este movimiento. */
  facturaId?: string
  /** "pago:mes" del gasto fijo que cubre este gasto. */
  pagoId?: string
  deudaId?: string
  creado: string
  /** Con fecha aquí, el movimiento no cuenta, pero sigue en el historial. */
  eliminado?: string
}

export interface Meta {
  /** También es el identificador de su cuenta: ahorrar es transferir a esta cuenta. */
  id: string
  nombre: string
  objetivo: Centavos
  fechaLimite?: Fecha
  descripcion?: string
  /** Imagen reducida, guardada como texto (data URL). */
  imagen?: string
  creado: string
  eliminado?: string
}

export interface Regla {
  id: string
  descripcion: string
  monto: Centavos
  categoria: string
  frecuencia: FrecuenciaFija
  /** Solo si es diario: días en que se cobra, del 1 (lunes) al 7 (domingo). */
  dias?: number[]
  inicio: Fecha
  activa: boolean
}

export interface Esperado {
  /** "regla:fecha". Como la clave no puede repetirse, un pago no puede generarse dos veces. */
  id: string
  reglaId?: string
  fecha: Fecha
  descripcion: string
  monto: Centavos
  categoria: string
  frecuencia: Frecuencia
  estado: 'pendiente' | 'recibido' | 'omitido'
}

export interface PagoFijo {
  id: string
  nombre: string
  monto: Centavos
  /** Del 1 al 31. En los meses más cortos se usa el último día. */
  dia: number
  categoria: string
  metodo: string
  /** Primer mes en que cuenta. */
  desde: Mes
  creado: string
  eliminado?: string
}

export interface Deuda {
  id: string
  nombre: string
  nota?: string
  /** cobrar: me deben. pagar: debo. */
  lado: 'cobrar' | 'pagar'
  total: Centavos
  creado: string
  eliminado?: string
}

export interface Presupuesto {
  /** Nombre de la categoría, o GENERAL. */
  categoria: string
  limite: Centavos
}
export const GENERAL = 'General'

export interface Cambio {
  id?: number
  momento: string
  entidadId: string
  texto: string
  antes?: unknown
  despues?: unknown
}
