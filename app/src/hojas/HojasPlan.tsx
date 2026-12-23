import { useState } from 'react'
import { Campo, CampoMonto, Chips, Formulario, Interruptor } from '../componentes/Controles'
import { Hoja } from '../componentes/Hoja'
import { abonar, eliminarDeuda, guardarDeuda } from '../datos/deudas'
import { eliminarMovimiento } from '../datos/movimientos'
import { eliminarPago, guardarPago, primerMes } from '../datos/pagos'
import { aTexto, leerMonto } from '../dominio/dinero'
import { nombreMes } from '../dominio/fechas'
import { abonado } from '../dominio/plan'
import { CATEGORIAS_GASTO, METODOS, nombreCategoria, type Deuda, type PagoFijo } from '../dominio/tipos'
import { useApp } from '../estado/contexto'

export function HojaPago({ pago }: { pago?: PagoFijo }) {
  const { mes, cerrar, ejecutar } = useApp()
  const [nombre, setNombre] = useState(pago?.nombre ?? '')
  const [monto, setMonto] = useState(pago ? aTexto(pago.monto) : '')
  const [dia, setDia] = useState(pago ? String(pago.dia) : '')
  const [categoria, setCategoria] = useState(pago?.categoria ?? 'Servicios')
  const [metodo, setMetodo] = useState(pago?.metodo ?? 'Efectivo')
  const d = Number(dia)
  const diaValido = d >= 1 && d <= 31
  const desde = pago?.desde ?? (diaValido ? primerMes(d) : mes)
  return (
    <Hoja titulo={pago ? 'Editar pago fijo' : 'Nuevo pago fijo'} alCerrar={cerrar}>
      <Formulario boton={pago ? 'Guardar cambios' : 'Crear pago fijo'} listo={!!nombre.trim() && !!leerMonto(monto) && diaValido}
        alEnviar={() => ejecutar(() => guardarPago({ nombre, monto: leerMonto(monto) ?? 0, dia: d, categoria, metodo }, pago?.id), `${nombre.trim()} guardado.`)}>
        <CampoMonto rotulo="Cuánto pagas cada mes" valor={monto} alCambiar={setMonto} />
        <Campo rotulo="Nombre del pago"><input value={nombre} maxLength={40} placeholder="Ej.: Internet" onChange={(e) => setNombre(e.target.value)} /></Campo>
        <div className="dos">
          <Campo rotulo="Día del mes"><input inputMode="numeric" autoComplete="off" maxLength={2} placeholder="1 a 31" value={dia} onChange={(e) => setDia(e.target.value.replace(/\D/g, ''))} /></Campo>
          <Campo rotulo="Categoría"><select value={categoria} onChange={(e) => setCategoria(e.target.value)}>{CATEGORIAS_GASTO.map((c) => <option key={c} value={c}>{nombreCategoria(c)}</option>)}</select></Campo>
        </div>
        <div><span className="rotulo">Se paga con</span><Chips nombre="Se paga con" opciones={METODOS} activos={[metodo as never]} alElegir={setMetodo} /></div>
        {d > 31 && <p className="error" role="alert">El día debe estar entre 1 y 31.</p>}
        <p className="pista">{desde > mes ? `Empieza a contar en ${nombreMes(desde)}, porque el día ${d} de este mes ya pasó.` : 'Se resta de lo que puedes gastar hasta que lo marques como pagado.'}{d > 28 && ' En los meses más cortos será el último día.'}</p>
        {pago && <button type="button" className="boton-peligro" onClick={() => void ejecutar(() => eliminarPago(pago.id), `${pago.nombre} eliminado.`, () => eliminarPago(pago.id, false))}>Eliminar pago fijo</button>}
      </Formulario>
    </Hoja>
  )
}

