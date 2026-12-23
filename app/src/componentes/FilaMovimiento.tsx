import { cuandoFue } from '../dominio/fechas'
import { nombreCategoria, PRINCIPAL, type Movimiento } from '../dominio/tipos'
import { useApp } from '../estado/contexto'
import { AMBAR, AZUL, colorCategoria, VERDE } from './colores'
import { Insignia } from './Controles'
import { iconoCategoria, type NombreIcono } from './Icono'

const ASPECTO: Record<Exclude<Movimiento['tipo'], 'gasto'>, [NombreIcono, string]> = {
  apertura: ['ingreso', VERDE], ingreso: ['ingreso', VERDE], transferencia: ['ahorros', AMBAR], deuda: ['deudas', AZUL],
}
const DETALLE = { apertura: 'saldo inicial', ingreso: 'ingreso', transferencia: 'ahorro', deuda: 'deuda' }
const mayuscula = (t: string) => t.charAt(0).toUpperCase() + t.slice(1)

export const aspecto = (m: Movimiento): [NombreIcono, string] => (m.tipo === 'gasto' ? [iconoCategoria(m.categoria), colorCategoria(m.categoria)] : ASPECTO[m.tipo])

/** Una línea de la lista. Con 'agrupada' no repite el día, porque ya está en el título. */
export function FilaMovimiento({ m, agrupada = false }: { m: Movimiento; agrupada?: boolean }) {
  const { $, hoy, abrir } = useApp()
  const [icono, color] = aspecto(m)
  const categoria = nombreCategoria(m.categoria)
  const partes = m.tipo === 'gasto' ? [agrupada && categoria !== m.descripcion && categoria, m.metodo?.toLowerCase()] : [DETALLE[m.tipo]]
  const pie = [!agrupada && cuandoFue(m.fecha, hoy), ...partes].filter(Boolean).join(', ')
  return (
    <li>
      <button type="button" className="fila" onClick={() => abrir({ tipo: 'detalle', id: m.id })}>
        <Insignia icono={icono} color={color} />
        <span className="crece"><b>{m.descripcion}</b><span className="tenue">{mayuscula(pie)}</span></span>
        {/* Sin signo, salió de tu dinero; con +, entró. */}
        <strong>{m.destino === PRINCIPAL ? '+' : ''}{$(m.monto)}</strong>
      </button>
    </li>
  )
}
