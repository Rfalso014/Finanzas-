import { useState } from 'react'
import { Pantalla } from '../componentes/Cabecera'
import { COLORES_META } from '../componentes/colores'
import { Desplegable } from '../componentes/Controles'
import { Vacio } from '../componentes/Vacio'
import { resumir, saldo } from '../dominio/contabilidad'
import { diasEntre, nombreMes, type Fecha } from '../dominio/fechas'
import type { Meta } from '../dominio/tipos'
import { useApp } from '../estado/contexto'
import { fraseMeta } from './Inicio'

function plazo(m: Meta, hoy: Fecha): string {
  if (!m.fechaLimite) return ''
  const d = diasEntre(hoy, m.fechaLimite)
  if (d < 0) return 'la fecha ya pasó'
  if (d === 0) return 'vence hoy'
  if (d > 60) return `faltan ${Math.floor(d / 30.4)} meses`
  return d === 1 ? 'queda 1 día' : `quedan ${d} días`
}

/** Anillo de avance. Cerca del final deja siempre un hueco: 99% no debe parecer completa. */
function Avance({ parte, color, imagen }: { parte: number; color: string; imagen?: string }) {
  const lleno = parte >= 1 ? 157.1 : Math.min(parte * 157, 142)
  return (
    <span style={{ position: 'relative', width: 64, height: 64, flex: 'none', display: 'grid', placeItems: 'center' }}>
      <svg viewBox="0 0 60 60" fill="none" strokeWidth="8" strokeLinecap="round" aria-hidden="true" style={{ position: 'absolute', inset: 0, transform: 'rotate(-90deg)' }}>
        <circle cx="30" cy="30" r="25" stroke="var(--linea)" />
        {parte > 0 && <circle cx="30" cy="30" r="25" stroke={color} strokeDasharray={`${lleno} 158`} />}
      </svg>
      {imagen && <img src={imagen} alt="" style={{ width: 40, height: 40, objectFit: 'cover', borderRadius: '50%' }} />}
    </span>
  )
}

export function Ahorros() {
  const { metas, movimientos, hoy, mes, $, abrir } = useApp()
  // Con una sola meta no hay nada que elegir: ya aparece abierta.
  const [abierta, setAbierta] = useState<string | null>(null)
  const vista = abierta ?? (metas.length === 1 ? metas[0]!.id : '')
  const total = metas.reduce((s, m) => s + saldo(movimientos, m.id), 0)
  const delMes = resumir(movimientos, `${mes}-01`, hoy).ahorro

  return (
    <Pantalla titulo="Mis ahorros" portada={metas.length > 0 && (
        <div className="visor">
          <p className="titular">Ya guardaste <span data-cifra>{$(total)}</span></p>
          <p className="tenue">{delMes > 0 ? `${$(delMes)} en ${nombreMes(mes)}. ` : ''}Está aparte de lo que puedes gastar.</p>
        </div>
      )}>
      {metas.length === 0 && <Vacio icono="ahorros" titulo="No hay metas" texto="Crea una para apartar dinero: un viaje, un teléfono, una emergencia…" />}
      <div>
        {metas.map((m, i) => {
          const guardado = saldo(movimientos, m.id)
          const falta = m.objetivo - guardado
          const parte = guardado / m.objetivo
          const cuando = falta > 0 ? plazo(m, hoy) : ''
          return (
            <Desplegable key={m.id} inicio={<Avance parte={parte} color={COLORES_META[i % COLORES_META.length]!} imagen={m.imagen} />} titulo={m.nombre} texto={fraseMeta(parte) + (cuando && `, ${cuando}`)} abierto={vista === m.id} alTocar={() => setAbierta(vista === m.id ? '' : m.id)}>
              {m.descripcion && <p className="tenue">{m.descripcion}</p>}
              <div className="cuadros"><div>Tienes<b>{$(guardado)}</b></div><div>{falta > 0 ? 'Faltan' : falta < 0 ? 'Extra' : 'Meta de'}<b>{$(falta ? Math.abs(falta) : m.objetivo)}</b></div></div>
              <div className="fila-botones">
                {guardado > 0 && <button type="button" aria-label={`Sacar de ${m.nombre}`} className="boton-suave" onClick={() => abrir({ tipo: 'agregar', clase: 'ahorro', metaId: m.id, sacar: true })}>Sacar</button>}
                <button type="button" aria-label={`Guardar en ${m.nombre}`} className="boton-primario" onClick={() => abrir({ tipo: 'agregar', clase: 'ahorro', metaId: m.id })}>{falta > 0 ? 'Guardar' : 'Guardar extra'}</button>
              </div>
              {falta < 0 && <button type="button" className="boton-texto" style={{ width: '100%' }} onClick={() => abrir({ tipo: 'fiesta', metaId: m.id })}>Subir la cantidad de la meta</button>}
              <button type="button" className="boton-texto" style={{ width: '100%', marginBottom: -12 }} onClick={() => abrir({ tipo: 'meta', meta: m })}>Editar meta</button>
            </Desplegable>
          )
        })}
      </div>
      <button type="button" className={metas.length ? 'boton-suave' : 'boton-primario'} onClick={() => abrir({ tipo: 'meta' })}>Crear una meta</button>
    </Pantalla>
  )
}
