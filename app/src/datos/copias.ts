import { z } from 'zod'
import { ErrorContable } from '../dominio/contabilidad'
import { esFecha } from '../dominio/fechas'
import { esquemaFactura } from '../dominio/factura'
import { guardarAjuste } from './ajustes'
import { bd, enTransaccion } from './bd'
import { aBase64, aleatorio, deBase64, derivarClave } from './cifrado'

const VUELTAS = 600_000
const id = z.string().min(1).max(200)
const fecha = z.string().refine(esFecha)
const monto = z.number().int().positive()
const suelto = z.looseObject({})

/** Se revisa todo antes de tocar la base: una copia dañada no puede borrar tus datos actuales. */
export const esquemaTablas = z.object({
  movimientos: z.array(z.looseObject({ id, tipo: z.enum(['apertura', 'ingreso', 'gasto', 'transferencia', 'deuda']), monto, fecha, descripcion: z.string() })),
  metas: z.array(z.looseObject({ id, nombre: z.string(), objetivo: monto })),
  reglas: z.array(z.looseObject({ id, monto, inicio: fecha })),
  esperados: z.array(z.looseObject({ id, monto, fecha, estado: z.enum(['pendiente', 'recibido', 'omitido']) })),
  presupuestos: z.array(z.object({ categoria: z.string(), limite: monto })),
  alertas: z.array(z.looseObject({ id })),
  facturas: z.array(z.intersection(esquemaFactura, z.looseObject({ estado: z.enum(['pendiente', 'registrada', 'descartada']), recibida: z.string() }))),
  historial: z.array(suelto),
  ajustes: z.array(z.object({ clave: z.string(), valor: z.unknown() })),
  // Las copias hechas antes de la app 1.2 no traen estas tablas: se restauran vacías.
  pagos: z.array(z.looseObject({ id, nombre: z.string(), monto, dia: z.number().int().min(1).max(31), categoria: z.string(), metodo: z.string(), desde: z.string() })).default([]),
  deudas: z.array(z.looseObject({ id, nombre: z.string(), lado: z.enum(['cobrar', 'pagar']), total: monto })).default([]),
})

const esquemaArchivo = z.object({
  formato: z.literal('finanzas-copia'),
  version: z.literal(1),
  creada: z.string(),
  sal: z.string(),
  iv: z.string(),
  vueltas: z.number().int().min(100_000).max(5_000_000),
  datos: z.string(),
})

export async function crearCopia(contrasena: string): Promise<string> {
  if (contrasena.length < 8) throw new ErrorContable('Usa una contraseña de al menos 8 caracteres.')
  // Una transacción de lectura garantiza que todas las tablas son del mismo instante.
  const tablas = await bd.transaction('r', bd.tables, async () => {
    const r: Record<string, unknown[]> = {}
    for (const t of bd.tables) r[t.name] = await t.toArray()
    return r
  })
  // El PIN y la huella pertenecen a este teléfono: no viajan en la copia.
  tablas.ajustes = (tablas.ajustes as { clave: string }[]).filter((a) => a.clave !== 'bloqueo')

  const sal = aleatorio(16)
  const iv = aleatorio(12)
  const clave = await derivarClave(contrasena, sal, VUELTAS)
  const cifrado = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, clave, new TextEncoder().encode(JSON.stringify(tablas)))
  const creada = new Date().toISOString()
  return JSON.stringify({ formato: 'finanzas-copia', version: 1, creada, sal: aBase64(sal), iv: aBase64(iv), vueltas: VUELTAS, datos: aBase64(new Uint8Array(cifrado)) })
}

/** Descifra y revisa la copia, sin guardar nada todavía. */
export async function abrirCopia(contenido: string, contrasena: string) {
  let archivo
  try {
    archivo = esquemaArchivo.parse(JSON.parse(contenido))
  } catch {
    throw new ErrorContable('Este archivo no es una copia de la app.')
  }
  let plano: ArrayBuffer
  try {
    const clave = await derivarClave(contrasena, deBase64(archivo.sal), archivo.vueltas)
    // AES-GCM también detecta cambios: si alguien alteró el archivo, esto falla.
    plano = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: deBase64(archivo.iv) }, clave, deBase64(archivo.datos))
  } catch {
    throw new ErrorContable('La contraseña no es correcta o el archivo está dañado.')
  }
  const tablas = esquemaTablas.safeParse(JSON.parse(new TextDecoder().decode(plano)))
  if (!tablas.success) throw new ErrorContable('La copia está incompleta. No se cambió nada.')
  return { creada: archivo.creada, movimientos: tablas.data.movimientos.length, tablas: tablas.data }
}

/** Sustituye todo por la copia. Si algo falla a mitad, la transacción deja los datos como estaban. */
export function aplicarCopia(copia: Awaited<ReturnType<typeof abrirCopia>>): Promise<void> {
  return enTransaccion(async () => {
    const bloqueo = await bd.ajustes.get('bloqueo')
    for (const tabla of bd.tables) {
      await tabla.clear()
      await tabla.bulkAdd(copia.tablas[tabla.name as keyof typeof copia.tablas] as never[])
    }
    await bd.ajustes.delete('bloqueo')
    if (bloqueo) await bd.ajustes.put(bloqueo)
    await guardarAjuste('ultimaCopia', copia.creada)
  })
}
