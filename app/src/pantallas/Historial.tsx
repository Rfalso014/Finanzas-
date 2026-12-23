import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { Pantalla } from '../componentes/Cabecera'
import { Vacio } from '../componentes/Vacio'
import { bd } from '../datos/bd'
import { fechaCorta } from '../dominio/fechas'
import { nombreCategoria, type Cambio } from '../dominio/tipos'
import { useApp } from '../estado/contexto'

type Datos = Partial<Record<string, string | number>> | undefined
const CAMPOS: [string, string][] = [
  ['monto', 'Monto'], ['objetivo', 'Objetivo'], ['fecha', 'Fecha'], ['descripcion', 'Descripción'], ['nombre', 'Nombre'],
  ['categoria', 'Categoría'], ['dia', 'Día'], ['tipoGasto', 'Tipo'], ['metodo', 'Método'], ['notas', 'Notas'], ['fechaLimite', 'Fecha límite'],
]

export function Historial() {
  const { $ } = useApp()
  const [cantidad, setCantidad] = useState(50)
  const cambios = useLiveQuery(() => bd.historial.orderBy('id').reverse().limit(cantidad + 1).toArray(), [cantidad])
  if (!cambios) return null

  /** En una edición muestra solo lo que cambió; en una creación, el monto. */
  const detalle = (c: Cambio): string => {
    const antes = c.antes as Datos
    const despues = c.despues as Datos
    const ver = (campo: string, v: string | number | undefined) => (v === undefined ? 'vacío' : campo === 'monto' || campo === 'objetivo' ? $(Number(v)) : /^fecha/.test(campo) ? fechaCorta(String(v)) : campo === 'categoria' ? nombreCategoria(String(v)) : String(v))
    if (antes && despues) return CAMPOS.filter(([k]) => antes[k] !== despues[k]).map(([k, n]) => `${n}: de ${ver(k, antes[k])} a ${ver(k, despues[k])}`).join('. ')
    const monto = despues?.monto ?? despues?.objetivo
    return monto === undefined ? '' : $(Number(monto))
  }

  return (
    <Pantalla titulo="Historial" volver="/ajustes">
      {cambios.length === 0 ? <Vacio icono="detalles" titulo="Sin cambios todavía" texto="Aquí quedará todo lo que crees, edites o elimines." /> : (
        <ul className="lista">
          {cambios.slice(0, cantidad).map((c) => (
            <li key={c.id} style={{ padding: '14px 0', overflowWrap: 'anywhere' }}>
              {c.texto}
              <span className="tenue" style={{ display: 'block' }}>{detalle(c)}</span>
              <span className="tenue" style={{ display: 'block', fontSize: '0.8125rem' }}>{new Date(c.momento).toLocaleString('es-DO', { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' })}</span>
            </li>
          ))}
        </ul>
      )}
      {cambios.length > cantidad && <button type="button" className="boton-borde" onClick={() => setCantidad(cantidad + 50)}>Ver más</button>}
    </Pantalla>
  )
}
