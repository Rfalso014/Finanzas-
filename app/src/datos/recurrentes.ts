import { ErrorContable } from '../dominio/contabilidad'
import { MONTO_MAXIMO } from '../dominio/dinero'
import { diasEntre, esFecha, finDeMes, hoy, mesDe, sumarDias, sumarMeses, type Fecha } from '../dominio/fechas'
import { fechasDePago } from '../dominio/recurrencia'
import { PRINCIPAL, type Esperado, type Regla } from '../dominio/tipos'
import { anotar, bd, enTransaccion } from './bd'
import { insertar } from './movimientos'

/** Se preparan los pagos hasta el final del mes próximo. Los diarios, solo los de este mes o los de la próxima semana: serían demasiados. */
function horizonte(h: Fecha, r: Regla): Fecha {
  if (r.frecuencia !== 'Diario') return finDeMes(sumarMeses(mesDe(h), 1))
  const semana = sumarDias(h, 7), mes = finDeMes(mesDe(h))
  return semana > mes ? semana : mes
}

/**
 * Crea los pagos que falten. Se puede llamar mil veces: la clave "regla:fecha"
 * hace imposible que un mismo pago se cree dos veces.
 */
export function generarEsperados(h = hoy()): Promise<void> {
  return enTransaccion(async () => {
    for (const r of await bd.reglas.toArray()) {
      if (!r.activa) continue
      for (const fecha of fechasDePago(r, horizonte(h, r))) {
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
  if (d.frecuencia === 'Diario' && d.dias?.length === 0) throw new ErrorContable('Elige al menos un día.')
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
    // Un pago diario puede empezar en un día que no se trabaja: entonces no hay nada que recibir.
    if (d.inicio <= hoy() && (await bd.esperados.get(`${regla.id}:${d.inicio}`))) await confirmarEsperado(`${regla.id}:${d.inicio}`, d.inicio)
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

/** Si solo cambia el monto o el nombre, se edita. Si cambia el calendario, termina el anterior y empieza otro. */
export function cambiarSalario(id: string, d: DatosRegla): Promise<void> {
  return enTransaccion(async () => {
    const antes = await bd.reglas.get(id)
    if (!antes) throw new ErrorContable('Ese ingreso ya no existe.')
    const mismo = antes.frecuencia === d.frecuencia && String(antes.dias ?? '') === String(d.dias ?? '')
      && (await bd.esperados.get(`${id}:${d.inicio}`))?.estado === 'pendiente'
    if (mismo) return editarRegla(id, d)
    // Desde mañana: lo de hoy pertenece al calendario anterior y así no se cuenta dos veces.
    if (d.inicio <= hoy()) throw new ErrorContable('El próximo cobro debe ser desde mañana.')
    await detenerRegla(id)
    await crearRegla(d)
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

/**
 * Suma sin preguntar lo que ya llegó a su fecha, con la fecha en que tocaba aunque abras la app días después.
 * Hay dos casos que se dejan pendientes para que decidas tú:
 *  - ya lo habías eliminado: si volviera solo, no habría forma de quitarlo;
 *  - ya anotaste ese salario a mano: sumarlo otra vez lo contaría doble.
 */
export function sumarLlegados(que: { salario: boolean; otros: boolean }, h = hoy()): Promise<{ ids: string[]; total: number; nombre: string }> {
  return enTransaccion(async () => {
    const vencidos = await bd.esperados.where('estado').equals('pendiente')
      .filter((e) => e.fecha <= h && (e.categoria === 'Salario' ? que.salario : que.otros)).toArray()
    const aMano = await bd.movimientos.filter((m) => m.tipo === 'ingreso' && m.categoria === 'Salario' && !m.esperadoId && !m.eliminado).toArray()
    const r = { ids: [] as string[], total: 0, nombre: '' }
    for (const e of vencidos) {
      if (await bd.movimientos.where('esperadoId').equals(e.id).count()) continue
      const margen = e.frecuencia === 'Diario' ? 0 : 3 // a veces pagan unos días antes o después
      if (e.categoria === 'Salario' && aMano.some((m) => Math.abs(diasEntre(m.fecha, e.fecha)) <= margen)) continue
      r.ids.push(await confirmarEsperado(e.id, e.fecha))
      r.total += e.monto
      r.nombre = e.descripcion
    }
    return r
  })
}

/** Botón "Ya recibí los que tocaban": confirma todo lo que ya llegó a su fecha. */
export function confirmarVencidos(h = hoy()): Promise<number> {
  return enTransaccion(async () => {
    const vencidos = await bd.esperados.where('estado').equals('pendiente').filter((e) => e.fecha <= h).toArray()
    for (const e of vencidos) await confirmarEsperado(e.id, e.fecha)
    return vencidos.length
  })
}
