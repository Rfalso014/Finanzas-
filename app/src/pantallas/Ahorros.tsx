import { Vacio } from '../componentes/Vacio'

export function Ahorros() {
  return (
    <main className="pantalla">
      <header className="encabezado"><h1>Ahorros</h1></header>
      <Vacio icono="ahorros" titulo="No hay metas" texto="Aquí verás el progreso de cada meta y cuánto te falta." />
    </main>
  )
}
