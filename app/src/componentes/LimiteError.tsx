import { Component, type ReactNode } from 'react'

/**
 * Si una pantalla falla, muestra un mensaje en lugar de dejar todo en blanco.
 * Es una clase porque React solo permite capturar errores de dibujo de esta forma.
 */
export class LimiteError extends Component<{ children: ReactNode }, { fallo: boolean }> {
  state = { fallo: false }

  static getDerivedStateFromError() {
    return { fallo: true }
  }

  render() {
    if (!this.state.fallo) return this.props.children
    return (
      <main className="app pantalla">
        <section className="tarjeta vacio" role="alert">
          <h2>Algo falló al mostrar esta pantalla</h2>
          <p className="tenue">Vuelve a cargar la app. Si se repite, anota qué estabas haciendo.</p>
          <button type="button" className="boton-primario" onClick={() => window.location.assign('/')}>Volver a cargar</button>
        </section>
      </main>
    )
  }
}
