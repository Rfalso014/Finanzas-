import { bd } from './bd'

export interface Bloqueo {
  sal: string
  resumen: string
  /** Identificador de la huella registrada, si existe. */
  huella?: string
}

export interface Ajustes {
  simbolo: string
  umbrales: number[]
  avisos: boolean
  /** Notificaciones del teléfono antes de cada gasto fijo. */
  avisosPagos: boolean
  /** El salario se suma solo el día de cobro. */
  salarioAutomatico: boolean
  /** Lo mismo para los demás ingresos que esperas. */
  ingresosAutomaticos: boolean
  ocultarMontos: boolean
  ultimaCopia: string | null
  bloqueo: Bloqueo | null
}

export const PREDETERMINADOS: Ajustes = {
  simbolo: 'RD$',
  umbrales: [70, 85, 100],
  avisos: true,
  avisosPagos: true,
  salarioAutomatico: true,
  ingresosAutomaticos: false,
  ocultarMontos: false,
  ultimaCopia: null,
  bloqueo: null,
}

export async function leerAjuste<K extends keyof Ajustes>(clave: K): Promise<Ajustes[K]> {
  const fila = await bd.ajustes.get(clave)
  return fila ? (fila.valor as Ajustes[K]) : PREDETERMINADOS[clave]
}

export async function guardarAjuste<K extends keyof Ajustes>(clave: K, valor: Ajustes[K]): Promise<void> {
  await bd.ajustes.put({ clave, valor })
}

export async function leerAjustes(): Promise<Ajustes> {
  return { ...PREDETERMINADOS, ...Object.fromEntries((await bd.ajustes.toArray()).map((a) => [a.clave, a.valor])) }
}
