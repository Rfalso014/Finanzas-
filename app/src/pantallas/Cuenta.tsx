import { useState } from 'react'
import { Pantalla } from '../componentes/Cabecera'
import { Campo, Formulario, Segmentos } from '../componentes/Controles'
import { cuandoFue, hoy as fechaDe } from '../dominio/fechas'
import { useApp } from '../estado/contexto'
import { abrirConAnterior, cambiarContrasena, confirmarCorreo, crearCuenta, eliminarCuenta, empezarDeNuevo, entrar, pedirCodigo, salir, sincronizarAhora, useNube, type EstadoNube } from '../nube/cuenta'

type Paso = 'entrar' | 'crear' | 'confirmar' | 'olvide' | 'cambiar' | 'sin-llave'
/** De la contraseña depende el cifrado: por eso es más larga de lo habitual. */
const MINIMO = 10
const correoValido = (c: string) => /^\S+@\S+\.\S+$/.test(c.trim())

export function Cuenta() {
  const nube = useNube()
  return <Pantalla titulo="Mi cuenta" volver="/mas">{nube.correo && nube.fase !== 'caducada' ? <Dentro nube={nube} /> : <Fuera caducada={nube.correo} />}</Pantalla>
}

function Fuera({ caducada }: { caducada: string | null }) {
  const { avisar } = useApp()
  const [paso, setPaso] = useState<Paso>('entrar')
  const [correo, setCorreo] = useState(caducada ?? '')
  const [contrasena, setContrasena] = useState('')
  const [codigo, setCodigo] = useState('')

  const campoCorreo = <Campo rotulo="Correo"><input type="email" inputMode="email" autoComplete="username" autoCapitalize="none" value={correo} onChange={(e) => setCorreo(e.target.value)} /></Campo>
  const campoCodigo = <Campo rotulo="Código del correo"><input inputMode="numeric" autoComplete="one-time-code" maxLength={10} value={codigo} onChange={(e) => setCodigo(e.target.value.replace(/\D/g, ''))} /></Campo>
  const campoContrasena = (rotulo: string, nueva: boolean) => <Campo rotulo={rotulo}><input type="password" autoComplete={nueva ? 'new-password' : 'current-password'} maxLength={200} value={contrasena} onChange={(e) => setContrasena(e.target.value)} /></Campo>
  const ir = (p: Paso) => { setPaso(p); setCodigo('') }
  /** Hay sesión, pero la copia no abre con esta contraseña. */
  let sinLlave = false
  const alFaltar = () => { sinLlave = true; ir('sin-llave') }
  const dentro = (error: string | null) => { if (!error && !sinLlave) avisar({ texto: 'Ya estás en tu cuenta.' }); return error }
  const [anterior, setAnterior] = useState('')
  const [seguro, setSeguro] = useState(false)
  const larga = contrasena.length >= MINIMO

  if (paso === 'confirmar') return (
    <>
      <div><p className="titular">Revisa tu correo</p><p className="tenue">Te escribimos a {correo.trim()}. Mira también en spam.</p></div>
      <Formulario key="confirmar" boton="Confirmar" listo={codigo.length >= 6} alEnviar={async () => dentro(await confirmarCorreo(correo, codigo, contrasena, alFaltar))}>
        {campoCodigo}
        <p className="pista">Si el correo trae un enlace en vez de un código, tócalo y vuelve aquí para entrar.</p>
      </Formulario>
      <button type="button" className="boton-texto" onClick={() => ir('entrar')}>Ya toqué el enlace: entrar</button>
    </>
  )
  if (paso === 'olvide') return (
    <>
      <div><p className="titular">Recupera tu contraseña</p><p className="tenue">Te enviaremos un código por correo.</p></div>
      <p className="pista">Hazlo desde el teléfono donde tienes tus datos. En uno vacío podrás entrar, pero la copia solo se abre con la contraseña anterior.</p>
      <Formulario key="olvide" boton="Enviar código" listo={correoValido(correo)} alEnviar={async () => { const e = await pedirCodigo(correo); if (!e) { setContrasena(''); ir('cambiar') } return e }}>{campoCorreo}</Formulario>
      <button type="button" className="boton-texto" onClick={() => ir('entrar')}>Volver a entrar</button>
    </>
  )
  if (paso === 'cambiar') return (
    <>
      <div><p className="titular">Elige otra contraseña</p><p className="tenue">Si {correo.trim()} tiene cuenta, el código ya va en camino.</p></div>
      <Formulario key="cambiar" boton="Cambiar y entrar" listo={codigo.length >= 6 && larga} alEnviar={async () => dentro(await cambiarContrasena(correo, codigo, contrasena, alFaltar))}>
        {campoCodigo}{campoContrasena(`Contraseña nueva (mínimo ${MINIMO} caracteres)`, true)}
      </Formulario>
      <button type="button" className="boton-texto" onClick={() => ir('olvide')}>Pedir otro código</button>
    </>
  )

  if (paso === 'sin-llave') return (
    <>
      <div><p className="titular">Falta abrir tu copia</p><p className="tenue">Está cerrada con tu contraseña anterior. Ni Supabase puede abrirla.</p></div>
      <Formulario key="sin-llave" boton="Abrir mi copia" listo={!!anterior} alEnviar={async () => dentro(await abrirConAnterior(correo, anterior, contrasena))}>
        <Campo rotulo="Contraseña anterior"><input type="password" autoComplete="off" maxLength={200} value={anterior} onChange={(e) => setAnterior(e.target.value)} /></Campo>
      </Formulario>
      {seguro ? (
        <section>
          <h2>¿Empezar una copia nueva?</h2>
          <p className="tenue" style={{ margin: '4px 0 14px' }}>La copia de Internet se borra para siempre. Lo que haya en este teléfono se queda y se sube.</p>
          <Formulario key="nueva" boton="Borrarla y empezar" alEnviar={async () => dentro(await empezarDeNuevo(correo, contrasena))}>
            <button type="button" className="boton-suave" onClick={() => setSeguro(false)}>No</button>
          </Formulario>
        </section>
      ) : <button type="button" className="boton-texto" onClick={() => setSeguro(true)}>No la recuerdo</button>}
    </>
  )

  const crear = paso === 'crear'
  return (
    <>
      <div>
        <p className="titular">{caducada ? 'Vuelve a entrar' : 'No pierdas tus datos'}</p>
        <p className="tenue">{caducada ? 'Hay que entrar otra vez para seguir guardando. Lo que tienes en el teléfono sigue aquí.' : 'Con una cuenta los recuperas si cambias de teléfono o reinstalas la app. Es opcional.'}</p>
      </div>
      <Segmentos nombre="Entrar o crear cuenta" opciones={[['entrar', 'Entrar'], ['crear', 'Crear cuenta']]} activo={crear ? 'crear' : 'entrar'} alElegir={(p) => setPaso(p)} />
      <Formulario key={paso} boton={crear ? 'Crear mi cuenta' : 'Entrar en mi cuenta'} listo={correoValido(correo) && (crear ? larga : !!contrasena)} alEnviar={async () => {
        if (!crear) return dentro(await entrar(correo, contrasena, alFaltar))
        let falta = false
        const error = await crearCuenta(correo, contrasena, () => { falta = true }, alFaltar)
        if (!error && falta) { ir('confirmar'); return null }
        return dentro(error)
      }}>
        {campoCorreo}
        {campoContrasena(crear ? `Contraseña (mínimo ${MINIMO} caracteres)` : 'Contraseña', crear)}
        {crear && <p className="pista">Tus datos se cifran en el teléfono antes de subir: nadie más puede leerlos. Guarda bien la contraseña, porque sin ella no se puede abrir la copia en otro teléfono.</p>}
      </Formulario>
      {!crear && <button type="button" className="boton-texto" onClick={() => ir('olvide')}>Olvidé mi contraseña</button>}
    </>
  )
}

