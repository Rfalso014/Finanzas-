import { Pantalla } from '../componentes/Cabecera'
import { colorCategoria, NARANJA } from '../componentes/colores'
import { Insignia, Progreso } from '../componentes/Controles'
import { iconoCategoria } from '../componentes/Icono'
import { Vacio } from '../componentes/Vacio'
import { estadoPresupuestos, fraseDeLimites, nivelDe, textoNivel } from '../dominio/presupuestos'
import { CATEGORIAS_GASTO, GENERAL, nombreCategoria } from '../dominio/tipos'
import { useApp } from '../estado/contexto'

export function Limites() {
  const { presupuestos, movimientos, mes, ajustes, $, abrir } = useApp()
  const estados = estadoPresupuestos(presupuestos, movimientos, mes)
  const frase = fraseDeLimites(estados, ajustes.umbrales)
  return (
    <Pantalla titulo="Límites" volver="/mas">
      {!frase ? <Vacio icono="limites" titulo="Pon tu primer límite" texto="Elige cuánto quieres gastar como máximo al mes y te avisaremos antes de llegar." /> : (
        <div><p className="titular">{frase.texto}</p><p className="tenue">Toca un límite para cambiarlo o quitarlo.</p></div>
      )}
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
      {presupuestos.length <= CATEGORIAS_GASTO.length && <button type="button" className={frase ? 'boton-suave' : 'boton-primario'} onClick={() => abrir({ tipo: 'limite' })}>Agregar límite</button>}
    </Pantalla>
  )
}
