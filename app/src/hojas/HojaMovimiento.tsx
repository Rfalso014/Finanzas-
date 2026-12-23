import { useState } from 'react'
import { Campo, CampoMonto, Chips, Formulario } from '../componentes/Controles'
import { Hoja } from '../componentes/Hoja'
import { crearMovimiento, editarMovimiento, eliminarMovimiento } from '../datos/movimientos'
import { crearEsperado, crearRegla } from '../datos/recurrentes'
import { aTexto, leerMonto } from '../dominio/dinero'
import { fechaLarga, mesDe } from '../dominio/fechas'
import { gastadoEn } from '../dominio/presupuestos'
import { CATEGORIAS_GASTO, CATEGORIAS_INGRESO, FRECUENCIAS, METODOS, nombreCategoria, TIPOS_GASTO, type Frecuencia, type Movimiento } from '../dominio/tipos'
import { useApp } from '../estado/contexto'

export function HojaMovimiento({ clase, editar, inicial }: { clase: 'gasto' | 'ingreso'; editar?: Movimiento; inicial?: { monto: string; categoria: string; metodo?: string; descripcion?: string; fecha?: string } }) {
  const { hoy, disponible, movimientos, presupuestos, $, $real, ejecutar, cerrar } = useApp()
  const esGasto = clase === 'gasto'
  const [monto, setMonto] = useState(editar ? aTexto(editar.monto) : inicial?.monto ?? '')
  const [descripcion, setDescripcion] = useState(editar?.descripcion ?? inicial?.descripcion ?? '')
  const [categoria, setCategoria] = useState(editar?.categoria ?? inicial?.categoria ?? (esGasto ? 'Alimentación' : 'Salario'))
  const [fecha, setFecha] = useState(editar?.fecha ?? inicial?.fecha ?? hoy)
  const [tipoGasto, setTipoGasto] = useState(editar?.tipoGasto ?? 'Variable')
  const [frecuencia, setFrecuencia] = useState<Frecuencia>(editar?.frecuencia ?? 'Ocasional')
  const [metodo, setMetodo] = useState(editar?.metodo ?? inicial?.metodo ?? 'Efectivo')
  const [notas, setNotas] = useState(editar?.notas ?? '')

  const centavos = leerMonto(monto) ?? 0
  const pendiente = !esGasto && !editar && fecha > hoy
  const recurrente = !esGasto && !editar && frecuencia !== 'Ocasional'

  /** Dice qué pasará al guardar, antes de guardar. */
  const pista = () => {
    if (!esGasto) {
      const cuando = pendiente ? `Queda pendiente hasta el ${fechaLarga(fecha)}. No cambia tu disponible.` : `Tu disponible pasará a ${$real(disponible - (editar?.monto ?? 0) + centavos)}.`
      return recurrente ? `${cuando} Los próximos pagos quedarán pendientes hasta que los confirmes.` : cuando
    }
    const limite = presupuestos.find((p) => p.categoria === categoria)?.limite
    if (!limite || !fecha) return `Disponible después: ${$real(disponible + (editar?.monto ?? 0) - centavos)}.`
    const mes = mesDe(fecha)
    const previo = editar && editar.categoria === categoria && mesDe(editar.fecha) === mes ? editar.monto : 0
    const queda = limite - (gastadoEn(movimientos, mes, categoria) - previo + centavos)
    return queda < 0 ? `Con este gasto pasas el límite de ${nombreCategoria(categoria)} por ${$real(-queda)}.` : `Te quedarán ${$real(queda)} para ${nombreCategoria(categoria)} ese mes.`
  }

  const guardar = () => {
    const comunes = { monto: centavos, fecha, descripcion: descripcion.trim() || nombreCategoria(categoria), categoria, notas: notas.trim() || undefined }
    const texto = `${esGasto ? 'Gasto' : 'Ingreso'} de ${$(centavos)} ${editar ? 'actualizado' : 'guardado'}.`
    if (editar) {
      return ejecutar(
        () => editarMovimiento(editar.id, { ...comunes, ...(esGasto && { tipoGasto, metodo }) }),
        texto,
        ({ monto, fecha, descripcion, categoria, tipoGasto, metodo, notas }) => editarMovimiento(editar.id, { monto, fecha, descripcion, categoria, tipoGasto, metodo, notas }),
      )
    }
    if (esGasto) return ejecutar(() => crearMovimiento({ ...comunes, tipo: 'gasto', tipoGasto, metodo }), texto, eliminarMovimiento)
    const { descripcion: d, ...resto } = comunes
    if (frecuencia !== 'Ocasional') return ejecutar(() => crearRegla({ descripcion: d, monto: centavos, categoria, frecuencia, inicio: fecha }), `Ingreso ${frecuencia.toLowerCase()} guardado.`)
    if (pendiente) return ejecutar(() => crearEsperado({ descripcion: d, monto: centavos, categoria, fecha }), 'Ingreso guardado como pendiente.')
    return ejecutar(() => crearMovimiento({ ...resto, descripcion: d, tipo: 'ingreso', frecuencia }), texto, eliminarMovimiento)
  }

  return (
    <Hoja titulo={`${editar ? 'Editar' : 'Registrar'} ${clase}`} alCerrar={cerrar}>
      <Formulario boton={editar ? 'Guardar cambios' : `Guardar ${clase}`} alEnviar={guardar} listo={centavos > 0}>
        <CampoMonto valor={monto} alCambiar={setMonto} />
        <Campo rotulo="Descripción">
          <input value={descripcion} maxLength={80} placeholder={esGasto ? 'Ej.: Supermercado' : 'Ej.: Primera quincena'} onChange={(e) => setDescripcion(e.target.value)} />
        </Campo>
        <div>
          <span className="rotulo">Categoría</span>
          <Chips nombre="Categoría" opciones={esGasto ? CATEGORIAS_GASTO : CATEGORIAS_INGRESO} activos={[categoria as never]} texto={nombreCategoria} alElegir={setCategoria} />
        </div>
        <div className={esGasto || !editar ? 'dos' : ''}>
          <Campo rotulo={recurrente ? 'Primer pago' : 'Fecha'}>
            <input type="date" required value={fecha} max={esGasto || editar ? hoy : undefined} onChange={(e) => setFecha(e.target.value)} />
          </Campo>
          {esGasto ? (
            <Campo rotulo="Tipo de gasto">
              <select value={tipoGasto} onChange={(e) => setTipoGasto(e.target.value)}>{TIPOS_GASTO.map((t) => <option key={t}>{t}</option>)}</select>
            </Campo>
          ) : !editar && (
            <Campo rotulo="Frecuencia">
              <select value={frecuencia} onChange={(e) => setFrecuencia(e.target.value as Frecuencia)}>{FRECUENCIAS.map((f) => <option key={f}>{f}</option>)}</select>
            </Campo>
          )}
        </div>
        {esGasto && (
          <div>
            <span className="rotulo">Método de pago</span>
            <Chips nombre="Método de pago" opciones={METODOS} activos={[metodo as never]} alElegir={setMetodo} />
          </div>
        )}
        {(esGasto || (!recurrente && !pendiente)) && (
          <Campo rotulo="Notas (opcional)"><input value={notas} maxLength={500} onChange={(e) => setNotas(e.target.value)} /></Campo>
        )}
        <p className="pista">{pista()}</p>
      </Formulario>
    </Hoja>
  )
}
