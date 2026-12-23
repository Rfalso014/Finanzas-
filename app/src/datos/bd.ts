import Dexie, { type EntityTable, type Table } from 'dexie'
import type { Factura } from '../dominio/factura'
import type { Cambio, Deuda, Esperado, Meta, Movimiento, PagoFijo, Presupuesto, Regla } from '../dominio/tipos'

export interface Ajuste { clave: string; valor: unknown }
export interface AlertaEnviada { id: string; momento: string }

/**
 * La base vive en IndexedDB, dentro del navegador del teléfono.
 * En stores() solo se declaran la clave (primera palabra) y los campos por los que se busca.
 *
 * Si algún día cambia la estructura: NO modifiques las versiones que ya existen. Añade otra (con upgrade() si hace falta),
 * para que los datos ya guardados se conviertan en lugar de perderse.
 */
export class BaseDatos extends Dexie {
  movimientos!: EntityTable<Movimiento, 'id'>
  metas!: EntityTable<Meta, 'id'>
  reglas!: EntityTable<Regla, 'id'>
  esperados!: EntityTable<Esperado, 'id'>
  presupuestos!: EntityTable<Presupuesto, 'categoria'>
  alertas!: EntityTable<AlertaEnviada, 'id'>
  facturas!: EntityTable<Factura, 'id'>
  historial!: Table<Cambio, number>
  ajustes!: EntityTable<Ajuste, 'clave'>
  pagos!: EntityTable<PagoFijo, 'id'>
  deudas!: EntityTable<Deuda, 'id'>

  constructor(nombre = 'finanzas') {
    super(nombre)
    this.version(1).stores({
      movimientos: 'id, fecha, esperadoId, facturaId',
      metas: 'id',
      reglas: 'id',
      esperados: 'id, reglaId, estado',
      presupuestos: 'categoria',
      alertas: 'id',
      facturas: 'id, estado',
      historial: '++id, entidadId',
      ajustes: 'clave',
    })
    // App 1.2: solo añade tablas. Lo que ya estaba guardado no se toca.
    this.version(2).stores({ pagos: 'id', deudas: 'id' })
  }
}

export const bd = new BaseDatos()

/** Un cambio y su nota en el historial van juntos: se guardan los dos o ninguno. */
export function enTransaccion<T>(tarea: () => Promise<T>): Promise<T> {
  return bd.transaction('rw', bd.tables, tarea)
}

export async function anotar(entidadId: string, texto: string, antes?: unknown, despues?: unknown): Promise<void> {
  await bd.historial.add({ momento: new Date().toISOString(), entidadId, texto, antes, despues })
}
