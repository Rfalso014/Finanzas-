import { NavLink } from 'react-router'
import { Vacio } from '../componentes/Vacio'

const clase = ({ isActive }: { isActive: boolean }) => (isActive ? 'activo' : '')

export function Movimientos({ tipo }: { tipo: 'gastos' | 'ingresos' }) {
  return (
    <main className="pantalla">
      <header className="encabezado"><h1>Movimientos</h1></header>
      {/* 'replace': cambiar de pestaña no llena el historial del botón atrás */}
      <div className="segmentos">
        <NavLink to="/movimientos/gastos" replace className={clase}>Gastos</NavLink>
        <NavLink to="/movimientos/ingresos" replace className={clase}>Ingresos</NavLink>
      </div>
      {tipo === 'gastos' ? (
        <Vacio icono="gasto" titulo="No hay gastos" texto="Tus gastos aparecerán aquí, agrupados por día." />
      ) : (
        <Vacio icono="ingreso" titulo="No hay ingresos" texto="Aquí verás lo que recibiste y lo que está pendiente." />
      )}
    </main>
  )
}