export function HojaDeuda({ lado, deuda }: { lado: Deuda['lado']; deuda?: Deuda }) {
  const { cerrar, ejecutar } = useApp()
  const [nombre, setNombre] = useState(deuda?.nombre ?? '')
  const [monto, setMonto] = useState(deuda ? aTexto(deuda.total) : '')
  const [nota, setNota] = useState(deuda?.nota ?? '')
  const [mueve, setMueve] = useState(false)
  const cobro = lado === 'cobrar'
  return (
    <Hoja titulo={deuda ? 'Editar deuda' : cobro ? 'Alguien me debe' : 'Le debo a alguien'} alCerrar={cerrar}>
      <Formulario boton={deuda ? 'Guardar cambios' : 'Crear deuda'} listo={!!nombre.trim() && !!leerMonto(monto)}
        alEnviar={() => ejecutar(() => guardarDeuda({ nombre, nota: nota.trim() || undefined, lado, total: leerMonto(monto) ?? 0 }, mueve, deuda?.id), `Deuda de ${nombre.trim()} guardada.`)}>
        <CampoMonto rotulo={deuda ? 'Monto total' : 'Monto'} valor={monto} alCambiar={setMonto} />
        <Campo rotulo="Nombre de la persona"><input value={nombre} maxLength={40} onChange={(e) => setNombre(e.target.value)} /></Campo>
        <Campo rotulo="Nota (opcional)"><input value={nota} maxLength={100} placeholder="Ej.: Almuerzo del grupo" onChange={(e) => setNota(e.target.value)} /></Campo>
        {!deuda && <Interruptor nombre={cobro ? 'Le presté el dinero hoy' : 'Me dieron el dinero hoy'} detalle={cobro ? 'Se resta de tu dinero disponible' : 'Se suma a tu dinero disponible'} activo={mueve} alCambiar={() => setMueve(!mueve)} />}
        {deuda && <button type="button" className="boton-peligro" onClick={() => void ejecutar(() => eliminarDeuda(deuda.id), `Deuda de ${deuda.nombre} eliminada.`, () => eliminarDeuda(deuda.id, false))}>Eliminar deuda</button>}
      </Formulario>
    </Hoja>
  )
}

export function HojaAbono({ deuda }: { deuda: Deuda }) {
  const { movimientos, disponible, $, $real, cerrar, ejecutar } = useApp()
  const [monto, setMonto] = useState('')
  const n = leerMonto(monto) ?? 0
  const falta = deuda.total - abonado(deuda, movimientos)
  const cobro = deuda.lado === 'cobrar'
  return (
    <Hoja titulo={cobro ? `Abono de ${deuda.nombre}` : `Abono a ${deuda.nombre}`} alCerrar={cerrar}>
      <Formulario boton="Guardar abono" listo={n > 0 && n <= falta} alEnviar={() => ejecutar(() => abonar(deuda.id, n), `Abono de ${$(n)} guardado.`, eliminarMovimiento)}>
        <CampoMonto rotulo="¿Cuánto?" valor={monto} alCambiar={setMonto} />
        <button type="button" className="boton-borde" onClick={() => setMonto(aTexto(falta))}>Todo lo que falta: {$real(falta)}</button>
        <p className="pista">{n > falta ? `Solo faltan ${$real(falta)}.` : `Faltarán ${$real(falta - n)}. Tu dinero pasará a ${$real(disponible + (cobro ? n : -n))}.`}</p>
      </Formulario>
    </Hoja>
  )
}

const PAPEL = ['#d99a00', '#8a63e0', '#2f86eb', '#dd4f93', '#12a071']

export function HojaFiesta({ nombre }: { nombre: string }) {
  const { cerrar } = useApp()
  return (
    <Hoja titulo="¡Meta cumplida!" alCerrar={cerrar}>
      <div className="confeti" aria-hidden="true">
        {Array.from({ length: 34 }, (_, i) => <i key={i} style={{ left: `${(i * i * 53 + i * 97) % 100}%`, width: 9 + (i % 3) * 3, height: 9 + (i % 3) * 3, borderRadius: i % 3 ? 3 : '50%', background: PAPEL[i % PAPEL.length], animationDuration: `${1 + (i % 5) * 0.25}s` }} />)}
      </div>
      <div className="formulario"><p>Ya reuniste todo para <b>{nombre}</b>. Cuando lo vayas a usar, toca «Sacar» en la meta y registra el gasto.</p><button type="button" className="boton-primario" onClick={cerrar}>Seguir</button></div>
    </Hoja>
  )
}
