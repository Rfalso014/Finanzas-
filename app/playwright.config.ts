import { defineConfig } from '@playwright/test'

// Usa el Edge ya instalado en Windows: no hay que descargar otro navegador.
export default defineConfig({
  testDir: 'e2e',
  timeout: 45_000,
  fullyParallel: true,
  workers: 3,
  use: { baseURL: 'http://localhost:4180', channel: 'msedge', viewport: { width: 375, height: 812 }, hasTouch: true, locale: 'es-DO' },
  webServer: { command: 'npx vite preview --port 4180 --strictPort', url: 'http://localhost:4180' },
})
