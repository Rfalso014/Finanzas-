import { Vacio } from '../componentes/Vacio'

export function Estadisticas() {
  return (
    <main className="pantalla">
      <header className="encabezado"><h1>Estadísticas</h1></header>
      <Vacio icono="estadisticas" titulo="Faltan datos" texto="Los gráficos aparecerán cuando registres movimientos." />
    </main>
  )
}
