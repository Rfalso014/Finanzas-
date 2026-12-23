import { useState } from 'react'
import { Chips, Formulario } from '../componentes/Controles'
import { Hoja } from '../componentes/Hoja'
import { agruparLineas, descartarFactura, registrarFactura } from '../datos/facturas'
import { eliminarMovimiento } from '../datos/movimientos'
import { sugerirCategoria } from '../dominio/clasificar'
import type { Factura } from '../dominio/factura'
import { fechaLarga, mesDe } from '../dominio/fechas'
import { gastadoEn } from '../dominio/presupuestos'
import { CATEGORIAS_GASTO, METODOS, nombreCategoria } from '../dominio/tipos'
import { useApp } from '../estado/contexto'

/** Recién guardada, la factura tarda un instante en llegar a la pantalla: se espera a tenerla. */
export function HojaFactura({ id }: { id: string }) {
  const f = useApp().facturas.find((x) => x.id === id)
  return f ? <Revision f={f} /> : null
}

function Revision({ f }: { f: Factura }) {
  const { movimientos, presupuestos, $, $real, cerrar, ejecutar } = useApp()
  const { id } = f
  const [modo, setModo] = useState<'categorias' | 'uno'>('categorias')
  const [categorias, setCategorias] = useState(() => f.lineas.map((l) => sugerirCategoria(l.descripcion)))
  const [unica, setUnica] = useState('Alimentación')
  const [metodo, setMetodo] = useState<string>('Tarjeta')

  const gastos = agruparLineas(f, modo === 'uno' ? f.lineas.map(() => unica) : categorias)
  const opciones = CATEGORIAS_GASTO.map((c) => <option key={c} value={c}>{nombreCategoria(c)}</option>)
  const pasados = gastos.flatMap((g) => {
    const limite = presupuestos.find((p) => p.categoria === g.categoria)?.limite
    const exceso = limite ? gastadoEn(movimientos, mesDe(f.fecha), g.categoria) + g.monto - limite : 0
    return exceso > 0 ? [`Con esta factura pasas el límite de ${nombreCategoria(g.categoria)} por ${$real(exceso)}.`] : []
  })
  const extranjera = f.moneda !== 'DOP'

  return (
    <Hoja titulo="Factura recibida" alCerrar={cerrar}>
      <Formulario
        boton={gastos.length === 1 ? 'Registrar 1 gasto' : `Registrar ${gastos.length} gastos`}
        alEnviar={() => ejecutar(() => registrarFactura(id, gastos, metodo), `Factura de ${$(f.totalCentavos)} registrada.`, async (ids) => { for (const i of ids) await eliminarMovimiento(i) })}
      >
        <div>
          <p className="cifra">{$real(f.totalCentavos)}</p>
          <p className="tenue">{f.comercio}, {fechaLarga(f.fecha)}{f.ncf && `. NCF ${f.ncf}`}</p>
        </div>
        {extranjera && <p className="error">Esta factura está en {f.moneda}. La app no convierte monedas: revisa el total antes de registrarla.</p>}
        <div className="segmentos" role="group" aria-label="Cómo registrarla">
          <button type="button" aria-pressed={modo === 'categorias'} className={modo === 'categorias' ? 'activo' : ''} onClick={() => setModo('categorias')}>Por categoría</button>
          <button type="button" aria-pressed={modo === 'uno'} className={modo === 'uno' ? 'activo' : ''} onClick={() => setModo('uno')}>Un solo gasto</button>
        </div>
        {modo === 'uno' ? (
          <label className="campo"><span>Categoría</span><select value={unica} onChange={(e) => setUnica(e.target.value)}>{opciones}</select></label>
        ) : (
          <div>
            {f.lineas.map((l, i) => (
              <div key={i} style={{ padding: '12px 0', borderTop: '1px solid var(--linea)' }}>
                <div className="entre"><span className="crece">{l.descripcion}{l.cantidad !== '1' && <span className="tenue"> × {l.cantidad}</span>}</span><b>{$real(l.totalCentavos)}</b></div>
                <label className="campo" style={{ marginTop: 6 }}>
                  <select aria-label={`Categoría de ${l.descripcion}`} value={categorias[i]} onChange={(e) => setCategorias(categorias.map((c, j) => (j === i ? e.target.value : c)))}>{opciones}</select>
                </label>
              </div>
            ))}
          </div>
        )}
        <div><span className="rotulo">Método de pago</span><Chips nombre="Método de pago" opciones={METODOS} activos={[metodo as never]} alElegir={setMetodo} /></div>
        <p className="pista">{pasados.join(' ') || gastos.map((g) => `${nombreCategoria(g.categoria)}: ${$real(g.monto)}`).join('. ') + '.'}</p>
        {f.estado === 'pendiente' && <button type="button" className="boton-texto" onClick={() => void ejecutar(() => descartarFactura(id), 'Factura descartada.')}>Descartar factura</button>}
      </Formulario>
    </Hoja>
  )
}
