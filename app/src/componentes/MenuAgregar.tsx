import { useApp, type HojaAbierta } from '../estado/contexto'
import { Hoja } from './Hoja'
import { Icono, type NombreIcono } from './Icono'
import css from './MenuAgregar.module.css'

const OPCIONES: { nombre: string; detalle: string; icono: NombreIcono; tono: 'gasto' | 'azul' | 'ambar'; abre: HojaAbierta }[] = [
  { nombre: 'Gasto', detalle: 'Se descuenta de tu disponible', icono: 'gasto', tono: 'gasto', abre: { tipo: 'movimiento', clase: 'gasto' } },
  { nombre: 'Ingreso', detalle: 'Recibido o pendiente de recibir', icono: 'ingreso', tono: 'azul', abre: { tipo: 'movimiento', clase: 'ingreso' } },
  { nombre: 'Factura de la PC', detalle: 'Escanea el código del lector', icono: 'escanear', tono: 'azul', abre: { tipo: 'escanear' } },
  { nombre: 'Meta de ahorro', detalle: 'Crea un objetivo nuevo', icono: 'ahorros', tono: 'ambar', abre: { tipo: 'meta' } },
]

export function MenuAgregar() {
  const { abrir, cerrar } = useApp()
  return (
    <Hoja titulo="¿Qué quieres agregar?" alCerrar={cerrar}>
      <ul className={css.lista}>
        {OPCIONES.map((o) => (
          <li key={o.nombre}>
            <button type="button" className={css.opcion} onClick={() => abrir(o.abre)}>
              <span className={`${css.icono} ${css[o.tono]}`}><Icono nombre={o.icono} /></span>
              <span className="crece">
                <span className={css.nombre}>{o.nombre}</span>
                <span className="tenue">{o.detalle}</span>
              </span>
              <Icono nombre="seguir" tamano={20} />
            </button>
          </li>
        ))}
      </ul>
    </Hoja>
  )
}
