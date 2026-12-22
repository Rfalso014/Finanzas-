import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { useNavigate } from 'react-router'
import { Icono } from '../componentes/Icono'
import { Vacio } from '../componentes/Vacio'
import { bd } from '../datos/bd'
import { fechaCorta } from '../dominio/fechas'
import type { Cambio } from '../dominio/tipos'
import { useApp } from '../estado/contexto'

type Datos = Partial<Record<string, string | number>> | undefined
const CAMPOS: [string, string][] = [
  ['monto', 'Monto'], ['objetivo', 'Objetivo'], ['fecha', 'Fecha'], ['descripcion', 'Descripción'], ['nombre', 'Nombre'],
  ['categoria', 'Categoría'], ['tipoGasto', 'Tipo'], ['metodo', 'Método'], ['notas', 'Notas'], ['fechaLimite', 'Fecha límite'],
]

export function Historial() {
  const { $ } = useApp()
  const navegar = useNavigate()
  const [cantidad, setCantidad] = useState(50)
  const cambios = useLiveQuery(() => bd.historial.orderBy('id').reverse().limit(cantidad + 1).toArray(), [cantidad])
  if (!cambios) return null

  /** En una edición muestra solo lo que cambió; en una creación, el monto. */
  const detalle = (c: Cambio): string => {
    const antes = c.antes as Datos
    const despues = c.despues as Datos
    const ver = (campo: string, v: string | number | undefined) => (v === undefined ? 'vacío' : campo === 'monto' || campo === 'objetivo' ? $(Number(v)) : /^fecha/.test(campo) ? fechaCorta(String(v)) : String(v))
    if (antes && despues) return CAMPOS.filter(([k]) => antes[k] !== despues[k]).map(([k, n]) => `${n}: de ${ver(k, antes[k])} a ${ver(k, despues[k])}`).join('. ')
    const monto = despues?.monto ?? despues?.objetivo
    return monto === undefined ? '' : $(Number(monto))
  }

  return (
    <main className="pantalla">
      <header className="encabezado" style={{ marginLeft: -12 }}>
        <button type="button" className="boton-icono" aria-label="Volver a configuración" onClick={() => navegar('/ajustes')}><Icono nombre="atras" /></button>
        <h1>Historial</h1>
      </header>
      {cambios.length === 0 ? <Vacio icono="movimientos" titulo="Sin cambios todavía" texto="Aquí quedará todo lo que crees, edites o elimines." /> : (
        <ul className="lista">
          {cambios.slice(0, cantidad).map((c) => (
            <li key={c.id} style={{ padding: '12px 16px', overflowWrap: 'anywhere' }}>
              {c.texto}
              <span className="tenue" style={{ display: 'block' }}>{detalle(c)}</span>
              <span className="tenue" style={{ display: 'block', fontSize: '0.8125rem' }}>{new Date(c.momento).toLocaleString('es-DO', { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' })}</span>
            </li>
          ))}
        </ul>
      )}
      {cambios.length > cantidad && <button type="button" className="boton-borde" onClick={() => setCantidad(cantidad + 50)}>Ver más</button>}
    </main>
  )
}
