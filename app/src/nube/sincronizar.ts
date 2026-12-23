import Dexie, { type EntityTable, type Table } from 'dexie'
import { bd } from '../datos/bd'
import { esquemaTablas } from '../datos/copias'
import type { Llave } from './cofre'

/**
 * Mantiene iguales el teléfono y la nube.
 *
 * El teléfono recuerda cómo estaba cada dato la última vez que coincidió con la nube ("lo acordado").
 * Comparando las tres versiones se sabe quién cambió qué:
 *   - cambió solo la nube      -> se baja
 *   - cambió solo el teléfono  -> se sube
 *   - cambiaron los dos        -> gana el teléfono, que es el último en llegar
 * Así no hace falta avisar de cada cambio desde el resto de la app, ni se puede olvidar ninguno.
 */
export interface Fila { tabla: string; id: string; datos: Record<string, unknown>; cambiado: string }
export interface Nube {
  /** Hasta PAGINA filas con cambios desde esa hora, de la más reciente a la más antigua. */
  leer(desde: string, salto: number): Promise<Fila[]>
  subir(filas: Omit<Fila, 'cambiado'>[]): Promise<void>
}
export const PAGINA = 500
const LOTE = 100
const BORRADO = { _borrado: true }
const COMIENZO = '1970-01-01T00:00:00Z'
/** Se vuelve a mirar un poco hacia atrás: otro teléfono pudo empezar a guardar antes y terminar después. */
const SOLAPE = 2 * 60_000

/** Tablas que viajan y su clave. El historial y los avisos ya mostrados son de cada teléfono. */
const CLAVES = { movimientos: 'id', metas: 'id', reglas: 'id', esperados: 'id', presupuestos: 'categoria', facturas: 'id', pagos: 'id', deudas: 'id', ajustes: 'clave' } as const
type NombreTabla = keyof typeof CLAVES
const NOMBRES = Object.keys(CLAVES) as NombreTabla[]
/** El PIN, la huella, ocultar montos y los recordatorios también son de cada teléfono. */
const AJUSTES_COMUNES = ['simbolo', 'umbrales', 'avisos', 'salarioAutomatico', 'ingresosAutomaticos']

const tabla = (n: NombreTabla) => bd.table(n) as Table<Record<string, unknown>, string>
export const tablasQueViajan = () => NOMBRES.map(tabla)

/** Base aparte: así la de tus cuentas no cambia de versión, y una copia de seguridad no se lleva esto. */
class BaseAcuerdos extends Dexie {
  acordado!: EntityTable<{ clave: string; texto: string }, 'clave'>
  datos!: EntityTable<{ clave: string; valor: string }, 'clave'>
  constructor() {
    super('finanzas-nube')
    this.version(1).stores({ acordado: 'clave', datos: 'clave' })
  }
}
export const acuerdos = new BaseAcuerdos()

/** Texto igual para datos iguales, aunque sus campos vengan en otro orden: la nube los reordena. */
export function canonico(v: unknown): string {
  if (Array.isArray(v)) return `[${v.map((x) => canonico(x ?? null)).join(',')}]`
  if (v && typeof v === 'object') {
    const o = v as Record<string, unknown>
    return `{${Object.keys(o).filter((k) => o[k] !== undefined).sort().map((k) => `${JSON.stringify(k)}:${canonico(o[k])}`).join(',')}}`
  }
  return JSON.stringify(v ?? null)
}
const TEXTO_BORRADO = canonico(BORRADO)
const unir = (t: string, id: string) => `${t}|${id}`
const separar = (clave: string) => [clave.slice(0, clave.indexOf('|')) as NombreTabla, clave.slice(clave.indexOf('|') + 1)] as const

/** Lo que llega de fuera se revisa igual que una copia de seguridad: un dato dañado no entra en la app. */
function valida(n: NombreTabla, id: string, datos: unknown): boolean {
  if (n === 'ajustes' && !AJUSTES_COMUNES.includes(id)) return false
  if (canonico(datos) === TEXTO_BORRADO) return true
  return esquemaTablas.shape[n].safeParse([datos]).success && String((datos as Record<string, unknown>)[CLAVES[n]]) === id
}

async function leerTelefono(): Promise<Map<string, string>> {
  const m = new Map<string, string>()
  await bd.transaction('r', tablasQueViajan(), async () => {
    for (const n of NOMBRES) for (const f of await tabla(n).toArray()) {
      const id = String(f[CLAVES[n]])
      if (n !== 'ajustes' || AJUSTES_COMUNES.includes(id)) m.set(unir(n, id), canonico(f))
    }
  })
  return m
}

async function leerNube(nube: Nube, desde: string): Promise<Fila[]> {
  const vistas = new Map<string, Fila>()
  // De más reciente a más antigua: si algo cambia mientras se lee, se repite una fila en vez de saltarse otra.
  for (let salto = 0; ; salto += PAGINA) {
    const pagina = await nube.leer(desde, salto)
    for (const f of pagina) if (!vistas.has(unir(f.tabla, f.id))) vistas.set(unir(f.tabla, f.id), f)
    if (pagina.length < PAGINA) return [...vistas.values()]
  }
}

