import { Progreso } from '../componentes/Controles'
import { Icono } from '../componentes/Icono'
import { Vacio } from '../componentes/Vacio'
import { resumir, saldo } from '../dominio/contabilidad'
import { diasEntre, nombreMes } from '../dominio/fechas'
import type { Meta } from '../dominio/tipos'
import { useApp } from '../estado/contexto'

export function Ahorros() {
  const { metas, movimientos, hoy, mes, $, abrir } = useApp()
  const total = metas.reduce((s, m) => s + saldo(movimientos, m.id), 0)
  const delMes = resumir(movimientos, `${mes}-01`, hoy).ahorro

  const plazo = (m: Meta) => {
    if (!m.fechaLimite) return 'Sin fecha límite'
    const d = diasEntre(hoy, m.fechaLimite)
    if (d < 0) return 'La fecha ya pasó'
    if (d === 0) return 'Vence hoy'
    if (d > 60) return `Faltan ${Math.floor(d / 30.4)} meses`
    return d === 1 ? 'Falta 1 día' : `Faltan ${d} días`
  }

  return (
    <main className="pantalla">
      <header className="encabezado">
        <h1>Ahorros</h1>
        <button type="button" className="boton-texto" onClick={() => abrir({ tipo: 'meta' })}>Nueva meta</button>
      </header>
      {metas.length === 0 ? <Vacio icono="ahorros" titulo="No hay metas" texto="Crea una para apartar dinero y ver cuánto te falta." /> : (
        <section className="tarjeta">
          <span className="tenue">Guardado en tus metas</span>
          <p className="cifra">{$(total)}</p>
          <p className="tenue" style={{ marginTop: 4 }}>
            {delMes >= 0 ? `Apartaste ${$(delMes)} en ${nombreMes(mes)}.` : `Retiraste ${$(-delMes)} más de lo que apartaste en ${nombreMes(mes)}.`} Este dinero no aparece como disponible.
          </p>
        </section>
      )}
      {metas.map((m) => {
        const guardado = saldo(movimientos, m.id)
        const falta = m.objetivo - guardado
        const p = (guardado / m.objetivo) * 100
        return (
          <section key={m.id} className="tarjeta" aria-label={m.nombre}>
            <button type="button" onClick={() => abrir({ tipo: 'meta', meta: m })} aria-label={`Editar ${m.nombre}`} style={{ width: '100%', padding: 0, display: 'flex', alignItems: 'center', gap: 14, border: 0, background: 'none', textAlign: 'left' }}>
              {m.imagen ? <img src={m.imagen} alt="" style={{ width: 56, height: 56, flex: 'none', objectFit: 'cover', borderRadius: 18 }} /> : <span className="insignia ahorro" style={{ width: 56, height: 56, borderRadius: 18 }}><Icono nombre="ahorros" tamano={28} /></span>}
              <span className="crece"><b style={{ fontSize: '1.125rem' }}>{m.nombre}</b><span className="tenue">{plazo(m)}</span>{m.descripcion && <span className="tenue" style={{ display: 'block' }}>{m.descripcion}</span>}</span>
              {/* Se redondea hacia abajo: 99.9 % no debe parecer una meta cumplida. */}
              <span style={{ fontSize: '1.375rem', fontWeight: 640 }}>{Math.floor(p)}%</span>
            </button>
            <Progreso valor={p} color="var(--grafico-2)" />
            <div className="entre" style={{ margin: '8px 0 12px', fontSize: '0.875rem', alignItems: 'flex-start' }}>
              <span><b>{$(guardado)}</b> <span className="tenue">de {$(m.objetivo)}</span></span>
              <span className="tenue" style={{ textAlign: 'right' }}>{falta > 0 ? `Faltan ${$(falta)}` : 'Meta cumplida'}</span>
            </div>
            <div className="fila-botones">
              <button type="button" aria-label={`Agregar a ${m.nombre}`} className="boton-suave" onClick={() => abrir({ tipo: 'ahorro', meta: m, sentido: 'aportar' })}>Agregar</button>
              <button type="button" aria-label={`Retirar de ${m.nombre}`} className="boton-borde" onClick={() => abrir({ tipo: 'ahorro', meta: m, sentido: 'retirar' })}>Retirar</button>
            </div>
          </section>
        )
      })}
    </main>
  )
}
