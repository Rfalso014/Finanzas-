import { ErrorContable } from '../dominio/contabilidad'
import { hoy, mesDe } from '../dominio/fechas'
import { alcanzados, estadoPresupuestos, type EstadoPresupuesto } from '../dominio/presupuestos'
import { leerAjuste } from './ajustes'
import { anotar, bd, enTransaccion } from './bd'

export function guardarPresupuesto(categoria: string, limite: number): Promise<void> {
  return enTransaccion(async () => {
    if (!Number.isSafeInteger(limite) || limite <= 0) throw new ErrorContable('Escribe un límite mayor que cero.')
    const antes = await bd.presupuestos.get(categoria)
    await bd.presupuestos.put({ categoria, limite })
    await anotar(`presupuesto:${categoria}`, `Límite de ${categoria} ${antes ? 'cambiado' : 'creado'}`, antes && { monto: antes.limite }, { monto: limite })
  })
}

export function quitarPresupuesto(categoria: string): Promise<void> {
  return enTransaccion(async () => {
    await bd.presupuestos.delete(categoria)
    await anotar(`presupuesto:${categoria}`, `Límite de ${categoria} eliminado`)
  })
}

export interface Alerta extends EstadoPresupuesto { umbral: number }

/**
 * Devuelve los avisos nuevos. Cada combinación categoría + mes + porcentaje se guarda,
 * así que el mismo aviso no se repite aunque registres más gastos.
 */
export function revisarAlertas(h = hoy()): Promise<Alerta[]> {
  return enTransaccion(async () => {
    if (!(await leerAjuste('avisos'))) return []
    const umbrales = await leerAjuste('umbrales')
    const mes = mesDe(h)
    const estados = estadoPresupuestos(await bd.presupuestos.toArray(), await bd.movimientos.toArray(), mes)
    const nuevas: Alerta[] = []
    for (const e of estados) {
      let avisado = false
      for (const umbral of alcanzados(e, umbrales)) {
        // El límite forma parte de la clave: si lo cambias, los avisos empiezan de nuevo.
        const id = `${e.categoria}:${mes}:${umbral}:${e.limite}`
        if (await bd.alertas.get(id)) { avisado = true; continue }
        await bd.alertas.add({ id, momento: new Date().toISOString() })
        // Si un gasto cruza 70 % y 85 % a la vez, solo se avisa del mayor.
        if (!avisado) nuevas.push({ ...e, umbral })
        avisado = true
      }
    }
    return nuevas
  })
}
