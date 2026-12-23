import { useState } from 'react'
import { Campo, CampoMonto, Formulario } from '../componentes/Controles'
import { Hoja } from '../componentes/Hoja'
import { NARANJA } from '../componentes/colores'
import { SelectorCategoria } from '../componentes/SelectorCategoria'
import { guardarAjuste } from '../datos/ajustes'
import { activarPin } from '../datos/bloqueo'
import { abrirCopia, aplicarCopia, crearCopia } from '../datos/copias'
import { guardarApertura } from '../datos/movimientos'
import { guardarPresupuesto, quitarPresupuesto } from '../datos/presupuestos'
import { detenerRegla, editarRegla } from '../datos/recurrentes'
import { ErrorContable } from '../dominio/contabilidad'
import { aTexto, leerMonto } from '../dominio/dinero'
import { fechaLarga, hoy } from '../dominio/fechas'
import { GENERAL, nombreCategoria, type Regla } from '../dominio/tipos'
import { compartirArchivo, esNativa } from '../nativo/nativo'
import { useApp } from '../estado/contexto'

export function HojaLimite({ categoria: inicial }: { categoria?: string }) {
  const { presupuestos, categorias, $real, cerrar, ejecutar } = useApp()
  const [categoria, setCategoria] = useState(() => inicial ?? [GENERAL, ...categorias].find((c) => !presupuestos.some((p) => p.categoria === c)) ?? GENERAL)
  const existe = inicial ? undefined : presupuestos.find((p) => p.categoria === categoria)
  const actual = presupuestos.find((p) => p.categoria === inicial)
  const [monto, setMonto] = useState(actual ? aTexto(actual.limite) : '')
  const nombre = (c: string) => (c === GENERAL ? 'Todos los gastos del mes' : nombreCategoria(c))
  return (
    <Hoja titulo={inicial ? `Límite: ${nombre(inicial)}` : 'Nuevo límite mensual'} alCerrar={cerrar}>
      <Formulario boton="Guardar límite" listo={!!leerMonto(monto)} alEnviar={() => ejecutar(() => guardarPresupuesto(categoria, leerMonto(monto) ?? 0), `Límite de ${nombreCategoria(categoria)} guardado.`)}>
        {!inicial && (
          <div><span className="rotulo">Se aplica a</span><SelectorCategoria valor={categoria} alElegir={setCategoria} antes={[{ clave: GENERAL, texto: 'Todo', icono: 'limites', color: NARANJA }]} /></div>
        )}
        <p className="pista">{existe ? `${nombre(categoria)} ya tiene un límite de ${$real(existe.limite)}. Se cambiará por este.` : `Se aplica a: ${nombre(categoria).toLowerCase()}.`}</p>
        <CampoMonto rotulo="Límite por mes" valor={monto} alCambiar={setMonto} />
        {inicial && actual && <button type="button" className="boton-peligro" onClick={() => void ejecutar(() => quitarPresupuesto(inicial), `Límite de ${nombreCategoria(inicial)} eliminado.`, () => guardarPresupuesto(inicial, actual.limite))}>Quitar límite</button>}
      </Formulario>
    </Hoja>
  )
}

export function HojaSaldo() {
  const { movimientos, cerrar, ejecutar } = useApp()
  const actual = movimientos.find((m) => m.tipo === 'apertura')
  const [monto, setMonto] = useState(actual ? aTexto(actual.monto) : '')
  return (
    <Hoja titulo="Saldo inicial" alCerrar={cerrar}>
      <Formulario boton="Guardar saldo" listo={leerMonto(monto) !== null} alEnviar={() => ejecutar(() => guardarApertura(leerMonto(monto) ?? 0), 'Saldo inicial guardado.')}>
        <CampoMonto rotulo="Dinero que tenías al empezar a usar la app" valor={monto} alCambiar={setMonto} />
        <p className="pista">Suma tu efectivo y tus cuentas. No cuenta como ingreso del mes.</p>
      </Formulario>
    </Hoja>
  )
}

export function HojaRegla({ regla }: { regla: Regla }) {
  const { origenes, cerrar, ejecutar } = useApp()
  const [monto, setMonto] = useState(aTexto(regla.monto))
  const [descripcion, setDescripcion] = useState(regla.descripcion)
  const [categoria, setCategoria] = useState(regla.categoria)
  return (
    <Hoja titulo={`Ingreso ${regla.frecuencia.toLowerCase()}`} alCerrar={cerrar}>
      <Formulario boton="Guardar cambios" listo={!!leerMonto(monto) && !!descripcion.trim()} alEnviar={() => ejecutar(() => editarRegla(regla.id, { descripcion, monto: leerMonto(monto) ?? 0, categoria }), 'Ingreso recurrente actualizado.')}>
        <CampoMonto valor={monto} alCambiar={setMonto} />
        <Campo rotulo="Descripción"><input value={descripcion} maxLength={80} onChange={(e) => setDescripcion(e.target.value)} /></Campo>
        <Campo rotulo="Categoría"><select value={categoria} onChange={(e) => setCategoria(e.target.value)}>{origenes.map((c) => <option key={c} value={c}>{nombreCategoria(c)}</option>)}</select></Campo>
        <p className="pista">Los cambios se aplican a los pagos pendientes. Lo que ya recibiste queda igual.</p>
        <button type="button" className="boton-peligro" onClick={() => void ejecutar(() => detenerRegla(regla.id), `${regla.descripcion}: no habrá más pagos.`)}>Detener este ingreso</button>
      </Formulario>
    </Hoja>
  )
}

