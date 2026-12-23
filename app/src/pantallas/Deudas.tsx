import { useState } from 'react'
import { Pantalla } from '../componentes/Cabecera'
import { AZUL, disco, MORADO, NARANJA, VERDE } from '../componentes/colores'
import { Desplegable, Progreso, Segmentos } from '../componentes/Controles'
import { Vacio } from '../componentes/Vacio'
import { abonar } from '../datos/deudas'
import { eliminarMovimiento } from '../datos/movimientos'
import { abonado } from '../dominio/plan'
import type { Deuda } from '../dominio/tipos'
import { useApp } from '../estado/contexto'

const COLORES = [NARANJA, MORADO, AZUL, VERDE]

export function Deudas() {
  const { deudas, movimientos, $, abrir, ejecutar, avisar } = useApp()
  const [lado, setLado] = useState<Deuda['lado']>(() => (deudas.length && !deudas.some((d) => d.lado === 'pagar') ? 'cobrar' : 'pagar'))
  const [abierta, setAbierta] = useState<string | null>(null)
  const cobro = lado === 'cobrar'
  const falta = (d: Deuda) => d.total - abonado(d, movimientos)
  // Las saldadas van al final.
  const lista = deudas.filter((d) => d.lado === lado).sort((a, b) => Number(falta(a) === 0) - Number(falta(b) === 0))
  const total = lista.reduce((s, d) => s + falta(d), 0)
  const vista = abierta ?? (lista.length === 1 ? lista[0]!.id : '')

  const saldar = async (d: Deuda) => {
    const error = await ejecutar(() => abonar(d.id, falta(d)), `Deuda con ${d.nombre} saldada.`, eliminarMovimiento)
    if (error) avisar({ texto: error })
  }

  return (
    <Pantalla titulo="Deudas y préstamos" volver="/mas" portada={<>
      <Segmentos nombre="Tipo de deuda" opciones={[['pagar', 'Debo'], ['cobrar', 'Me deben']]} activo={lado} alElegir={(l) => { setLado(l); setAbierta(null) }} />
      {lista.length > 0 && (
        <div className="visor">
          <p className="titular">{total === 0 ? 'Todo está saldado' : <>{cobro ? 'Te deben' : 'Debes'} <span data-cifra>{$(total)}</span></>}</p>
          <p className="tenue">Los abonos cambian tu dinero, pero no cuentan como ingreso ni gasto.</p>
        </div>
      )}
      </>}>
      {lista.length === 0 && <Vacio icono="deudas" titulo={cobro ? 'Nadie te debe dinero' : 'No debes dinero'} texto={cobro ? 'Anota aquí lo que prestes para no olvidarlo.' : 'Anota aquí lo que te presten o compres a plazos.'} />}
      <div>
        {lista.map((d) => {
          const resta = falta(d)
          const pagado = d.total - resta
          return (
            <Desplegable key={d.id} inicio={<span className="insignia" style={disco(COLORES[deudas.indexOf(d) % COLORES.length]!)}>{d.nombre.charAt(0).toUpperCase()}</span>} titulo={d.nombre} texto={resta === 0 ? 'Deuda saldada' : pagado ? (cobro ? 'Ya abonó una parte' : 'Ya abonaste una parte') : d.nota || 'Sin abonos'} abierto={vista === d.id} alTocar={() => setAbierta(vista === d.id ? '' : d.id)}>
              {d.nota && <p className="tenue" style={{ marginBottom: 8 }}>{d.nota}</p>}
              <Progreso valor={(pagado / d.total) * 100} color="var(--acento)" />
              <div className="cuadros"><div>Abonado<b>{$(pagado)}</b></div><div>Falta<b>{$(resta)}</b></div></div>
              {resta > 0 && (
                <div className="fila-botones">
                  <button type="button" className="boton-suave" aria-label={`Abonar, ${d.nombre}`} onClick={() => abrir({ tipo: 'abono', deuda: d })}>Abonar</button>
                  <button type="button" className="boton-primario" aria-label={`${cobro ? 'Me pagó todo' : 'Pagué todo'}, ${d.nombre}`} onClick={() => void saldar(d)}>{cobro ? 'Me pagó todo' : 'Pagué todo'}</button>
                </div>
              )}
              <button type="button" className="boton-texto" style={{ width: '100%', marginBottom: -12 }} onClick={() => abrir({ tipo: 'deuda', lado, deuda: d })}>Editar deuda</button>
            </Desplegable>
          )
        })}
      </div>
      <button type="button" className={lista.length ? 'boton-suave' : 'boton-primario'} onClick={() => abrir({ tipo: 'deuda', lado })}>{cobro ? 'Alguien me debe' : 'Le debo a alguien'}</button>
    </Pantalla>
  )
}
