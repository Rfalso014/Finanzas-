import { hoy } from '../dominio/fechas'
import { nombreCategoria } from '../dominio/tipos'
import { enTransaccion } from './bd'
import { moverAhorro } from './metas'
import { crearMovimiento, eliminarMovimiento } from './movimientos'

/** Una línea impresa en el ticket. 'destino' es la categoría, o la meta si es un ahorro. */
export interface Linea { id: number; destino: string; nombre: string; monto: number }

export type Ticket =
  | { clase: 'gasto'; lineas: Linea[]; fecha: string; metodo: string }
  | { clase: 'ingreso'; lineas: Linea[]; fecha: string }
  | { clase: 'ahorro'; lineas: Linea[]; sacar: boolean }

/** Guarda el ticket entero. Si una línea falla no se guarda ninguna: nunca queda un ticket a medias. */
export function anotarTicket(t: Ticket): Promise<string[]> {
  return enTransaccion(async () => {
    const ids: string[] = []
    for (const { destino, nombre, monto } of t.lineas) {
      if (t.clase === 'ahorro') { ids.push(await moverAhorro(destino, monto, t.sacar ? 'retirar' : 'aportar')); continue }
      const comun = { monto, fecha: t.fecha || hoy(), descripcion: nombre.trim() || nombreCategoria(destino), categoria: destino }
      ids.push(await crearMovimiento(t.clase === 'gasto' ? { ...comun, tipo: 'gasto', tipoGasto: 'Variable', metodo: t.metodo } : { ...comun, tipo: 'ingreso', frecuencia: 'Ocasional' }))
    }
    return ids
  })
}

/** Deshacer también es todo o nada. */
export const borrarTicket = (ids: string[]) => enTransaccion(async () => { for (const id of ids) await eliminarMovimiento(id) })
