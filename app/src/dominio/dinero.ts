/**
 * El dinero siempre es un número ENTERO de centavos: RD$1,250.50 se guarda como 125050.
 * Los decimales de JavaScript no son exactos (0.1 + 0.2 da 0.30000000000000004); los enteros sí.
 */
export type Centavos = number

/** Más que esto es casi seguro un error al teclear: mil millones de pesos. */
export const MONTO_MAXIMO: Centavos = 100_000_000_000

/** Convierte lo que se escribe ("1,250.5") en centavos. Devuelve null si no es un monto válido. */
export function leerMonto(texto: string): Centavos | null {
  const limpio = texto.replace(/[\s,]/g, '')
  const partes = /^(\d{1,10})(?:\.(\d{0,2}))?$/.exec(limpio)
  if (!partes) return null
  // Se arma con enteros, sin multiplicar decimales por 100.
  const centavos = Number(partes[1]) * 100 + Number((partes[2] ?? '').padEnd(2, '0'))
  return centavos <= MONTO_MAXIMO ? centavos : null
}

/** 2047500 -> "RD$20,475". Solo muestra los centavos cuando existen. */
export function formatear(centavos: Centavos, simbolo: string): string {
  const absoluto = Math.abs(centavos)
  const pesos = Math.floor(absoluto / 100).toLocaleString('en-US')
  const resto = absoluto % 100
  return `${centavos < 0 ? '−' : ''}${simbolo}${pesos}${resto ? '.' + String(resto).padStart(2, '0') : ''}`
}

/** Para rellenar un campo al editar: 125050 -> "1250.50". */
export function aTexto(centavos: Centavos): string {
  const resto = centavos % 100
  return `${Math.floor(centavos / 100)}${resto ? '.' + String(resto).padStart(2, '0') : ''}`
}

/** Porcentaje entero. Sin total no hay porcentaje: devuelve null en lugar de inventar un 0. */
export function porcentaje(parte: number, total: number): number | null {
  return total > 0 ? Math.round((parte / total) * 100) : null
}
