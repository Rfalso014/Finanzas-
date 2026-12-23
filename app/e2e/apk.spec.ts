import { expect, test, type Page } from '@playwright/test'

/** Hace creer a la app que está dentro del APK, con un Android de mentira que responde a sus llamadas. */
async function comoApk(p: Page, version: { hayNueva: boolean } | null) {
  await p.addInitScript((v) => {
    const respuestas: Record<string, unknown> = {
      'Actualizaciones.revisar': v && { nombre: '9.9', novedades: 'Mejoras.', enlace: 'https://github.com/x', ...v },
      'Actualizaciones.avisosPermitidos': { permitidos: false },
      'App.getInfo': { version: '1.1' },
      'NativeBiometric.isAvailable': { isAvailable: true },
    }
    const llamadas: string[] = []
    const metodos = (nombre: string, promesas: string[], conAviso: string[] = []) => ({ name: nombre, methods: [...promesas.map((name) => ({ name, rtype: 'promise' })), ...conAviso.map((name) => ({ name, rtype: 'callback' }))] })
    Object.assign(window, {
      llamadas,
      androidBridge: { postMessage() {} },
      Capacitor: {
        PluginHeaders: [
          metodos('Actualizaciones', ['revisar', 'descargar', 'avisosPermitidos', 'abrirAjustesDeAvisos']),
          metodos('App', ['getInfo', 'minimizeApp', 'removeListener'], ['addListener']),
          metodos('Recordatorios', ['programar']),
          metodos('SystemBars', ['setStyle']),
          metodos('NativeBiometric', ['isAvailable', 'verifyIdentity']),
        ],
        nativePromise: async (plugin: string, metodo: string, datos: unknown) => {
          if (metodo === 'programar') Object.assign(window, { avisos: (datos as { avisos: unknown[] }).avisos })
          if (metodo === 'setStyle') { const { bar, style } = datos as { bar: string; style: string }; Object.assign(window, { [`barra${bar}`]: style }) }
          llamadas.push(`${plugin}.${metodo}`)
          const r = respuestas[`${plugin}.${metodo}`]
          if (r === null) throw new Error('sin conexión')
          return r ?? {}
        },
        nativeCallback: (_p: string, _m: string, o: { eventName: string }, f: (e: unknown) => void) => { if (o.eventName === 'backButton') Object.assign(window, { atras: () => f({ canGoBack: true }) }); return '1' },
      },
    })
  }, version)
}
const llamadas = (p: Page) => p.evaluate(() => (window as unknown as { llamadas: string[] }).llamadas)

test('APK: avisa de la versión nueva y abre la descarga', async ({ page: p }) => {
  const errores: string[] = []
  p.on('pageerror', (e) => errores.push(e.message))
  await comoApk(p, { hayNueva: true })
  await p.goto('/')
  await expect(p.getByText('Versión 9.9 disponible.')).toBeVisible()
  if (process.env.FOTOS) await p.screenshot({ path: `${process.env.FOTOS}/apk-aviso.png` })
  await p.getByRole('button', { name: 'Descargar' }).click()
  expect(await llamadas(p)).toContain('Actualizaciones.descargar')
  await expect(p.getByRole('region', { name: 'Instalar la app' })).toHaveCount(0)
  expect(await p.evaluate(async () => (await navigator.serviceWorker.getRegistrations()).length)).toBe(0)
  expect(errores).toEqual([])
})

test('APK: Configuración busca versiones y el botón atrás cierra la hoja', async ({ page: p }) => {
  await comoApk(p, { hayNueva: false })
  await p.goto('/ajustes')
  await expect(p.getByText('Tienes la versión 1.1.')).toBeVisible()
  await p.getByRole('button', { name: 'Buscar ahora' }).click()
  await expect(p.getByText('Ya tienes la última versión.')).toBeVisible()
  await p.getByRole('button', { name: 'Activar avisos' }).click()
  expect(await llamadas(p)).toContain('Actualizaciones.abrirAjustesDeAvisos')
  if (process.env.FOTOS) await p.screenshot({ path: `${process.env.FOTOS}/apk-ajustes.png` })
  await p.getByRole('button', { name: 'Guardar copia' }).click()
  await expect(p.getByRole('dialog')).toBeVisible()
  await p.evaluate(() => (window as unknown as { atras: () => void }).atras())
  await expect(p.getByRole('dialog')).toHaveCount(0)
})

test('APK: sin Internet no molesta, y al buscar lo explica', async ({ page: p }) => {
  await comoApk(p, null)
  await p.goto('/ajustes')
  await p.getByRole('button', { name: 'Buscar ahora' }).click()
  await expect(p.getByText('No se pudo comprobar.')).toBeVisible()
  await expect(p.getByText('disponible.')).toHaveCount(0)
})

test('APK: programa los avisos de pagos fijos y los quita al pagar', async ({ page: p }) => {
  await comoApk(p, { hayNueva: false })
  await p.clock.setFixedTime(new Date('2026-12-22T10:00:00'))
  const avisos = () => p.evaluate(() => (window as unknown as { avisos: { momento: number; titulo: string; texto: string }[] }).avisos)
  await p.goto('/pagos')
  await p.getByRole('button', { name: 'Agregar pago fijo' }).click()
  await p.getByRole('dialog').getByPlaceholder('0').fill('1800')
  await p.getByLabel('Nombre del pago').fill('Internet')
  await p.getByLabel('Día del mes').fill('24')
  await p.getByRole('button', { name: 'Crear pago fijo' }).click()
  await expect.poll(async () => (await avisos()).length).toBe(6)
  expect((await avisos())[0]).toEqual({ momento: new Date('2026-12-23T09:00:00').getTime(), titulo: 'Internet vence mañana', texto: 'RD$1,800. Márcalo como pagado cuando lo hagas.' })
  await p.getByRole('button', { name: 'Marcar Internet como pagado' }).click()
  await expect.poll(async () => (await avisos()).length).toBe(4)
  await p.goto('/ajustes')
  await p.getByRole('switch', { name: /Ocultar montos/ }).click()
  await expect.poll(async () => (await avisos())[0]!.texto).toBe('Márcalo como pagado cuando lo hagas.')
  await p.getByRole('switch', { name: /Recordar pagos/ }).click()
  await expect.poll(async () => (await avisos()).length).toBe(0)
})

test('APK: la hora se lee sobre el verde de Inicio y sobre el fondo claro', async ({ page: p }) => {
  await comoApk(p, { hayNueva: false })
  await p.emulateMedia({ colorScheme: 'light' })
  const hora = () => p.evaluate(() => (window as unknown as { barraStatusBar: string }).barraStatusBar)
  await p.goto('/')
  await expect.poll(hora).toBe('DARK') // letras blancas
  await p.getByRole('link', { name: 'Gastos' }).click()
  await expect.poll(hora).toBe('LIGHT') // letras negras
  await p.getByRole('button', { name: 'Cambiar a modo oscuro' }).click()
  await expect.poll(hora).toBe('DARK')
})