const FRASE: Record<EstadoNube['fase'], string> = {
  quieta: 'Todo guardado', trabajando: 'Guardando…', 'sin-internet': 'Sin Internet', error: 'No se pudo guardar', caducada: '',
}

function Dentro({ nube }: { nube: EstadoNube }) {
  const { hoy, avisar } = useApp()
  const [preguntar, setPreguntar] = useState(false)
  const [ocupado, setOcupado] = useState(false)
  const { fase, ultima, correo } = nube
  const hacer = async (tarea: () => Promise<string | null>, texto: string) => {
    setOcupado(true)
    const error = await tarea()
    setOcupado(false)
    avisar({ texto: error ?? texto })
  }
  const hora = ultima && `${cuandoFue(fechaDe(new Date(ultima)), hoy).toLowerCase()} a las ${new Date(ultima).toLocaleTimeString('es-DO', { hour: 'numeric', minute: '2-digit' })}`
  const bloqueado = ocupado || fase === 'trabajando'
  return (
    <>
      <div role="status">
        <p className="titular">{FRASE[fase]}</p>
        <p className="tenue">
          {fase === 'sin-internet' ? 'Puedes seguir usando la app. Tus cambios subirán solos.' : fase === 'error' ? 'Tus datos siguen en el teléfono. La app lo intentará otra vez.' : hora ? `Última vez: ${hora}` : 'Preparando tu cuenta.'}
        </p>
      </div>
      <button type="button" className="boton-primario" disabled={bloqueado} onClick={() => void sincronizarAhora()}>Guardar ahora</button>
      <section>
        <h2>Sesión</h2>
        <p className="tenue" style={{ margin: '4px 0 14px', overflowWrap: 'anywhere' }}>{correo}</p>
        <div className="pila">
          <button type="button" className="boton-suave" disabled={bloqueado} onClick={() => void hacer(() => salir(false), 'Saliste. Tus datos siguen en este teléfono.')}>Salir</button>
          <button type="button" className="boton-borde" disabled={bloqueado} onClick={() => void hacer(() => salir(true), 'Saliste. Tus datos te esperan en tu cuenta.')}>Salir y borrar de este teléfono</button>
        </div>
      </section>
      <section>
        <h2>Eliminar cuenta</h2>
        <p className="tenue" style={{ margin: '4px 0 14px' }}>Borra para siempre lo guardado en Internet. Lo de este teléfono se queda.</p>
        {preguntar ? (
          <div className="fila-botones" role="group" aria-label="¿Eliminar la cuenta?">
            <button type="button" className="boton-suave" onClick={() => setPreguntar(false)}>No</button>
            <button type="button" className="boton-peligro" disabled={bloqueado} onClick={() => void hacer(eliminarCuenta, 'Cuenta eliminada.')}>Sí, eliminar</button>
          </div>
        ) : <button type="button" className="boton-peligro" style={{ width: '100%' }} onClick={() => setPreguntar(true)}>Eliminar mi cuenta</button>}
      </section>
    </>
  )
}
