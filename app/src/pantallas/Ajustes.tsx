import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router'
import { Chips, colorLimite, Interruptor, Progreso } from '../componentes/Controles'
import { Icono } from '../componentes/Icono'
import { guardarAjuste } from '../datos/ajustes'
import { hayHuella, quitarBloqueo, registrarHuella } from '../datos/bloqueo'
import { fechaLarga, hoy as fechaDe } from '../dominio/fechas'
import { estadoPresupuestos } from '../dominio/presupuestos'
import { CATEGORIAS_GASTO, GENERAL } from '../dominio/tipos'
import { useApp } from '../estado/contexto'
import { esNativa } from '../nativo/nativo'
import { TarjetaVersion } from '../nativo/TarjetaVersion'
import { estaInstalada, useInstalar } from '../pwa/instalacion'
import { guardarPreferencia, preferenciaActual, type PreferenciaTema } from '../tema/tema'

const TEMAS: { valor: PreferenciaTema; texto: string }[] = [
  { valor: 'sistema', texto: 'Automático' },
  { valor: 'claro', texto: 'Claro' },
  { valor: 'oscuro', texto: 'Oscuro' },
]

export function Ajustes() {
  const { ajustes, presupuestos, movimientos, mes, $, abrir, avisar } = useApp()
  const navegar = useNavigate()
  const instalar = useInstalar()
  const instalada = estaInstalada()
  const [tema, setTema] = useState(preferenciaActual)
  const [huella, setHuella] = useState(false)
  useEffect(() => { hayHuella().then(setHuella).catch(() => setHuella(false)) }, [])

  const estados = estadoPresupuestos(presupuestos, movimientos, mes)
  const { umbrales, bloqueo } = ajustes
  const inicial = movimientos.find((m) => m.tipo === 'apertura')

  return (
    <main className="pantalla">
      <header className="encabezado" style={{ marginLeft: -12 }}>
        <button type="button" className="boton-icono" aria-label="Volver al inicio" onClick={() => navegar('/')}><Icono nombre="atras" /></button>
        <h1>Configuración</h1>
      </header>

      <section className="tarjeta">
        <h2>Límites de gasto</h2>
        {estados.length === 0 && <p className="tenue" style={{ margin: '6px 0' }}>Elige cuánto quieres gastar como máximo al mes y te avisaremos.</p>}
        {estados.map((e) => (
          <button key={e.categoria} type="button" onClick={() => abrir({ tipo: 'limite', categoria: e.categoria })} style={{ display: 'block', width: '100%', padding: '12px 0 4px', border: 0, background: 'none', textAlign: 'left' }}>
            <span className="entre">
              <span className="crece"><b>{e.categoria === GENERAL ? 'Todos los gastos' : e.categoria}</b><span className="tenue">{Math.floor(e.usado)}%. {e.restante < 0 ? `Pasado por ${$(-e.restante)}` : `Quedan ${$(e.restante)}`}</span></span>
              <b style={{ fontWeight: 600 }}>{$(e.limite)}</b><Icono nombre="seguir" tamano={20} />
            </span>
            <Progreso valor={e.usado} color={colorLimite(e.usado)} />
          </button>
        ))}
        {presupuestos.length <= CATEGORIAS_GASTO.length && <button type="button" className="boton-suave" style={{ width: '100%', marginTop: 14 }} onClick={() => abrir({ tipo: 'limite' })}>Agregar límite</button>}
      </section>

      <section className="tarjeta">
        <h2 style={{ marginBottom: 12 }}>Avísame al llegar a</h2>
        <Chips nombre="Porcentajes de aviso" opciones={[50, 70, 85, 100]} activos={umbrales} texto={(n) => `${n}%`}
          alElegir={(n) => guardarAjuste('umbrales', umbrales.includes(n) ? umbrales.filter((u) => u !== n) : [...umbrales, n].sort((a, b) => a - b))} />
      </section>

      <section className="tarjeta">
        <h2>Preferencias</h2>
        <Interruptor nombre="Avisos de límites" detalle="Aparecen al registrar un gasto y en el inicio" activo={ajustes.avisos} alCambiar={() => guardarAjuste('avisos', !ajustes.avisos)} />
        <Interruptor nombre="Sumar ingresos en su fecha" detalle="Si está apagado, los confirmas tú" activo={ajustes.ingresosAutomaticos} alCambiar={() => guardarAjuste('ingresosAutomaticos', !ajustes.ingresosAutomaticos)} />
      </section>

      <section className="tarjeta">
        <h2>Bloqueo</h2>
        <Interruptor nombre="Pedir PIN al abrir" detalle="También después de un minuto fuera de la app" activo={!!bloqueo} alCambiar={() => (bloqueo ? void quitarBloqueo() : abrir({ tipo: 'pin' }))} />
        {bloqueo && huella && (
          <Interruptor nombre="Usar huella o rostro" detalle="El PIN sigue funcionando" activo={!!bloqueo.huella} alCambiar={async () => {
            if (bloqueo.huella) return guardarAjuste('bloqueo', { sal: bloqueo.sal, resumen: bloqueo.resumen })
            await registrarHuella().catch(() => avisar({ texto: 'No se activó la huella. Puedes seguir usando el PIN.' }))
          }} />
        )}
      </section>

      <section className="tarjeta">
        <h2 id="titulo-tema">Tema</h2>
        <div className="segmentos" role="group" aria-labelledby="titulo-tema" style={{ marginTop: 12 }}>
          {TEMAS.map((t) => (
            <button key={t.valor} type="button" aria-pressed={tema === t.valor} className={tema === t.valor ? 'activo' : ''} onClick={() => { guardarPreferencia(t.valor); setTema(t.valor) }}>{t.texto}</button>
          ))}
        </div>
      </section>

      <section className="tarjeta">
        <h2 style={{ marginBottom: 12 }}>Moneda</h2>
        <Chips nombre="Moneda" opciones={['RD$', 'US$', '€']} activos={[ajustes.simbolo]} alElegir={(s) => guardarAjuste('simbolo', s)} />
        <p className="tenue" style={{ marginTop: 8 }}>Cambia el símbolo. No convierte los montos ya registrados.</p>
      </section>

      <section className="tarjeta">
        <div className="entre"><span className="crece"><h2>Saldo inicial</h2><span className="tenue">{inicial ? $(inicial.monto) : 'Sin definir'}</span></span><button type="button" className="boton-suave" onClick={() => abrir({ tipo: 'saldo' })}>Cambiar</button></div>
      </section>

      <section className="tarjeta">
        <h2>Copia de seguridad</h2>
        <p className="tenue" style={{ margin: '6px 0 14px' }}>Tus datos viven solo en este teléfono. {ajustes.ultimaCopia ? `Última copia: ${fechaLarga(fechaDe(new Date(ajustes.ultimaCopia)))}.` : 'Aún no has guardado ninguna copia.'}</p>
        <div className="fila-botones">
          <button type="button" className="boton-suave" onClick={() => abrir({ tipo: 'guardarCopia' })}>Guardar copia</button>
          <button type="button" className="boton-borde" onClick={() => abrir({ tipo: 'restaurar' })}>Restaurar</button>
        </div>
      </section>

      <button type="button" className="fila fila-tarjeta" onClick={() => navegar('/historial')}><span className="crece"><b>Historial de cambios</b><span className="tenue">Todo lo creado, editado y eliminado</span></span><Icono nombre="seguir" tamano={20} /></button>

      {esNativa && <TarjetaVersion />}

      {!instalada && (
        <section className="tarjeta">
          <h2>Instalar en este dispositivo</h2>
          <p className="tenue" style={{ margin: '6px 0 14px' }}>Se abrirá desde su propio icono y funcionará sin Internet.</p>
          <button type="button" className="boton-primario" onClick={instalar ?? (() => abrir({ tipo: 'instalar' }))}>Instalar</button>
        </section>
      )}
    </main>
  )
}
