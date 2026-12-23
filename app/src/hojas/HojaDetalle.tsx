import { useState } from 'react'
import { Insignia } from '../componentes/Controles'
import { aspecto } from '../componentes/FilaMovimiento'
import { Hoja } from '../componentes/Hoja'
import { SelectorCategoria } from '../componentes/SelectorCategoria'
import { editarMovimiento, eliminarMovimiento, restaurarMovimiento } from '../datos/movimientos'
import { confirmarEsperado, omitirEsperado } from '../datos/recurrentes'
import { cuandoFue, fechaLarga, mesDe } from '../dominio/fechas'
import { nombreCategoria } from '../dominio/tipos'
import { useApp } from '../estado/contexto'

export function HojaDetalle({ id }: { id: string }) {
  const { movimientos, hoy, $, abrir, cerrar, ejecutar } = useApp()
  const [error, setError] = useState<string | null>(null)
  const m = movimientos.find((x) => x.id === id)
  if (!m) return null
  const [icono, color] = aspecto(m)
  const cuando = mesDe(m.fecha) === mesDe(hoy) ? cuandoFue(m.fecha, hoy) : fechaLarga(m.fecha)
  const datos = [
    ['Categoría', m.tipo === 'ingreso' && nombreCategoria(m.categoria)], ['Tipo de gasto', m.tipoGasto === 'Fijo' && m.tipoGasto],
    ['Frecuencia', m.frecuencia], ['Notas', m.notas],
  ].filter(([, v]) => v)
  // Si después se editó el monto, la diferencia se muestra para que la lista siga cuadrando.
  const ajuste = m.productos?.length ? m.monto - m.productos.reduce((s, p) => s + p.monto, 0) : 0
  const productos = [...(m.productos ?? []), ...(ajuste ? [{ nombre: 'Ajuste', monto: ajuste }] : [])]
  const editar = () => (m.tipo === 'apertura' ? abrir({ tipo: 'saldo' }) : abrir({ tipo: 'movimiento', clase: m.tipo as 'gasto' | 'ingreso', editar: m }))

  const cambiarCategoria = async (categoria: string) => {
    if (categoria === m.categoria) return
    // Si se llamaba como su categoría, el nombre cambia con ella.
    const heredado = m.descripcion === m.categoria || m.descripcion === nombreCategoria(m.categoria)
    setError(await ejecutar(
      () => editarMovimiento(id, { categoria, ...(heredado && { descripcion: nombreCategoria(categoria) }) }),
      `Ahora está en ${nombreCategoria(categoria)}.`,
      (antes) => editarMovimiento(id, { categoria: antes.categoria, descripcion: antes.descripcion }),
    ))
  }

  return (
    <Hoja titulo={m.descripcion} alCerrar={cerrar}>
      <div className="formulario">
        <div className="ticket">
        <div style={{ display: 'grid', justifyItems: 'center', textAlign: 'center' }}>
          <Insignia icono={icono} color={color} />
          <p className="cifra" style={{ marginTop: 6 }}>{$(m.monto)}</p>
          <p className="tenue">{cuando}{m.metodo && `, ${m.metodo.toLowerCase()}`}</p>
        </div>
        {datos.length > 0 && <div className="corte">{datos.map(([a, b]) => <div key={String(a)} className="dato"><span className="tenue">{a}</span><span className="crece">{b}</span></div>)}</div>}
        {productos.length > 0 && <div className="corte"><b>Productos</b>{productos.map((p, i) => <div key={i} className="dato"><span className="crece">{p.nombre}</span><span>{$(p.monto)}</span></div>)}</div>}
        </div>
        {m.tipo === 'gasto' && <div className="pila"><b>Cambiar categoría</b><SelectorCategoria valor={m.categoria ?? 'Otros'} alElegir={(c) => void cambiarCategoria(c)} /></div>}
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
        <div className="ticket"><p className="cifra">{$(e.monto)}</p><p>{e.descripcion}</p>
        <div className="corte">
          <div className="dato"><span className="tenue">Fecha esperada</span><span>{fechaLarga(e.fecha)}</span></div>
          <div className="dato"><span className="tenue">Frecuencia</span><span>{e.frecuencia}</span></div>
        </div></div>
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
