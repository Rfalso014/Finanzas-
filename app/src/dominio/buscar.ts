import { saldo } from './contabilidad'
import type { Centavos } from './dinero'
import { cuandoFue, mesDe, nombreMes, sumarDias, sumarMeses, type Fecha, type Mes } from './fechas'
import { abonado, alDia, cuandoVence, pagosDelMes } from './plan'
import { gastadoEn } from './presupuestos'
import { CATEGORIAS_GASTO, GENERAL, nombreCategoria, type Deuda, type Meta, type Movimiento, type PagoFijo, type Presupuesto } from './tipos'

/**
 * El buscador de la app. No usa Internet ni inteligencia artificial: reconoce palabras
 * ("ahorrado", "comida", "noviembre") y responde con las mismas cuentas que las pantallas.
 */
export interface DatosBusqueda {
  movimientos: Movimiento[]
  metas: Meta[]
  pagos: PagoFijo[]
  deudas: Deuda[]
  presupuestos: Presupuesto[]
  libre: Centavos
  hoy: Fecha
  $: (n: Centavos) => string
}
export interface Hallazgo { titulo: string; valor?: string; pie?: string; movimientos: Movimiento[] }

/** Minúsculas y sin tildes: "¿Cuánto gasté?" -> "cuanto gaste". */
export const llano = (t: string) => t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[¿?¡!.,]/g, ' ').trim()

const VACIAS = new Set('cuanto cuanta cuantos cuantas cual cuales quien quienes que mis los las del por para con este esta mes ano tengo tenia hay una uno hoy ayer gaste gasto gastos gastado gastar llevo pasado total dinero'.split(' '))
const OTROS_NOMBRES: Record<string, string> = {
  comer: 'Alimentación', comidas: 'Alimentación', hogar: 'Vivienda', ocio: 'Entretenimiento', entretenimiento: 'Entretenimiento', carro: 'Transporte', medicina: 'Salud',
}
const MESES = Array.from({ length: 12 }, (_, i) => llano(nombreMes(`2026-${String(i + 1).padStart(2, '0')}`)))
const sumar = (ms: { monto: number }[]) => ms.reduce((s, m) => s + m.monto, 0)

/** "noviembre" es el último noviembre que ya empezó. */
function mesPedido(t: string, hoy: Fecha): Mes | null {
  if (/mes pasado|mes anterior/.test(t)) return sumarMeses(mesDe(hoy), -1)
  const i = MESES.findIndex((m) => t.split(/\s+/).includes(m))
  if (i < 0) return null
  const anio = Number(hoy.slice(0, 4))
  const mes = `${anio}-${String(i + 1).padStart(2, '0')}`
  return mes <= mesDe(hoy) ? mes : sumarMeses(mes, -12)
}

