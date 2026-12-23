import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'
import { defineConfig } from 'vitest/config'
import { URL_NUBE } from './src/nube/config'

// El navegador solo permite a la app cargar su propia dirección, y contactar además con tu proyecto de Supabase.
// Aunque una librería tuviera un fallo, no podría enviar tus datos a otro servidor.
const POLITICA = [
  "default-src 'self'", "img-src 'self' data: blob:", "style-src 'self' 'unsafe-inline'",
  `connect-src 'self' ${URL_NUBE}`, "object-src 'none'", "base-uri 'none'", "form-action 'none'",
].join('; ')

export default defineConfig({
  plugins: [
    react(),
    {
      name: 'politica-de-seguridad',
      apply: 'build', // en desarrollo Vite necesita scripts en línea
      transformIndexHtml: () => [{ tag: 'meta', attrs: { 'http-equiv': 'Content-Security-Policy', content: POLITICA }, injectTo: 'head-prepend' as const }],
    },
    VitePWA({
      // 'prompt': cuando hay una versión nueva, la app pregunta antes de recargar.
      // Así nunca se recarga sola mientras escribes un gasto.
      registerType: 'prompt',
      // El manifiesto es la "ficha" que el teléfono lee para instalar la app.
      manifest: {
        // Identidad de la app para Android. No es una dirección: cambiarla no toca los datos,
        // pero hace que Chrome la trate como una app nueva. No la cambies sin necesidad.
        id: '/finanzas-v2',
        name: 'Finanzas personales',
        short_name: 'Finanzas',
        description: 'Ingresos, gastos y metas de ahorro, guardados en tu teléfono.',
        lang: 'es-DO',
        start_url: '/',
        display: 'standalone', // se abre sin la barra del navegador
        orientation: 'portrait',
        background_color: '#187d58',
        theme_color: '#187d58',
        icons: [
          { src: '/icono-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: '/icono-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          // 'maskable': Android puede recortarlo en círculo sin cortar el dibujo.
          { src: '/icono-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        // Archivos que se guardan en el teléfono para abrir la app sin Internet.
        globPatterns: ['**/*.{js,css,html,woff2,png}'],
        // Sin conexión, cualquier ruta (/ahorros, /ajustes...) abre la misma app.
        navigateFallback: '/index.html',
      },
    }),
  ],
  test: { environment: 'node', include: ['tests/**/*.test.ts'] },
})
