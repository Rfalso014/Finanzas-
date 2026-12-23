import { useApp } from '../estado/contexto'
import { HojaAgregar } from './HojaAgregar'
import { HojaDetalle, HojaEsperado } from './HojaDetalle'
import { HojaEscanear } from './HojaEscanear'
import { HojaFactura } from './HojaFactura'
import { HojaInstalar } from './HojaInstalar'
import { HojaMovimiento } from './HojaMovimiento'
import { HojaRecibo } from './HojaRecibo'
import { HojaSalario } from './HojaSalario'
import { HojaGuardarCopia, HojaLimite, HojaPin, HojaRegla, HojaRestaurar, HojaSaldo } from './HojasAjustes'
import { HojaMeta } from './HojasMeta'
import { HojaAbono, HojaDeuda, HojaFiesta, HojaPago } from './HojasPlan'

/** Muestra el panel que esté abierto. Solo puede haber uno a la vez. */
export function HojaActual() {
  const { hoja: h } = useApp()
  switch (h?.tipo) {
    case 'agregar': return <HojaAgregar inicial={h} />
    case 'movimiento': return <HojaMovimiento clase={h.clase} editar={h.editar} inicial={h.inicial} />
    case 'detalle': return <HojaDetalle id={h.id} />
    case 'esperado': return <HojaEsperado id={h.id} />
    case 'regla': return <HojaRegla regla={h.regla} />
    case 'salario': return <HojaSalario regla={h.regla} />
    case 'meta': return <HojaMeta meta={h.meta} inicial={h.inicial} />
    case 'fiesta': return <HojaFiesta metaId={h.metaId} primera={h.primera} />
    case 'pago': return <HojaPago pago={h.pago} inicial={h.inicial} />
    case 'deuda': return <HojaDeuda lado={h.lado} deuda={h.deuda} monto={h.monto} />
    case 'abono': return <HojaAbono deuda={h.deuda} monto={h.monto} />
    case 'limite': return <HojaLimite categoria={h.categoria} />
    case 'saldo': return <HojaSaldo />
    case 'escanear': return <HojaEscanear />
    case 'recibo': return <HojaRecibo recibo={h.recibo} foto={h.foto} />
    case 'factura': return <HojaFactura id={h.id} />
    case 'pin': return <HojaPin />
    case 'guardarCopia': return <HojaGuardarCopia />
    case 'restaurar': return <HojaRestaurar />
    case 'instalar': return <HojaInstalar />
    default: return null
  }
}
