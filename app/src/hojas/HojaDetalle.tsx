import { useState } from 'react'
import { Hoja } from '../componentes/Hoja'
import { eliminarMovimiento, restaurarMovimiento } from '../datos/movimientos'
import { confirmarEsperado, omitirEsperado } from '../datos/recurrentes'
import { fechaLarga } from '../dominio/fechas'
import { useApp } from '../estado/contexto'

const TITULO = { gasto: 'Gasto', ingreso: 'Ingreso', transferencia: 'Movimiento de ahorro', apertura: 'Saldo inicial', deuda: 'Préstamo o abono' }

export function HojaDetalle({ id }: { id: string }) {
  const { movimientos, $, abrir, cerrar, ejecutar } = useApp()
  const [error, setError] = useState<string | null>(null)
  const m = movimientos.find((x) => x.id === id)
  if (!m) return null
  const datos = [
    ['Fecha', fechaLarga(m.fecha)], ['Categoría', m.categoria], ['Tipo de gasto', m.tipoGasto],
    ['Frecuencia', m.frecuencia], ['Método de pago', m.metodo], ['Notas', m.notas],
  ].filter(([, v]) => v)
  const editar = () => (m.tipo === 'apertura' ? abrir({ tipo: 'saldo' }) : abrir({ tipo: 'movimiento', clase: m.tipo as 'gasto' | 'ingreso', editar: m }))

  return (
    <Hoja titulo={TITULO[m.tipo]} alCerrar={cerrar}>
      <div className="formulario">
        <div><p className="cifra">{$(m.monto)}</p><p style={{ overflowWrap: 'anywhere' }}>{m.descripcion}</p></div>
        <div>{datos.map(([a, b]) => <div key={a} className="dato"><span className="tenue">{a}</span><span className="crece">{b}</span></div>)}</div>
        {error && <p className="error" role="alert">{error}</p>}
        {m.tipo === 'transferencia' ? (
          <p className="pista">Para corregirlo, guarda o saca dinero desde la meta.</p>
        ) : (
          <div className="fila-botones">
            <button type="button" className="boton-peligro" onClick={async () => setError(await ejecutar(() => eliminarMovimiento(id), `${m.descripcion} eliminado.`, () => restaurarMovimiento(id)))}>Eliminar</button>
            {m.tipo !== 'deuda' && <button type="button" className="boton-suave" onClick={editar}>Editar</button>}
          </div>
        )}
      </div>
    </Hoja>
  )
}

export function HojaEsperado({ id }: { id: string }) {
  const { esperados, hoy, $, cerrar, ejecutar } = useApp()
  const [error, setError] = useState<string | null>(null)
  const e = esperados.find((x) => x.id === id)
  if (!e) return null
  return (
    <Hoja titulo="Ingreso por recibir" alCerrar={cerrar}>
      <div className="formulario">
        <div><p className="cifra">{$(e.monto)}</p><p>{e.descripcion}</p></div>
        <div>
          <div className="dato"><span className="tenue">Fecha esperada</span><span>{fechaLarga(e.fecha)}</span></div>
          <div className="dato"><span className="tenue">Frecuencia</span><span>{e.frecuencia}</span></div>
        </div>
        <p className="pista">{e.fecha < hoy ? 'Su fecha ya pasó. ' : ''}Si recibiste otra cantidad, confírmalo y luego edita el ingreso.</p>
        {error && <p className="error" role="alert">{error}</p>}
        <div className="fila-botones">
          <button type="button" className="boton-borde" onClick={async () => setError(await ejecutar(() => omitirEsperado(id), 'Ingreso omitido.', () => omitirEsperado(id, false)))}>No lo recibiré</button>
          <button type="button" className="boton-primario" onClick={async () => setError(await ejecutar(() => confirmarEsperado(id), 'Ingreso recibido.', eliminarMovimiento))}>Ya lo recibí</button>
        </div>
      </div>
    </Hoja>
  )
}
