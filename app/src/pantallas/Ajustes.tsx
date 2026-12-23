import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router'
import { Pantalla } from '../componentes/Cabecera'
import { Chips, Interruptor, Ir } from '../componentes/Controles'
import { MORADO } from '../componentes/colores'
import { guardarAjuste } from '../datos/ajustes'
import { hayHuella, quitarBloqueo, registrarHuella } from '../datos/bloqueo'
import { fechaLarga, hoy as fechaDe } from '../dominio/fechas'
import { useApp } from '../estado/contexto'
import { esNativa } from '../nativo/nativo'
import { TarjetaVersion } from '../nativo/TarjetaVersion'
import { useNube } from '../nube/cuenta'
import { estaInstalada, useInstalar } from '../pwa/instalacion'
import { guardarPreferencia, usePreferencia, type PreferenciaTema } from '../tema/tema'

const TEMAS: { valor: PreferenciaTema; texto: string }[] = [
  { valor: 'sistema', texto: 'Automático' },
  { valor: 'claro', texto: 'Claro' },
  { valor: 'oscuro', texto: 'Oscuro' },
]

export function Ajustes() {
  const { ajustes, movimientos, $, abrir, avisar } = useApp()
  const navegar = useNavigate()
  const nube = useNube()
  const instalar = useInstalar()
  const instalada = estaInstalada()
  const tema = usePreferencia()
  const [huella, setHuella] = useState(false)
  useEffect(() => { hayHuella().then(setHuella).catch(() => setHuella(false)) }, [])

  const { umbrales, bloqueo } = ajustes
  const inicial = movimientos.find((m) => m.tipo === 'apertura')

  return (
    <Pantalla titulo="Configuración" volver="/mas">
      <section>
        <h2>Avisos y preferencias</h2>
        <Interruptor nombre="Avisos de límites" detalle="Aparecen al registrar un gasto y en Inicio" activo={ajustes.avisos} alCambiar={() => guardarAjuste('avisos', !ajustes.avisos)} />
        {esNativa && <Interruptor nombre="Recordar gastos fijos" detalle="Notificación el día antes y el mismo día, a las 9 a. m." activo={ajustes.avisosPagos} alCambiar={() => guardarAjuste('avisosPagos', !ajustes.avisosPagos)} />}
        <Interruptor nombre="Ocultar montos" detalle="Muestra puntos en lugar de cifras" activo={ajustes.ocultarMontos} alCambiar={() => guardarAjuste('ocultarMontos', !ajustes.ocultarMontos)} />
        <Interruptor nombre="Sumar el salario en su fecha" detalle="Si está apagado, lo confirmas tú" activo={ajustes.salarioAutomatico} alCambiar={() => guardarAjuste('salarioAutomatico', !ajustes.salarioAutomatico)} />
        <Interruptor nombre="Sumar otros ingresos en su fecha" detalle="Si está apagado, los confirmas tú" activo={ajustes.ingresosAutomaticos} alCambiar={() => guardarAjuste('ingresosAutomaticos', !ajustes.ingresosAutomaticos)} />
      </section>

      <section>
        <h2 style={{ marginBottom: 12 }}>Avísame al llegar a este % de un límite</h2>
        <Chips nombre="Porcentajes de aviso" opciones={[50, 70, 85, 100]} activos={umbrales} texto={(n) => `${n}%`}
          alElegir={(n) => guardarAjuste('umbrales', umbrales.includes(n) ? umbrales.filter((u) => u !== n) : [...umbrales, n].sort((a, b) => a - b))} />
      </section>

      <section>
        <h2>Bloqueo</h2>
        <Interruptor nombre="Pedir PIN al abrir" detalle="También después de un minuto fuera de la app" activo={!!bloqueo} alCambiar={() => (bloqueo ? void quitarBloqueo() : abrir({ tipo: 'pin' }))} />
        {bloqueo && huella && (
          <Interruptor nombre="Usar huella o rostro" detalle="El PIN sigue funcionando" activo={!!bloqueo.huella} alCambiar={async () => {
            if (bloqueo.huella) return guardarAjuste('bloqueo', { sal: bloqueo.sal, resumen: bloqueo.resumen })
            await registrarHuella().catch(() => avisar({ texto: 'No se activó la huella. Puedes seguir usando el PIN.' }))
          }} />
        )}
      </section>

      <section>
        <h2 id="titulo-tema">Tema</h2>
        <div className="segmentos" role="group" aria-labelledby="titulo-tema" style={{ marginTop: 12 }}>
          {TEMAS.map((t) => (
            <button key={t.valor} type="button" aria-pressed={tema === t.valor} className={tema === t.valor ? 'activo' : ''} onClick={() => guardarPreferencia(t.valor)}>{t.texto}</button>
          ))}
        </div>
      </section>

      <section>
        <h2 style={{ marginBottom: 12 }}>Moneda</h2>
        <Chips nombre="Moneda" opciones={['RD$', 'US$', '€']} activos={[ajustes.simbolo]} alElegir={(s) => guardarAjuste('simbolo', s)} />
        <p className="tenue" style={{ marginTop: 8 }}>Cambia el símbolo. No convierte los montos ya registrados.</p>
      </section>

      <section>
        <div className="entre"><span className="crece"><h2>Saldo inicial</h2><span className="tenue">{inicial ? $(inicial.monto) : 'Sin definir'}</span></span><button type="button" className="boton-suave" onClick={() => abrir({ tipo: 'saldo' })}>Cambiar</button></div>
      </section>

      <section>
        <h2>Copia de seguridad</h2>
        <p className="tenue" style={{ margin: '6px 0 14px' }}>{nube.correo ? 'Además de tu cuenta, puedes guardar un archivo aparte.' : 'Tus datos viven solo en este teléfono.'} {ajustes.ultimaCopia ? `Última copia: ${fechaLarga(fechaDe(new Date(ajustes.ultimaCopia)))}.` : 'Aún no has guardado ninguna copia.'}</p>
        <div className="fila-botones">
          <button type="button" className="boton-suave" onClick={() => abrir({ tipo: 'guardarCopia' })}>Guardar copia</button>
          <button type="button" className="boton-borde" onClick={() => abrir({ tipo: 'restaurar' })}>Restaurar</button>
        </div>
      </section>

      {esNativa && <p className="tenue" style={{ marginTop: -12 }}>Android también puede guardar tus datos en tu cuenta de Google, cifrados con el bloqueo de tu pantalla. Se activa en los Ajustes del teléfono, en «Copia de seguridad», y sirve para recuperarlos si reinstalas la app.</p>}

      <Ir icono="reloj" color={MORADO} titulo="Historial de cambios" texto="Todo lo creado, editado y eliminado" alTocar={() => navegar('/historial')} />

      {esNativa && <TarjetaVersion />}

      {!instalada && (
        <section>
          <h2>Instalar en este dispositivo</h2>
          <p className="tenue" style={{ margin: '6px 0 14px' }}>Se abrirá desde su propio icono y funcionará sin Internet.</p>
          <button type="button" className="boton-primario" onClick={instalar ?? (() => abrir({ tipo: 'instalar' }))}>Instalar</button>
        </section>
      )}
    </Pantalla>
  )
}
