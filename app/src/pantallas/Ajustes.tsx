import { useState } from 'react'
import { useNavigate } from 'react-router'
import { Icono } from '../componentes/Icono'
import { estaInstalada, useInstalar } from '../pwa/instalacion'
import { guardarPreferencia, preferenciaActual, type PreferenciaTema } from '../tema/tema'

const TEMAS: { valor: PreferenciaTema; texto: string }[] = [
  { valor: 'sistema', texto: 'Automático' },
  { valor: 'claro', texto: 'Claro' },
  { valor: 'oscuro', texto: 'Oscuro' },
]

export function Ajustes() {
  const navegar = useNavigate()
  const instalar = useInstalar()
  const [tema, setTema] = useState(preferenciaActual)

  const elegir = (valor: PreferenciaTema) => {
    guardarPreferencia(valor) // lo recuerda y lo pinta
    setTema(valor) // actualiza el botón marcado
  }

  return (
    <main className="pantalla">
      <header className="encabezado" style={{ marginLeft: -12 }}>
        <button type="button" className="boton-icono" aria-label="Volver al inicio" onClick={() => navegar('/')}>
          <Icono nombre="atras" />
        </button>
        <h1>Configuración</h1>
      </header>

      <section className="tarjeta">
        <h2 id="titulo-tema">Tema</h2>
        <div className="segmentos" role="group" aria-labelledby="titulo-tema" style={{ marginTop: 12 }}>
          {TEMAS.map((t) => (
            <button key={t.valor} type="button" aria-pressed={tema === t.valor} className={tema === t.valor ? 'activo' : ''} onClick={() => elegir(t.valor)}>
              {t.texto}
            </button>
          ))}
        </div>
      </section>

      <section className="tarjeta">
        <h2>Instalar en este dispositivo</h2>
        <p className="tenue" style={{ margin: '6px 0 14px' }}>
          {estaInstalada()
            ? 'Ya la estás usando como app instalada.'
            : instalar
              ? 'Se abrirá desde su propio icono y funcionará sin Internet.'
              : 'Si no ves un botón, abre el menú del navegador y elige «Instalar» o «Añadir a pantalla de inicio».'}
        </p>
        {instalar && <button type="button" className="boton-primario" onClick={instalar}>Instalar</button>}
      </section>
    </main>
  )
}
