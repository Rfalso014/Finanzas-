import { useState } from 'react'
import { Campo, CampoMonto, Chips, Formulario, Interruptor } from '../componentes/Controles'
import { Hoja } from '../componentes/Hoja'
import { guardarAjuste } from '../datos/ajustes'
import { cambiarSalario, crearRegla, detenerRegla } from '../datos/recurrentes'
import { aTexto, leerMonto } from '../dominio/dinero'
import { cuandoLlega, fechaCorta, sumarDias } from '../dominio/fechas'
import { DIAS_LABORALES, fechasDePago } from '../dominio/recurrencia'
import type { FrecuenciaFija, Regla } from '../dominio/tipos'
import { useApp } from '../estado/contexto'

const CADA: readonly FrecuenciaFija[] = ['Diario', 'Semanal', 'Quincenal', 'Mensual']
/** Del 1 (lunes) al 7 (domingo). */
const DIAS = [1, 2, 3, 4, 5, 6, 7] as const
const NOMBRE_DIA = ['', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom']

/** Cuánto cobras, cada cuánto y cuándo te toca. La app prepara los demás pagos. */
export function HojaSalario({ regla }: { regla?: Regla }) {
  const { hoy, ajustes, esperados, $real, cerrar, ejecutar } = useApp()
  // Al editar, la fecha de partida es el próximo pago pendiente.
  const proximo = regla && esperados.find((e) => e.reglaId === regla.id && e.estado === 'pendiente' && e.fecha > hoy)?.fecha
  const [monto, setMonto] = useState(regla ? aTexto(regla.monto) : '')
  const [frecuencia, setFrecuencia] = useState<FrecuenciaFija>(regla?.frecuencia ?? 'Quincenal')
  const [dias, setDias] = useState<number[]>(regla?.dias ?? DIAS_LABORALES)
  const [fecha, setFecha] = useState(proximo ?? (regla ? sumarDias(hoy, 1) : hoy))
  const [nombre, setNombre] = useState(regla?.descripcion ?? '')

  const centavos = leerMonto(monto) ?? 0
  const diario = frecuencia === 'Diario'
  const plan = { frecuencia, inicio: fecha, ...(diario && { dias }) }
  const fechas = fecha ? fechasDePago(plan, sumarDias(fecha, 70)).slice(0, 3) : []
  const listo = centavos > 0 && fechas.length > 0

  const guardar = () => {
    const datos = { ...plan, monto: centavos, categoria: 'Salario', descripcion: nombre.trim() || 'Sueldo' }
    return regla ? ejecutar(() => cambiarSalario(regla.id, datos), 'Salario actualizado.') : ejecutar(() => crearRegla(datos), 'Salario guardado.')
  }

  return (
    <Hoja titulo="Mi salario" alCerrar={cerrar}>
      <Formulario boton={regla ? 'Guardar cambios' : 'Guardar mi salario'} listo={listo} alEnviar={guardar}>
        <div>
          <span className="rotulo">¿Cada cuánto cobras?</span>
          <Chips nombre="Cada cuánto cobras" opciones={CADA} activos={[frecuencia]} alElegir={setFrecuencia} />
        </div>
        <CampoMonto rotulo={diario ? '¿Cuánto cobras por día?' : '¿Cuánto recibes cada vez?'} valor={monto} alCambiar={setMonto} />
        {diario && (
          <div>
            <span className="rotulo">¿Qué días?</span>
            <Chips nombre="Días de cobro" opciones={DIAS} activos={dias as never} texto={(d) => NOMBRE_DIA[d]!} alElegir={(d) => setDias(dias.includes(d) ? dias.filter((x) => x !== d) : [...dias, d].sort())} />
          </div>
        )}
        <Campo rotulo={diario ? 'Desde' : 'Próximo cobro'}>
          <input type="date" required value={fecha} min={regla ? sumarDias(hoy, 1) : hoy} onChange={(e) => setFecha(e.target.value)} />
        </Campo>
        <Campo rotulo="Nombre (opcional)"><input value={nombre} maxLength={80} placeholder="Ej.: Sueldo de la tienda" onChange={(e) => setNombre(e.target.value)} /></Campo>
        {listo && (
          <p className="pista">
            {fechas[0] === hoy ? `Se suman ${$real(centavos)} hoy. Después: ${fechas.slice(1).map(fechaCorta).join(' y ')}.` : `Próximos cobros: ${fechas.map(fechaCorta).join(', ')}. ${cuandoLlega(fechas[0]!, hoy)}.`}
          </p>
        )}
        <Interruptor nombre="Sumarlo solo en su fecha" detalle={ajustes.ingresosAutomaticos ? 'Vale para todos tus ingresos' : 'Ahora lo confirmas tú cuando llega'} activo={ajustes.ingresosAutomaticos} alCambiar={() => void guardarAjuste('ingresosAutomaticos', !ajustes.ingresosAutomaticos)} />
        {regla && <button type="button" className="boton-peligro" onClick={() => void ejecutar(() => detenerRegla(regla.id), `${regla.descripcion}: no habrá más cobros.`)}>Ya no recibo este salario</button>}
      </Formulario>
    </Hoja>
  )
}