/** Dos teléfonos pudieron anotar por separado lo mismo: el saldo inicial, un ingreso esperado o un gasto fijo. Queda el primero. */
async function quitarRepetidos(): Promise<void> {
  await bd.transaction('rw', bd.movimientos, async () => {
    const vistos = new Set<string>()
    const vivos = (await bd.movimientos.toArray()).filter((m) => !m.eliminado).sort((a, b) => a.creado.localeCompare(b.creado) || a.id.localeCompare(b.id))
    for (const m of vivos) {
      const que = m.tipo === 'apertura' ? 'apertura' : m.esperadoId ? `e:${m.esperadoId}` : m.pagoId ? `p:${m.pagoId}` : null
      if (!que) continue
      if (vistos.has(que)) await bd.movimientos.put({ ...m, eliminado: new Date().toISOString() })
      vistos.add(que)
    }
  })
}

/** Devuelve cuántas cosas bajaron y subieron. */
export async function sincronizar(nube: Nube): Promise<{ bajadas: number; subidas: number }> {
  let acordado = new Map((await acuerdos.acordado.toArray()).map((a) => [a.clave, a.texto]))
  let cursor = (await acuerdos.datos.get('cursor'))?.valor ?? COMIENZO

  // Si el teléfono apareció vacío, los datos se perdieron: no es que lo hayas borrado todo. Se baja otra vez.
  const algo = async () => (await Promise.all(NOMBRES.filter((n) => n !== 'ajustes').map((n) => tabla(n).count()))).some((x) => x > 0)
  if (acordado.size && !(await algo())) {
    await acuerdos.acordado.clear()
    await acuerdos.datos.delete('cursor')
    acordado = new Map(); cursor = COMIENZO
  }

  // 1. Bajar
  const desde = cursor === COMIENZO ? cursor : new Date(Date.parse(cursor) - SOLAPE).toISOString()
  const filas = await leerNube(nube, desde)
  const nuevos: { clave: string; texto: string }[] = []
  let bajadas = 0
  await bd.transaction('rw', tablasQueViajan(), async () => {
    for (const f of filas) {
      const n = f.tabla as NombreTabla
      if (!(n in CLAVES) || !valida(n, f.id, f.datos)) continue
      const clave = unir(n, f.id)
      const remoto = canonico(f.datos)
      const actual = await tabla(n).get(f.id)
      const local = actual ? canonico(actual) : TEXTO_BORRADO
      const antes = acordado.get(clave)
      if (remoto === antes) continue
      nuevos.push({ clave, texto: remoto })
      // Sin acuerdo previo manda la cuenta: es la primera vez que este teléfono ve ese dato.
      if (remoto === local || (antes !== undefined && local !== antes)) continue
      if (remoto === TEXTO_BORRADO) await tabla(n).delete(f.id)
      else await tabla(n).put(f.datos)
      bajadas++
    }
  })
  await acuerdos.transaction('rw', acuerdos.acordado, acuerdos.datos, async () => {
    await acuerdos.acordado.bulkPut(nuevos)
    const ultima = filas.map((f) => f.cambiado).reduce((a, b) => (Date.parse(b) > Date.parse(a) ? b : a), cursor)
    await acuerdos.datos.put({ clave: 'cursor', valor: ultima })
  })
  for (const x of nuevos) acordado.set(x.clave, x.texto)
  await quitarRepetidos()

  // 2. Subir
  const telefono = await leerTelefono()
  const cambios = [...telefono].filter(([clave, texto]) => acordado.get(clave) !== texto)
  for (const [clave, texto] of acordado) if (!telefono.has(clave) && texto !== TEXTO_BORRADO) cambios.push([clave, TEXTO_BORRADO])
  for (let i = 0; i < cambios.length; i += LOTE) {
    const lote = cambios.slice(i, i + LOTE)
    await nube.subir(lote.map(([clave, texto]) => { const [t, id] = separar(clave); return { tabla: t, id, datos: JSON.parse(texto) } }))
    // Se anota lo que se subió, no lo que hay ahora: si acabas de editarlo, el cambio saldrá en la próxima vuelta.
    await acuerdos.acordado.bulkPut(lote.map(([clave, texto]) => ({ clave, texto })))
  }
  return { bajadas, subidas: cambios.length }
}

export const duenio = async () => (await acuerdos.datos.get('duenio'))?.valor
export const ponerDuenio = (usuario: string) => acuerdos.datos.put({ clave: 'duenio', valor: usuario })

/** La llave se queda en el teléfono, junto a los mismos datos que abre. Así la app sincroniza sin pedirte la contraseña. */
export async function leerLlave(): Promise<Llave | null> {
  const fila = await acuerdos.datos.get('llave')
  return fila ? JSON.parse(fila.valor) : null
}
export async function ponerLlave(llave: Llave): Promise<void> {
  const antes = await leerLlave()
  await acuerdos.transaction('rw', acuerdos.acordado, acuerdos.datos, async () => {
    // Otra llave es otra copia: lo acordado con la anterior ya no cuenta.
    if (antes?.id !== llave.id) { await acuerdos.acordado.clear(); await acuerdos.datos.delete('cursor') }
    await acuerdos.datos.put({ clave: 'llave', valor: JSON.stringify(llave) })
  })
}
/** Olvida la cuenta. Los datos del teléfono se quedan. */
export const olvidarAcuerdos = () => acuerdos.transaction('rw', acuerdos.acordado, acuerdos.datos, async () => { await acuerdos.acordado.clear(); await acuerdos.datos.clear() })

/** Deja el teléfono como recién instalado, menos el PIN. */
export async function vaciarTelefono(): Promise<void> {
  await olvidarAcuerdos() // primero: así el vaciado nunca se confunde con borrar cosas de la cuenta
  await bd.transaction('rw', bd.tables, async () => {
    const bloqueo = await bd.ajustes.get('bloqueo')
    for (const t of bd.tables) await t.clear()
    if (bloqueo) await bd.ajustes.put(bloqueo)
  })
}