export function HojaPin() {
  const { cerrar, ejecutar } = useApp()
  const [pin, setPin] = useState('')
  const [otra, setOtra] = useState('')
  const numero = { type: 'password', inputMode: 'numeric', autoComplete: 'new-password', maxLength: 6 } as const
  return (
    <Hoja titulo="Crear PIN" alCerrar={cerrar}>
      <Formulario boton="Activar bloqueo" listo={pin.length === 6 && otra.length === 6} alEnviar={async () => (pin === otra ? ejecutar(() => activarPin(pin), 'Bloqueo activado.') : 'Los dos PIN no coinciden.')}>
        <Campo rotulo="PIN de 6 números"><input {...numero} value={pin} onChange={(e) => setPin(e.target.value.replace(/\D/g, ''))} /></Campo>
        <Campo rotulo="Repite el PIN"><input {...numero} value={otra} onChange={(e) => setOtra(e.target.value.replace(/\D/g, ''))} /></Campo>
        <p className="pista">Si lo olvidas no se puede recuperar. Guarda antes una copia de seguridad.</p>
      </Formulario>
    </Hoja>
  )
}

export function HojaGuardarCopia() {
  const { cerrar, ejecutar } = useApp()
  const [clave, setClave] = useState('')
  const [otra, setOtra] = useState('')
  const guardar = () => ejecutar(async () => {
    const contenido = await crearCopia(clave)
    if (esNativa) {
      await compartirArchivo(`finanzas-${hoy()}.json`, contenido)
      return void (await guardarAjuste('ultimaCopia', new Date().toISOString()))
    }
    const enlace = document.createElement('a')
    enlace.href = URL.createObjectURL(new Blob([contenido], { type: 'application/json' }))
    enlace.download = `finanzas-${hoy()}.json`
    enlace.click()
    setTimeout(() => URL.revokeObjectURL(enlace.href), 60_000)
    await guardarAjuste('ultimaCopia', new Date().toISOString())
  }, esNativa ? 'Copia creada.' : 'Copia creada. Búscala en Descargas.')
  return (
    <Hoja titulo="Guardar copia" alCerrar={cerrar}>
      <Formulario boton="Crear copia cifrada" listo={clave.length >= 8} alEnviar={async () => (clave === otra ? guardar() : 'Las contraseñas no coinciden.')}>
        <Campo rotulo="Contraseña (mínimo 8 caracteres)"><input type="password" autoComplete="new-password" value={clave} onChange={(e) => setClave(e.target.value)} /></Campo>
        <Campo rotulo="Repite la contraseña"><input type="password" autoComplete="new-password" value={otra} onChange={(e) => setOtra(e.target.value)} /></Campo>
        <p className="pista">Sin esta contraseña nadie puede abrir la copia, tampoco tú. Guarda el archivo fuera del teléfono.</p>
      </Formulario>
    </Hoja>
  )
}

export function HojaRestaurar() {
  const { cerrar, ejecutar } = useApp()
  const [archivo, setArchivo] = useState<File>()
  const [clave, setClave] = useState('')
  const [copia, setCopia] = useState<Awaited<ReturnType<typeof abrirCopia>>>()
  if (copia) {
    return (
      <Hoja titulo="¿Reemplazar tus datos?" alCerrar={cerrar}>
        <Formulario boton="Reemplazar con la copia" alEnviar={() => ejecutar(() => aplicarCopia(copia), 'Copia restaurada.')}>
          <p>La copia es del {fechaLarga(hoy(new Date(copia.creada)))} y tiene {copia.movimientos} movimientos.</p>
          <p className="error">Se borrará todo lo que hay ahora en la app.</p>
        </Formulario>
      </Hoja>
    )
  }
  return (
    <Hoja titulo="Restaurar copia" alCerrar={cerrar}>
      <Formulario boton="Abrir copia" listo={!!archivo && !!clave} alEnviar={async () => {
        try { setCopia(await abrirCopia(await archivo!.text(), clave)); return null } catch (e) { return e instanceof ErrorContable ? e.message : 'No se pudo leer el archivo.' }
      }}>
        <Campo rotulo="Archivo de la copia"><input type="file" accept=".json,application/json" style={{ paddingTop: 13 }} onChange={(e) => setArchivo(e.target.files?.[0])} /></Campo>
        <Campo rotulo="Contraseña de la copia"><input type="password" autoComplete="off" value={clave} onChange={(e) => setClave(e.target.value)} /></Campo>
      </Formulario>
    </Hoja>
  )
}
