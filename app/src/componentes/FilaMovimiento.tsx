import { cuandoFue } from '../dominio/fechas'
import { PRINCIPAL, type Movimiento } from '../dominio/tipos'
import { useApp } from '../estado/contexto'
import { colorCategoria, COLOR_INGRESO, disco } from './colores'
import { Icono, iconoCategoria, type NombreIcono } from './Icono'

const ASPECTO: Record<Movimiento['tipo'], [NombreIcono, string]> = {
  apertura: ['ingreso', COLOR_INGRESO], ingreso: ['ingreso', COLOR_INGRESO], gasto: ['gasto', ''], transferencia: ['ahorros', '#f5b13d'], deuda: ['deudas', '#8fcbd8'],
}
const DETALLE = { apertura: 'saldo inicial', ingreso: 'ingreso', transferencia: 'ahorro', deuda: 'deuda' }

/** Una línea de la lista. Con 'agrupada' no repite el día, porque ya está en el título. */
export function FilaMovimiento({ m, agrupada = false }: { m: Movimiento; agrupada?: boolean }) {
  const { $, hoy, abrir } = useApp()
  const gasto = m.tipo === 'gasto'
  const [icono, color] = gasto ? [iconoCategoria(m.categoria), colorCategoria(m.categoria)] : ASPECTO[m.tipo]
  const entra = m.destino === PRINCIPAL
  const partes = gasto ? [agrupada && m.categoria !== m.descripcion && m.categoria, m.metodo?.toLowerCase()] : [DETALLE[m.tipo as keyof typeof DETALLE]]
  const pie = [!agrupada && cuandoFue(m.fecha, hoy), ...partes].filter(Boolean).join(', ')
  return (
    <li>
      <button type="button" className="fila" onClick={() => abrir({ tipo: 'detalle', id: m.id })}>
        <span className="insignia" style={disco(color)}><Icono nombre={icono} tamano={22} /></span>
        <span className="crece"><b>{m.descripcion}</b><span className="tenue" style={{ fontSize: '0.875rem' }}>{pie.charAt(0).toUpperCase() + pie.slice(1)}</span></span>
        {/* El signo dice la dirección; el color solo acompaña. */}
        <strong className={entra ? 'positivo' : ''}>{entra ? '+' : '−'}{$(m.monto)}</strong>
      </button>
    </li>
  )
}
