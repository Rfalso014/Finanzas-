import { useEffect, type ReactNode } from 'react'
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router'
import { BarraNavegacion } from './componentes/BarraNavegacion'
import { LimiteError } from './componentes/LimiteError'
import { Mensaje } from './componentes/Mensaje'
import { Datos, useApp } from './estado/contexto'
import { AvisoActualizacion } from './nativo/AvisoActualizacion'
import { esNativa, pintarBarras } from './nativo/nativo'
import { useRecordatorios } from './nativo/recordatorios'
import { HojaActual } from './hojas/HojaActual'
import { Ahorros } from './pantallas/Ahorros'
import { Ajustes } from './pantallas/Ajustes'
import { Candado } from './pantallas/Bloqueo'
import { Alcanza } from './pantallas/Alcanza'
import { Comparar } from './pantallas/Comparar'
import { Cuenta } from './pantallas/Cuenta'
import { Deudas } from './pantallas/Deudas'
import { Historial } from './pantallas/Historial'
import { Ingresos } from './pantallas/Ingresos'
import { Gastos, Lista } from './pantallas/Gastos'
import { Buscar } from './pantallas/Buscar'
import { Inicio } from './pantallas/Inicio'
import { Mas } from './pantallas/Mas'
import { Limites } from './pantallas/Limites'
import { Pagos } from './pantallas/Pagos'
import { useSincronizacion } from './nube/cuenta'
import { AvisoVersion } from './pwa/AvisoVersion'

function Contenido() {
  const { pathname } = useLocation()
  const { abrir } = useApp()
  useRecordatorios()
  useSincronizacion()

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
        <Route path="/gastos" element={<Gastos />} />
        <Route path="/lista" element={<Lista />} />
        <Route path="/buscar" element={<Buscar />} />
        <Route path="/mas" element={<Mas />} />
        <Route path="/ingresos" element={<Ingresos />} />
        <Route path="/limites" element={<Limites />} />
        <Route path="/ahorros" element={<Ahorros />} />
        <Route path="/comparar" element={<Comparar />} />
        <Route path="/pagos" element={<Pagos />} />
        <Route path="/deudas" element={<Deudas />} />
        <Route path="/alcanza" element={<Alcanza />} />
        <Route path="/ajustes" element={<Ajustes />} />
        <Route path="/cuenta" element={<Cuenta />} />
        <Route path="/historial" element={<Historial />} />
        {/* Una dirección desconocida lleva a Inicio */}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      <BarraNavegacion alAgregar={() => abrir({ tipo: 'agregar', clase: pathname === '/ahorros' ? 'ahorro' : pathname === '/ingresos' ? 'ingreso' : 'gasto' })} />
      <HojaActual />
      <Mensaje />
    </>
  )
}

/** data-seccion dice en qué pantalla estás: solo Inicio (vacío) lleva la portada verde. Ver tema.css. */
function Marco({ children }: { children: ReactNode }) {
  return <div className="app" data-seccion={useLocation().pathname.split('/')[1]}>{children}</div>
}

export function App() {
  return (
    <LimiteError>
      <BrowserRouter>
        <Datos>
          <Marco>
            <Candado><Contenido /></Candado>
            {/* El APK ya trae los archivos dentro: no usa service worker y se actualiza instalando otro APK. */}
            {esNativa ? <AvisoActualizacion /> : <AvisoVersion />}
          </Marco>
        </Datos>
      </BrowserRouter>
    </LimiteError>
  )
}
