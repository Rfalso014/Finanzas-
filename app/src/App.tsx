import { useEffect, useState } from 'react'
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router'
import { BarraNavegacion } from './componentes/BarraNavegacion'
import { LimiteError } from './componentes/LimiteError'
import { MenuAgregar } from './componentes/MenuAgregar'
import { Ahorros } from './pantallas/Ahorros'
import { Ajustes } from './pantallas/Ajustes'
import { Estadisticas } from './pantallas/Estadisticas'
import { Inicio } from './pantallas/Inicio'
import { Movimientos } from './pantallas/Movimientos'
import { AvisoVersion } from './pwa/AvisoVersion'

function Contenido() {
  const { pathname } = useLocation()
  const [menuAbierto, setMenuAbierto] = useState(false)

  // Cada pantalla empieza arriba, aunque la anterior estuviera desplazada.
  // Las llaves importan: sin ellas el efecto devolvería lo que devuelve scrollTo (una promesa
  // en Chrome reciente) y React intentaría ejecutarla como función de limpieza.
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [pathname])

  return (
    <div className="app">
      <Routes>
        <Route path="/" element={<Inicio />} />
        <Route path="/movimientos" element={<Navigate to="/movimientos/gastos" replace />} />
        <Route path="/movimientos/gastos" element={<Movimientos tipo="gastos" />} />
        <Route path="/movimientos/ingresos" element={<Movimientos tipo="ingresos" />} />
        <Route path="/ahorros" element={<Ahorros />} />
        <Route path="/estadisticas" element={<Estadisticas />} />
        <Route path="/ajustes" element={<Ajustes />} />
        {/* Una dirección desconocida lleva a Inicio */}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      <BarraNavegacion alAgregar={() => setMenuAbierto(true)} />
      <MenuAgregar abierto={menuAbierto} alCerrar={() => setMenuAbierto(false)} />
      <AvisoVersion />
    </div>
  )
}

export function App() {
  return (
    <LimiteError>
      <BrowserRouter>
        <Contenido />
      </BrowserRouter>
    </LimiteError>
  )
}
