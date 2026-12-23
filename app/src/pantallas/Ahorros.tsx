import { Cifra, Pantalla } from '../componentes/Cabecera'
import { COLORES_META } from '../componentes/colores'
import { Progreso } from '../componentes/Controles'
import { Vacio } from '../componentes/Vacio'
import { resumir, saldo } from '../dominio/contabilidad'
import { diasEntre, nombreMes, type Fecha } from '../dominio/fechas'
import type { Meta } from '../dominio/tipos'
import { useApp } from '../estado/contexto'

function plazo(m: Meta, hoy: Fecha): string {
  if (!m.fechaLimite) return ''
  const d = diasEntre(hoy, m.fechaLimite)
  if (d < 0) return 'La fecha ya pasó'
  if (d === 0) return 'Vence hoy'
  if (d > 60) return `En ${Math.floor(d / 30.4)} meses`
  return d === 1 ? 'Queda 1 día' : `Quedan ${d} días`
}

export function Ahorros() {
  const { metas, movimientos, hoy, mes, $, abrir } = useApp()
  const total = metas.reduce((s, m) => s + saldo(movimientos, m.id), 0)
  const delMes = resumir(movimientos, `${mes}-01`, hoy).ahorro
  const pie = delMes > 0 ? `Apartaste ${$(delMes)} en ${nombreMes(mes)}` : delMes < 0 ? `Sacaste ${$(-delMes)} más de lo que guardaste este mes` : 'Está aparte de lo que puedes gastar'

  return (
    <Pantalla titulo="Ahorros" arriba={<Cifra rotulo="Guardado en tus metas" monto={total} pie={pie} />}>
      <button type="button" className="boton-primario" onClick={() => abrir({ tipo: 'meta' })}>Nueva meta</button>
      {metas.length === 0 && <Vacio icono="ahorros" titulo="No hay metas" texto="Crea una para apartar dinero y ver cuánto te falta." />}
      {metas.map((m, i) => {
        const guardado = saldo(movimientos, m.id)
        const falta = m.objetivo - guardado
        const cuando = plazo(m, hoy)
        return (
          <section key={m.id} className="tarjeta" aria-label={m.nombre}>
            <button type="button" aria-label={`Editar ${m.nombre}`} onClick={() => abrir({ tipo: 'meta', meta: m })} style={{ width: '100%', padding: 0, display: 'flex', alignItems: 'center', gap: 12, border: 0, background: 'none', textAlign: 'left' }}>
              {m.imagen && <img src={m.imagen} alt="" style={{ width: 52, height: 52, flex: 'none', objectFit: 'cover', borderRadius: 16 }} />}
              <span className="crece"><b style={{ fontSize: '1.125rem', lineHeight: 1.3, fontWeight: 700 }}>{m.nombre}</b><span className="tenue" style={{ fontSize: '0.875rem' }}>{$(guardado)} de {$(m.objetivo)}</span></span>
              {/* Se redondea hacia abajo: 99.9 % no debe parecer una meta cumplida. */}
              <b style={{ fontSize: '2.125rem', lineHeight: 1, fontWeight: 800, letterSpacing: '-0.04em' }}>{Math.floor((guardado / m.objetivo) * 100)}%</b>
            </button>
            <div style={{ margin: '14px 0 8px' }}><Progreso valor={(guardado / m.objetivo) * 100} color={COLORES_META[i % COLORES_META.length]!} alto={22} /></div>
            <div className="entre" style={{ fontSize: '0.9375rem' }}><b>{falta > 0 ? `Faltan ${$(falta)}` : 'Meta cumplida'}</b>{falta > 0 && <span className="tenue">{cuando}</span>}</div>
            {m.descripcion && <p className="tenue" style={{ marginTop: 4, overflowWrap: 'anywhere' }}>{m.descripcion}</p>}
            <div className="fila-botones" style={{ marginTop: 12 }}>
              {guardado > 0 && <button type="button" aria-label={`Sacar de ${m.nombre}`} className="boton-borde" onClick={() => abrir({ tipo: 'agregar', clase: 'ahorro', metaId: m.id, sacar: true })}>Sacar</button>}
              {falta > 0 && <button type="button" aria-label={`Guardar en ${m.nombre}`} className="boton-suave" onClick={() => abrir({ tipo: 'agregar', clase: 'ahorro', metaId: m.id })}>Guardar</button>}
            </div>
          </section>
        )
      })}
    </Pantalla>
  )
}
