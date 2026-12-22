import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './App'
import { escucharInstalacion } from './pwa/instalacion'
import './tema/tema.css'
import { iniciarTema } from './tema/tema'

iniciarTema()
escucharInstalacion()

const raiz = document.getElementById('raiz')
if (!raiz) throw new Error('Falta <div id="raiz"> en index.html')

// StrictMode ejecuta comprobaciones extra durante el desarrollo; no afecta a la versión final.
createRoot(raiz).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
