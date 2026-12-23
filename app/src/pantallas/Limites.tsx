import { BarraClara, Cifra, Pantalla } from '../componentes/Cabecera'
import { colorCategoria, colorLimite, disco } from '../componentes/colores'
import { Progreso } from '../componentes/Controles'
import { Icono, iconoCategoria } from '../componentes/Icono'
import { Vacio } from '../componentes/Vacio'
import { nombreMes } from '../dominio/fechas'
import { estadoPresupuestos } from '../dominio/presupuestos'
import { CATEGORIAS_GASTO, GENERAL } from '../dominio/tipos'
import { useApp } from '../estado/contexto'

export function Limites() {
  const { presupuestos, movimientos, mesVisto, $, abrir } = useApp()
  const estados = estadoPresupuestos(presupuestos, movimientos, mesVisto)
  const general = estados.find((e) => e.categoria === GENERAL)
  const porCategoria = estados.filter((e) => e.categoria !== GENERAL)
  // Sin límite para todo, la cifra grande suma los límites de cada categoría.
  const total = general ?? { limite: porCategoria.reduce((s, e) => s + e.limite, 0), gastado: porCategoria.reduce((s, e) => s + e.gastado, 0) }
  const queda = total.limite - total.gastado
  const mes = nombreMes(mesVisto)
  const agregar = presupuestos.length <= CATEGORIAS_GASTO.length && (
    <button type="button" className="boton-primario" onClick={() => abrir({ tipo: 'limite' })}>Agregar límite</button>
  )

  return (
    <Pantalla titulo="Límites" conMes arriba={estados.length > 0 && (
      <>
        <Cifra rotulo={queda < 0 ? 'Te pasaste por' : 'Te quedan'} monto={Math.abs(queda)} pie={`de ${$(total.limite)} para ${mes}`} />
        <div style={{ marginTop: 16 }}>
          <BarraClara parte={total.gastado / total.limite} />
          <div className="entre" style={{ marginTop: 7, fontSize: '0.875rem' }}><span>Gastado {$(total.gastado)}</span><b>{Math.floor((total.gastado / total.limite) * 100)}%</b></div>
        </div>
      </>
    )}>
      {estados.length === 0 && <Vacio icono="limites" titulo="Pon tu primer límite" texto="Elige cuánto quieres gastar como máximo al mes y te avisaremos antes de llegar." />}
      {general && (
        <button type="button" className="fila fila-tarjeta" onClick={() => abrir({ tipo: 'limite', categoria: GENERAL })}>
          <span className="crece"><b>Límite para todos los gastos</b><span className="tenue">Toca para cambiarlo</span></span><strong>{$(general.limite)}</strong><Icono nombre="seguir" tamano={20} />
        </button>
      )}
      {porCategoria.length > 0 && (
        <section className="tarjeta">
          <h2>Lo que queda por categoría</h2>
          {porCategoria.map((e) => (
            <button key={e.categoria} type="button" aria-label={`Límite de ${e.categoria}: ${e.restante < 0 ? `te pasaste por ${$(-e.restante)}` : `quedan ${$(e.restante)}`}`} onClick={() => abrir({ tipo: 'limite', categoria: e.categoria })} style={{ display: 'block', width: '100%', padding: '14px 0 6px', border: 0, background: 'none', textAlign: 'left' }}>
              <span className="entre" style={{ marginBottom: 9 }}>
                <span className="insignia" style={disco(colorCategoria(e.categoria))}><Icono nombre={iconoCategoria(e.categoria)} tamano={22} /></span>
                <span className="crece"><b>{e.categoria}</b><span className="tenue" style={{ fontSize: '0.875rem' }}>{Math.floor(e.usado)}% de {$(e.limite)}</span></span>
                <span style={{ textAlign: 'right' }}>
                  <b style={{ display: 'block', fontSize: '1.125rem', lineHeight: 1.3, fontWeight: 800, color: e.restante < 0 ? 'var(--malo)' : undefined }}>{$(Math.abs(e.restante))}</b>
                  <span className="tenue" style={{ fontSize: '0.875rem' }}>{e.restante < 0 ? 'de más' : 'quedan'}</span>
                </span>
              </span>
              <Progreso valor={e.usado} color={colorLimite(e.usado, e.categoria)} />
            </button>
          ))}
        </section>
      )}
      {agregar}
    </Pantalla>
  )
}
