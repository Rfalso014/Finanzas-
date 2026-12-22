import { fechaCorta } from '../dominio/fechas'
import { PRINCIPAL, type Movimiento } from '../dominio/tipos'
import { useApp } from '../estado/contexto'
import { Icono, iconoCategoria } from './Icono'

/** Una línea de la lista. Con 'agrupada' no repite la fecha, porque ya está en el título del día. */
export function FilaMovimiento({ m, agrupada = false }: { m: Movimiento; agrupada?: boolean }) {
  const { $, abrir } = useApp()
  const ahorro = m.tipo === 'transferencia'
  const entra = m.destino === PRINCIPAL
  const detalle = m.tipo === 'gasto' ? m.categoria : m.tipo === 'ingreso' ? m.frecuencia?.toLowerCase() : m.tipo === 'apertura' ? 'saldo inicial' : 'ahorro'
  const segundo = agrupada ? [m.categoria, m.metodo?.toLowerCase()] : [fechaCorta(m.fecha), detalle]
  return (
    <li>
      <button type="button" className="fila" onClick={() => abrir({ tipo: 'detalle', id: m.id })}>
        <span className={`insignia ${ahorro ? 'ahorro' : m.tipo === 'gasto' ? 'gasto' : ''}`}>
          <Icono nombre={ahorro ? 'ahorros' : m.tipo === 'gasto' ? iconoCategoria(m.categoria) : 'ingreso'} />
        </span>
        <span className="crece"><b>{m.descripcion}</b><span className="tenue">{segundo.filter(Boolean).join(', ')}</span></span>
        {/* El signo dice la dirección; el color solo acompaña. */}
        <strong>{entra ? '+' : '−'}{$(m.monto)}</strong>
      </button>
    </li>
  )
}
