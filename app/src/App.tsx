import { useEffect } from 'react'
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router'
import { BarraNavegacion } from './componentes/BarraNavegacion'
import { LimiteError } from './componentes/LimiteError'
import { Mensaje } from './componentes/Mensaje'
import { Datos, useApp } from './estado/contexto'
import { AvisoActualizacion } from './nativo/AvisoActualizacion'
import { esNativa, pintarBarras } from './nativo/nativo'
import { HojaActual } from './hojas/HojaActual'
import { Ahorros } from './pantallas/Ahorros'
import { Ajustes } from './pantallas/Ajustes'
import { Candado } from './pantallas/Bloqueo'
import { Estadisticas } from './pantallas/Estadisticas'
import { Historial } from './pantallas/Historial'
import { Inicio } from './pantallas/Inicio'
import { Movimientos } from './pantallas/Movimientos'
import { AvisoVersion } from './pwa/AvisoVersion'

function Contenido() {
  const { pathname } = useLocation()
  const { abrir } = useApp()

  // Cada pantalla empieza arriba, aunque la anterior estuviera desplazada.
  // Las llaves importan: sin ellas el efecto devolvería lo que devuelve scrollTo (una promesa
  // en Chrome reciente) y React intentaría ejecutarla como función de limpieza.
  useEffect(() => {
    window.scrollTo(0, 0)
    pintarBarras()
  }, [pathname])

  return (
    <>
      <Routes>
        <Route path="/" element={<Inicio />} />
        <Route path="/movimientos" element={<Navigate to="/movimientos/gastos" replace />} />
        <Route path="/movimientos/gastos" element={<Movimientos tipo="gastos" />} />
        <Route path="/movimientos/ingresos" element={<Movimientos tipo="ingresos" />} />
        <Route path="/ahorros" element={<Ahorros />} />
        <Route path="/estadisticas" element={<Estadisticas />} />
        <Route path="/ajustes" element={<Ajustes />} />
        <Route path="/historial" element={<Historial />} />
        {/* Una dirección desconocida lleva a Inicio */}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      <BarraNavegacion alAgregar={() => abrir({ tipo: 'menu' })} />
      <HojaActual />
      <Mensaje />
    </>
  )
}

export function App() {
  return (
    <LimiteError>
      <BrowserRouter>
        <Datos>
          <div className="app">
            <Candado><Contenido /></Candado>
            {/* El APK ya trae los archivos dentro: no usa service worker y se actualiza instalando otro APK. */}
            {esNativa ? <AvisoActualizacion /> : <AvisoVersion />}
          </div>
        </Datos>
      </BrowserRouter>
    </LimiteError>
  )
}
