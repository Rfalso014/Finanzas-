import { resumir, vivos } from './contabilidad'
import { formatear, porcentaje, type Centavos } from './dinero'
import { diaDe, diaEnMes, finDeMes, mesDe, nombreMes, sumarMeses, type Fecha, type Mes } from './fechas'
import { gastadoEn } from './presupuestos'
import { nombreCategoria, type Movimiento } from './tipos'

export interface Parte { nombre: string; monto: Centavos }

/** Suma por un campo (categoría, frecuencia...) y ordena de mayor a menor. */
export function agrupar(movimientos: Movimiento[], clave: (m: Movimiento) => string | undefined): Parte[] {
  const mapa = new Map<string, number>()
  for (const m of movimientos) mapa.set(clave(m) ?? 'Otros', (mapa.get(clave(m) ?? 'Otros') ?? 0) + m.monto)
  return [...mapa].map(([nombre, monto]) => ({ nombre, monto })).sort((a, b) => b.monto - a.monto)
}

export const gastosEntre = (ms: Movimiento[], desde: Fecha, hasta: Fecha) =>
  vivos(ms).filter((m) => m.tipo === 'gasto' && m.fecha >= desde && m.fecha <= hasta)

export const ultimosMeses = (ms: Movimiento[], mes: Mes, cantidad = 6) =>
  Array.from({ length: cantidad }, (_, i) => sumarMeses(mes, i - cantidad + 1)).map((m) => ({ mes: m, monto: gastadoEn(ms, m, 'General') }))

export interface Comparacion {
  /** Hasta qué día se cuentan los dos meses. null = meses completos. */
  hastaDia: number | null
  mesAnterior: Mes
  categorias: { nombre: string; ahora: Centavos; antes: Centavos }[]
}

/**
 * Compara con el mes anterior usando los mismos días: el 10 de diciembre
 * se compara con noviembre hasta el día 10, no con noviembre completo.
 * Devuelve null si no usabas la app durante todo ese período anterior.
 */
export function comparar(ms: Movimiento[], mes: Mes, hoy: Fecha): Comparacion | null {
  const mesAnterior = sumarMeses(mes, -1)
  const enCurso = mes === mesDe(hoy)
  const hasta = enCurso ? hoy : finDeMes(mes)
  const hastaAnterior = enCurso ? diaEnMes(mesAnterior, diaDe(hoy)) : finDeMes(mesAnterior)
  const primera = vivos(ms).filter((m) => m.tipo === 'gasto').reduce<Fecha | null>((p, m) => (!p || m.fecha < p ? m.fecha : p), null)
  // Si el primer gasto es posterior al día 5 de ese mes, faltan datos y la comparación engañaría.
  if (!primera || primera > diaEnMes(mesAnterior, 5)) return null

  const ahora = new Map(agrupar(gastosEntre(ms, `${mes}-01`, hasta), (m) => m.categoria).map((p) => [p.nombre, p.monto]))
  const antes = new Map(agrupar(gastosEntre(ms, `${mesAnterior}-01`, hastaAnterior), (m) => m.categoria).map((p) => [p.nombre, p.monto]))
  const nombres = [...new Set([...ahora.keys(), ...antes.keys()])]
  return {
    hastaDia: enCurso ? diaDe(hoy) : null,
    mesAnterior,
    categorias: nombres.map((nombre) => ({ nombre, ahora: ahora.get(nombre) ?? 0, antes: antes.get(nombre) ?? 0 })).sort((a, b) => b.ahora - a.ahora || b.antes - a.antes),
  }
}

export interface MesContraMes {
  ahora: Centavos
  antes: Centavos
  categorias: { nombre: string; ahora: Centavos; antes: Centavos }[]
  /** Primer gasto registrado, si cae dentro del mes anterior: ese mes está incompleto. */
  desde?: Fecha
}

