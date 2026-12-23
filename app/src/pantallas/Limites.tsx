import { Pantalla } from '../componentes/Cabecera'
import { colorCategoria, NARANJA } from '../componentes/colores'
import { Insignia, Ir, Progreso } from '../componentes/Controles'
import { iconoCategoria } from '../componentes/Icono'
import { Vacio } from '../componentes/Vacio'
import { estadoPresupuestos, fraseDeLimites, gastadoEn, nivelDe, textoNivel } from '../dominio/presupuestos'
import { GENERAL, nombreCategoria } from '../dominio/tipos'
import { useApp } from '../estado/contexto'

export function Limites() {
  const { presupuestos, categorias, movimientos, mes, ajustes, $, abrir } = useApp()
  const estados = estadoPresupuestos(presupuestos, movimientos, mes)
  const frase = fraseDeLimites(estados, ajustes.umbrales)
  // Lo que ya gastaste en categorías sin límite, para que ninguna pase desapercibida.
  const sueltas = categorias.map((c) => ({ c, monto: gastadoEn(movimientos, mes, c) })).filter((x) => x.monto > 0 && !presupuestos.some((p) => p.categoria === x.c)).sort((a, b) => b.monto - a.monto)
  return (
    <Pantalla titulo="Límites" volver="/mas" portada={frase && <div className="visor"><p className="titular">{frase.texto}</p><p className="tenue">Toca un límite para cambiarlo o quitarlo.</p></div>}>
      {!frase && <Vacio icono="limites" titulo="Pon tu primer límite" texto="Elige cuánto quieres gastar como máximo al mes y te avisaremos antes de llegar." />}
      <div className="lineas">
        {estados.map((e) => {
          const general = e.categoria === GENERAL
          const nivel = nivelDe(e, ajustes.umbrales)
          const color = general ? NARANJA : colorCategoria(e.categoria)
          return (
            <button key={e.categoria} type="button" className="fila" style={{ alignItems: 'flex-start', padding: '16px 0' }} onClick={() => abrir({ tipo: 'limite', categoria: e.categoria })}>
              <Insignia icono={general ? 'limites' : iconoCategoria(e.categoria)} color={color} />
              <span className="crece">
                <b>{general ? 'Todos los gastos' : nombreCategoria(e.categoria)}</b>
                <span className={`tenue ${nivel === 'bien' ? '' : nivel}`} style={{ display: 'block', marginBottom: 8 }}>{e.restante > 0 && nivel === 'ojo' ? `Solo te quedan ${$(e.restante)}` : <>{textoNivel(e, ajustes.umbrales)}{e.restante > 0 ? `, te quedan ${$(e.restante)}` : e.restante < 0 ? ` por ${$(-e.restante)}` : ''}</>}</span>
                <Progreso valor={e.usado} color={color} />
              </span>
            </button>
          )
        })}
      </div>
      {sueltas.length > 0 && (
        <section>
          <h2>Sin límite</h2>
          <div className="lineas">{sueltas.map(({ c, monto }) => <Ir key={c} icono={iconoCategoria(c)} color={colorCategoria(c)} titulo={nombreCategoria(c)} texto={`Llevas ${$(monto)} este mes`} alTocar={() => abrir({ tipo: 'limite', categoria: c })} />)}</div>
        </section>
      )}
      <button type="button" className={frase ? 'boton-suave' : 'boton-primario'} onClick={() => abrir({ tipo: 'limite' })}>Agregar límite</button>
    </Pantalla>
  )
}
