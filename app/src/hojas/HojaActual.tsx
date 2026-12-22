import { MenuAgregar } from '../componentes/MenuAgregar'
import { useApp } from '../estado/contexto'
import { HojaDetalle, HojaEsperado } from './HojaDetalle'
import { HojaEscanear } from './HojaEscanear'
import { HojaFactura } from './HojaFactura'
import { HojaInstalar } from './HojaInstalar'
import { HojaMovimiento } from './HojaMovimiento'
import { HojaGuardarCopia, HojaLimite, HojaPin, HojaRegla, HojaRestaurar, HojaSaldo } from './HojasAjustes'
import { HojaAhorro, HojaMeta } from './HojasMeta'

/** Muestra el panel que esté abierto. Solo puede haber uno a la vez. */
export function HojaActual() {
  const { hoja: h } = useApp()
  switch (h?.tipo) {
    case 'menu': return <MenuAgregar />
    case 'movimiento': return <HojaMovimiento clase={h.clase} editar={h.editar} />
    case 'detalle': return <HojaDetalle id={h.id} />
    case 'esperado': return <HojaEsperado id={h.id} />
    case 'regla': return <HojaRegla regla={h.regla} />
    case 'meta': return <HojaMeta meta={h.meta} />
    case 'ahorro': return <HojaAhorro meta={h.meta} sentido={h.sentido} />
    case 'limite': return <HojaLimite categoria={h.categoria} />
    case 'saldo': return <HojaSaldo />
    case 'escanear': return <HojaEscanear />
    case 'factura': return <HojaFactura id={h.id} />
    case 'pin': return <HojaPin />
    case 'guardarCopia': return <HojaGuardarCopia />
    case 'restaurar': return <HojaRestaurar />
    case 'instalar': return <HojaInstalar />
    default: return null
  }
}
