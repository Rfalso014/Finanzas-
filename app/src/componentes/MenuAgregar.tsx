import { Hoja } from './Hoja'
import { Icono, type NombreIcono } from './Icono'
import css from './MenuAgregar.module.css'

// 'fase' indica cuándo se activa cada opción. Al construirla, se cambia por su acción real.
const OPCIONES: { nombre: string; icono: NombreIcono; tono: 'gasto' | 'azul' | 'ambar'; fase: number }[] = [
  { nombre: 'Gasto', icono: 'gasto', tono: 'gasto', fase: 2 },
  { nombre: 'Ingreso', icono: 'ingreso', tono: 'azul', fase: 2 },
  { nombre: 'Meta de ahorro', icono: 'ahorros', tono: 'ambar', fase: 5 },
  { nombre: 'Factura de la PC', icono: 'escanear', tono: 'azul', fase: 9 },
]

export function MenuAgregar({ abierto, alCerrar }: { abierto: boolean; alCerrar: () => void }) {
  return (
    <Hoja titulo="¿Qué quieres agregar?" abierta={abierto} alCerrar={alCerrar}>
      <ul className={css.lista}>
        {OPCIONES.map((o) => (
          <li key={o.nombre}>
            <button type="button" className={css.opcion} disabled>
              <span className={`${css.icono} ${css[o.tono]}`}><Icono nombre={o.icono} /></span>
              <span>
                <span className={css.nombre}>{o.nombre}</span>
                <span className="tenue">Disponible en la fase {o.fase}</span>
              </span>
            </button>
          </li>
        ))}
      </ul>
    </Hoja>
  )
}