/** Este mes contra otro. 'parejo' corta los dos en el mismo día; si no, el otro mes va completo. */
export function compararCon(ms: Movimiento[], otro: Mes, hoy: Fecha, parejo: boolean): MesContraMes {
  const x = gastosEntre(ms, `${mesDe(hoy)}-01`, hoy)
  const y = gastosEntre(ms, `${otro}-01`, parejo ? diaEnMes(otro, diaDe(hoy)) : finDeMes(otro))
  const sumar = (l: Movimiento[]) => l.reduce((s, m) => s + m.monto, 0)
  const de = (l: Movimiento[], c: string) => sumar(l.filter((m) => (m.categoria ?? 'Otros') === c))
  const nombres = agrupar([...x, ...y], (m) => m.categoria).map((p) => p.nombre)
  const primera = vivos(ms).filter((m) => m.tipo === 'gasto').map((m) => m.fecha).sort()[0]
  return {
    ahora: sumar(x), antes: sumar(y),
    categorias: nombres.map((nombre) => ({ nombre, ahora: de(x, nombre), antes: de(y, nombre) })),
    desde: primera && primera > diaEnMes(otro, 5) ? primera : undefined,
  }
}

export interface Observacion { titulo: string; prueba: string }

/** Frases sobre tus datos. Cada una lleva las cifras de donde sale; sin cifras, no hay frase. */
export function observar(ms: Movimiento[], mes: Mes, hoy: Fecha, simbolo: string): Observacion[] {
  const $ = (n: Centavos) => formatear(n, simbolo)
  const enCurso = mes === mesDe(hoy)
  const hasta = enCurso ? hoy : finDeMes(mes)
  const r = resumir(ms, `${mes}-01`, hasta)
  const lista: Observacion[] = []

  const c = comparar(ms, mes, hoy)
  if (c) {
    // El mayor cambio en dinero, no en porcentaje: pasar de 10 a 30 pesos es +200 % y no importa.
    const mayor = c.categorias
      .filter((x) => x.antes > 0 && x.ahora > 0 && porcentaje(Math.abs(x.ahora - x.antes), x.antes)! >= 5)
      .sort((a, b) => Math.abs(b.ahora - b.antes) - Math.abs(a.ahora - a.antes))[0]
    if (mayor) {
      const p = porcentaje(Math.abs(mayor.ahora - mayor.antes), mayor.antes)
      const dias = c.hastaDia ? `, ambos del 1 al ${c.hastaDia}` : ''
      lista.push({
        titulo: `${enCurso ? 'Llevas' : 'Gastaste'} un ${p}% ${mayor.ahora > mayor.antes ? 'más' : 'menos'} en ${nombreCategoria(mayor.nombre).toLowerCase()} que en ${nombreMes(c.mesAnterior)}.`,
        prueba: `${$(mayor.ahora)} contra ${$(mayor.antes)}${dias}.`,
      })
    }
  }

  const categorias = agrupar(gastosEntre(ms, `${mes}-01`, hasta), (m) => m.categoria)
  const [primera, segunda] = categorias
  // Con una sola categoría, o con empate, no hay "mayor" que destacar.
  if (primera && segunda && primera.monto > segunda.monto) {
    lista.push({ titulo: `Tu mayor gasto es ${nombreCategoria(primera.nombre).toLowerCase()}.`, prueba: `${$(primera.monto)}, el ${porcentaje(primera.monto, r.gastos)}% de lo gastado.` })
  }

  if (r.ingresos > 0 && r.ahorro > 0) {
    lista.push({ titulo: `Has ahorrado el ${porcentaje(r.ahorro, r.ingresos)}% de tus ingresos.`, prueba: `${$(r.ahorro)} de ${$(r.ingresos)} recibidos.` })
  }
  if (r.ingresos > 0 && r.gastos > r.ingresos) {
    lista.push({ titulo: 'Has gastado más de lo que recibiste.', prueba: `${$(r.gastos)} de gastos y ${$(r.ingresos)} de ingresos.` })
  }
  return lista
}