export function buscar(consulta: string, d: DatosBusqueda): Hallazgo | null {
  const t = llano(consulta)
  if (t.length < 2) return null
  const { movimientos, metas, pagos, deudas, presupuestos, libre, hoy, $ } = d
  const pedido = mesPedido(t, hoy)
  const mes = pedido ?? mesDe(hoy)
  const enMes = pedido && pedido !== mesDe(hoy) ? `en ${nombreMes(mes)}` : 'este mes'
  const claves = t.split(/\s+/).filter((w) => w.length > 2 && !VACIAS.has(w) && !MESES.includes(w))
  const tiene = (texto: string) => claves.some((w) => llano(texto).split(/\s+/).some((p) => p.startsWith(w)))
  const gastos = movimientos.filter((m) => m.tipo === 'gasto')
  const delMes = (m: Movimiento) => mesDe(m.fecha) === mes
  const hallar = (titulo: string, valor?: string, pie?: string, ms: Movimiento[] = []): Hallazgo => ({ titulo, valor, pie, movimientos: ms.slice(0, 30) })

  const categoria = CATEGORIAS_GASTO.find((c) => claves.some((w) => OTROS_NOMBRES[w] === c || (w.length > 3 && (llano(c).startsWith(w) || llano(nombreCategoria(c)).startsWith(w)))))
  const meta = metas.find((m) => tiene(m.nombre))
  const deuda = deudas.find((x) => tiene(x.nombre))
  const lista = pagosDelMes(pagos, movimientos, mesDe(hoy))
  const pago = lista.find((p) => tiene(p.pago.nombre))
  const resta = (x: Deuda) => x.total - abonado(x, movimientos)

  if (/queda|disponible|puedo gastar|saldo/.test(t) && !categoria)
    return libre < 0 ? hallar('Este mes te faltan', $(-libre), 'Para cubrir tus pagos fijos.') : hallar('Este mes te quedan', $(libre), `Son ${$(alDia(libre, hoy))} al día.`)
  const dia = /\bayer\b/.test(t) ? sumarDias(hoy, -1) : /\bhoy\b/.test(t) ? hoy : null
  if (dia && !/ingres|recib/.test(t)) {
    const ms = gastos.filter((m) => m.fecha === dia && (!categoria || m.categoria === categoria))
    return hallar(`Gastaste ${cuandoFue(dia, hoy).toLowerCase()}${categoria ? ` en ${nombreCategoria(categoria)}` : ''}`, $(sumar(ms)), undefined, ms)
  }
  if (deuda) return hallar(deuda.lado === 'cobrar' ? `${deuda.nombre} te debe` : `Le debes a ${deuda.nombre}`, $(resta(deuda)), deuda.nota, movimientos.filter((m) => m.deudaId === deuda.id))
  if (/\bdeben?\b|\bdebo\b|deuda|presta/.test(t)) {
    const lado = /\bdebo\b/.test(t) ? 'pagar' : 'cobrar'
    const suyas = deudas.filter((x) => x.lado === lado && resta(x) > 0)
    return hallar(lado === 'cobrar' ? 'Te deben' : 'Debes', $(suyas.reduce((s, x) => s + resta(x), 0)), suyas.map((x) => x.nombre).join(', ') || (lado === 'cobrar' ? 'Nadie te debe dinero.' : 'No debes dinero.'))
  }
  if (categoria) {
    const ms = gastos.filter((m) => m.categoria === categoria && delMes(m))
    const limite = pedido ? undefined : presupuestos.find((p) => p.categoria === categoria)?.limite
    const queda = limite === undefined ? 0 : limite - gastadoEn(movimientos, mes, categoria)
    return hallar(`En ${nombreCategoria(categoria)} gastaste ${enMes}`, $(sumar(ms)), limite === undefined ? undefined : queda < 0 ? `Te pasaste ${$(-queda)} de tu límite.` : `Te quedan ${$(queda)} de tu límite.`, ms)
  }
  if (meta) {
    const guardado = saldo(movimientos, meta.id)
    return hallar(meta.nombre, $(guardado), guardado >= meta.objetivo ? 'Meta cumplida.' : `Faltan ${$(meta.objetivo - guardado)}.`)
  }
  if (/ahorr|guardad|\bmetas?\b/.test(t)) return hallar('Tienes guardado', $(metas.reduce((s, m) => s + saldo(movimientos, m.id), 0)), metas.length ? `En ${metas.length} ${metas.length === 1 ? 'meta' : 'metas'}.` : 'Aún no tienes metas.')
  if (pago && !pedido) return hallar(pago.pago.nombre, $(pago.pago.monto), pago.pagado ? 'Ya está pagado este mes.' : `${cuandoVence(pago.fecha, hoy)}.`)
  if (/\bpagos?\b|pagar|sigue|vence/.test(t)) {
    const p = lista.find((x) => !x.pagado)
    return p ? hallar(`Sigue ${p.pago.nombre}`, $(p.pago.monto), `${cuandoVence(p.fecha, hoy)}.`) : hallar('Pagos fijos', 'Todo listo', 'No falta ninguno este mes.')
  }
  if (/ingres|sueldo|salario|gane|recib|cobre/.test(t)) {
    const ms = movimientos.filter((m) => m.tipo === 'ingreso' && delMes(m))
    return hallar(`Recibiste ${enMes}`, $(sumar(ms)), undefined, ms)
  }
  if (!claves.length) {
    if (!pedido && !/gast/.test(t)) return null
    const ms = gastos.filter(delMes)
    return hallar(`Gastaste ${enMes}`, $(gastadoEn(movimientos, mes, GENERAL)), undefined, ms)
  }
  // Cualquier otra palabra se busca en los nombres, las notas y los productos de las facturas.
  const suyos = (m: Movimiento) => (m.productos ?? []).filter((p) => tiene(p.nombre))
  const entero = (m: Movimiento) => tiene(m.descripcion) || tiene(m.notas ?? '')
  const ms = movimientos.filter((m) => (entero(m) || suyos(m).length > 0) && (!pedido || delMes(m)))
  if (!ms.length) return null
  // Si solo coincide un producto, cuenta lo que costó ese producto y no toda la compra.
  const suma = ms.filter((m) => m.tipo === 'gasto' && delMes(m)).reduce((s, m) => s + (entero(m) ? m.monto : sumar(suyos(m))), 0)
  return suma > 0 ? hallar(`Gastaste ${enMes}`, $(suma), undefined, ms) : hallar(`${ms.length} ${ms.length === 1 ? 'resultado' : 'resultados'}`, undefined, undefined, ms)
}
