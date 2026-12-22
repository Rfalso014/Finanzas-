import { ErrorContable } from '../dominio/contabilidad'
import { MONTO_MAXIMO } from '../dominio/dinero'
import { diasEntre, esFecha, finDeMes, hoy, mesDe, sumarMeses, type Fecha } from '../dominio/fechas'
import { fechasDePago } from '../dominio/recurrencia'
import { PRINCIPAL, type Esperado, type Regla } from '../dominio/tipos'
import { anotar, bd, enTransaccion } from './bd'
import { insertar } from './movimientos'

/** Se preparan los pagos hasta el final del mes próximo. */
const horizonte = (h: Fecha) => finDeMes(sumarMeses(mesDe(h), 1))

/**
 * Crea los pagos que falten. Se puede llamar mil veces: la clave "regla:fecha"
 * hace imposible que un mismo pago se cree dos veces.
 */
export function generarEsperados(h = hoy()): Promise<void> {
  return enTransaccion(async () => {
    for (const r of await bd.reglas.toArray()) {
      if (!r.activa) continue
      for (const fecha of fechasDePago(r, horizonte(h))) {
        const id = `${r.id}:${fecha}`
        if (await bd.esperados.get(id)) continue
        const { descripcion, monto, categoria, frecuencia } = r
        await bd.esperados.add({ id, reglaId: r.id, fecha, descripcion, monto, categoria, frecuencia, estado: 'pendiente' })
      }
    }
  })
}

export type DatosRegla = Omit<Regla, 'id' | 'activa'>

function validarRegla(d: DatosRegla): void {
  if (!Number.isSafeInteger(d.monto) || d.monto <= 0 || d.monto > MONTO_MAXIMO) throw new ErrorContable('Escribe un monto mayor que cero.')
  if (!d.descripcion.trim()) throw new ErrorContable('Escribe una descripción.')
  if (!esFecha(d.inicio)) throw new ErrorContable('La fecha no es válida.')
  if (Math.abs(diasEntre(d.inicio, hoy())) > 366) throw new ErrorContable('El primer pago debe estar a menos de un año.')
}

/** Si la primera fecha ya llegó, ese pago se da por recibido: es lo que estás registrando. */
export function crearRegla(d: DatosRegla): Promise<string> {
  return enTransaccion(async () => {
    validarRegla(d)
    const regla: Regla = { ...d, descripcion: d.descripcion.trim(), id: crypto.randomUUID(), activa: true }
    await bd.reglas.add(regla)
    await anotar(regla.id, `Ingreso ${d.frecuencia.toLowerCase()} creado: ${regla.descripcion}`, undefined, regla)
    await generarEsperados()
    if (d.inicio <= hoy()) await confirmarEsperado(`${regla.id}:${d.inicio}`, d.inicio)
    return regla.id
  })
}

/** Los pagos ya recibidos no se tocan: solo cambian los que siguen pendientes. */
export function editarRegla(id: string, d: Pick<DatosRegla, 'descripcion' | 'monto' | 'categoria'>): Promise<void> {
  return enTransaccion(async () => {
    const antes = await bd.reglas.get(id)
    if (!antes) throw new ErrorContable('Ese ingreso ya no existe.')
    const despues = { ...antes, ...d, descripcion: d.descripcion.trim() }
    validarRegla({ ...despues, inicio: hoy() })
    await bd.reglas.put(despues)
    await bd.esperados.where('reglaId').equals(id).filter((e) => e.estado === 'pendiente')
      .modify({ descripcion: despues.descripcion, monto: d.monto, categoria: d.categoria })
    await anotar(id, `Ingreso recurrente editado: ${despues.descripcion}`, antes, despues)
  })
}

export function detenerRegla(id: string): Promise<void> {
  return enTransaccion(async () => {
    const regla = await bd.reglas.get(id)
    if (!regla?.activa) return
    await bd.reglas.put({ ...regla, activa: false })
    // Se quitan los pagos futuros; los atrasados se quedan por si los vas a confirmar.
    await bd.esperados.where('reglaId').equals(id).filter((e) => e.estado === 'pendiente' && e.fecha > hoy()).delete()
    await anotar(id, `Ingreso recurrente detenido: ${regla.descripcion}`)
  })
}

/** Ingreso de una sola vez que llegará más adelante. */
export function crearEsperado(d: Omit<Esperado, 'id' | 'estado' | 'reglaId' | 'frecuencia'>): Promise<string> {
  return enTransaccion(async () => {
    validarRegla({ ...d, frecuencia: 'Mensual', inicio: d.fecha })
    const e: Esperado = { ...d, descripcion: d.descripcion.trim(), id: crypto.randomUUID(), frecuencia: 'Ocasional', estado: 'pendiente' }
    await bd.esperados.add(e)
    await anotar(e.id, `Ingreso por recibir creado: ${e.descripcion}`, undefined, e)
    return e.id
  })
}

/** Aquí, y solo aquí, un ingreso esperado se vuelve dinero disponible. */
export function confirmarEsperado(id: string, fecha = hoy()): Promise<string> {
  return enTransaccion(async () => {
    const e = await bd.esperados.get(id)
    if (!e) throw new ErrorContable('Ese ingreso ya no existe.')
    if (e.estado === 'recibido') throw new ErrorContable('Ese ingreso ya estaba recibido.')
    await bd.esperados.update(id, { estado: 'recibido' })
    return insertar({ tipo: 'ingreso', monto: e.monto, fecha, descripcion: e.descripcion, categoria: e.categoria, frecuencia: e.frecuencia, esperadoId: id, destino: PRINCIPAL })
  })
}

export function omitirEsperado(id: string, omitir = true): Promise<void> {
  return enTransaccion(async () => {
    const e = await bd.esperados.get(id)
    if (!e || e.estado === 'recibido') return
    await bd.esperados.update(id, { estado: omitir ? 'omitido' : 'pendiente' })
    await anotar(id, `Ingreso ${omitir ? 'omitido' : 'pendiente otra vez'}: ${e.descripcion}`)
  })
}

/** Solo si el usuario activó la suma automática: confirma lo que ya llegó a su fecha. */
export function confirmarVencidos(h = hoy()): Promise<number> {
  return enTransaccion(async () => {
    const vencidos = await bd.esperados.where('estado').equals('pendiente').filter((e) => e.fecha <= h).toArray()
    for (const e of vencidos) await confirmarEsperado(e.id, e.fecha)
    return vencidos.length
  })
}
