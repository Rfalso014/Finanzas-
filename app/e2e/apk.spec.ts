import { expect, test, type Page } from '@playwright/test'
import { readFileSync } from 'node:fs'
import QRCode from 'qrcode'

const LEIDAS = JSON.parse(readFileSync('tests/recibos.json', 'utf8')) as Record<string, unknown[]>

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
          metodos('Actualizaciones', ['revisar', 'actualizar', 'descargar', 'avisosPermitidos', 'abrirAjustesDeAvisos', 'removeListener'], ['addListener']),
          metodos('App', ['getInfo', 'minimizeApp', 'removeListener'], ['addListener']),
          metodos('Lector', ['leer', 'escanear']),
          metodos('Recordatorios', ['programar']),
          metodos('SystemBars', ['setStyle']),
          metodos('NativeBiometric', ['isAvailable', 'verifyIdentity']),
        ],
        nativePromise: async (plugin: string, metodo: string, datos: unknown) => {
          if (metodo === 'programar') Object.assign(window, { avisos: (datos as { avisos: unknown[] }).avisos })
          if (metodo === 'setStyle') { const { bar, style } = datos as { bar: string; style: string }; Object.assign(window, { [`barra${bar}`]: style }) }
          llamadas.push(`${plugin}.${metodo}`)
          if (metodo === 'actualizar') return new Promise((_, no) => Object.assign(window, { fallar: (m: string) => no(new Error(m)) }))
          if (metodo === 'escanear') { const e = (window as unknown as { escaneado: string[] | null }).escaneado; if (!e) throw new Error('El escáner no está listo en este teléfono. Usa «Tomar foto».'); return { paginas: e } }
          if (metodo === 'leer') {
            Object.assign(window, { imagen: (datos as { imagen: string }).imagen })
            const w = window as unknown as { lineas: unknown[]; partes?: unknown[][]; turno?: number }
            if (w.partes) { w.turno = (w.turno ?? -1) + 1; return { lineas: w.partes[w.turno % w.partes.length] } } // una lectura por foto
            return { lineas: w.lineas }
          }
          const r = respuestas[`${plugin}.${metodo}`]
          if (r === null) throw new Error('sin conexión')
          return r ?? {}
        },
        nativeCallback: (_p: string, _m: string, o: { eventName: string }, f: (e: unknown) => void) => { Object.assign(window, { [`emitir_${o.eventName}`]: f }); if (o.eventName === 'backButton') Object.assign(window, { atras: () => f({ canGoBack: true }) }); return '1' },
      },
    })
  }, version)
}
const llamadas = (p: Page) => p.evaluate(() => (window as unknown as { llamadas: string[] }).llamadas)

test('APK: avisa de la versión nueva, la descarga con barra y la instala', async ({ page: p }) => {
  const errores: string[] = []
  p.on('pageerror', (e) => errores.push(e.message))
  await comoApk(p, { hayNueva: true })
  await p.goto('/')
  await expect(p.getByText('Versión 9.9 disponible.')).toBeVisible()
  if (process.env.FOTOS) await p.screenshot({ path: `${process.env.FOTOS}/apk-aviso.png` })
  await p.getByRole('button', { name: 'Actualizar' }).click()
  const barra = p.getByRole('progressbar', { name: 'Actualización' })
  await expect(barra).not.toHaveAttribute('aria-valuenow') // aún no se sabe el tamaño
  const emitir = (evento: string, datos: object) => p.evaluate(([e, d]) => (window as unknown as Record<string, (x: unknown) => void>)[`emitir_${e as string}`]!(d), [evento, datos] as const)
  await emitir('progreso', { porciento: 45 })
  await expect(barra).toHaveAttribute('aria-valuenow', '45')
  await expect(p.getByText('Descargando 9.9')).toBeVisible()
  if (process.env.FOTOS) { await p.waitForTimeout(400); await p.screenshot({ path: `${process.env.FOTOS}/apk-barra.png` }) }
  await emitir('instalando', {})
  await expect(p.getByText('La app se cerrará un momento')).toBeVisible()
  if (process.env.FOTOS) await p.screenshot({ path: `${process.env.FOTOS}/apk-instalando.png` })
  // Si falla, se explica y queda el navegador como salida
  await p.evaluate(() => (window as unknown as { fallar: (m: string) => void }).fallar('Cancelaste la instalación.'))
  await expect(p.getByRole('alert')).toHaveText('Cancelaste la instalación.')
  if (process.env.FOTOS) await p.screenshot({ path: `${process.env.FOTOS}/apk-error.png` })
  await p.getByRole('button', { name: 'Reintentar' }).click()
  await expect(barra).toBeVisible()
  await p.evaluate(() => (window as unknown as { fallar: (m: string) => void }).fallar('No se pudo descargar.'))
  await p.getByRole('button', { name: 'Navegador' }).click()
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

test('APK: programa los avisos de gastos fijos y los quita al pagar', async ({ page: p }) => {
  await comoApk(p, { hayNueva: false })
  await p.clock.setFixedTime(new Date('2026-12-22T10:00:00'))
  const avisos = () => p.evaluate(() => (window as unknown as { avisos: { momento: number; titulo: string; texto: string }[] }).avisos)
  await p.goto('/pagos')
  await p.getByRole('button', { name: 'Agregar gasto fijo' }).click()
  await p.getByRole('dialog').getByPlaceholder('0').fill('1800')
  await p.getByLabel('Nombre del gasto').fill('Internet')
  await p.getByLabel('Día del mes').fill('24')
  await p.getByRole('button', { name: 'Crear gasto fijo' }).click()
  await expect.poll(async () => (await avisos()).length).toBe(6)
  expect((await avisos())[0]).toEqual({ momento: new Date('2026-12-23T09:00:00').getTime(), titulo: 'Internet vence mañana', texto: 'RD$1,800. Márcalo como pagado cuando lo hagas.' })
  await p.getByRole('button', { name: 'Marcar Internet como pagado' }).click()
  await expect.poll(async () => (await avisos()).length).toBe(4)
  await p.goto('/ajustes')
  await p.getByRole('switch', { name: /Ocultar montos/ }).click()
  await expect.poll(async () => (await avisos())[0]!.texto).toBe('Márcalo como pagado cuando lo hagas.')
  await p.getByRole('switch', { name: /Recordar gastos/ }).click()
  await expect.poll(async () => (await avisos()).length).toBe(0)
})

test('APK: la hora se lee sobre el verde en todas las pantallas', async ({ page: p }) => {
  await comoApk(p, { hayNueva: false })
  await p.emulateMedia({ colorScheme: 'light' })
  const hora = () => p.evaluate(() => (window as unknown as { barraStatusBar: string }).barraStatusBar)
  await p.goto('/')
  await expect.poll(hora).toBe('DARK') // letras blancas
  await p.getByRole('link', { name: 'Gastos' }).click()
  await expect.poll(hora).toBe('DARK') // la cabecera es verde en todas las pantallas
  await p.getByRole('button', { name: 'Cambiar a modo oscuro' }).click()
  await expect.poll(hora).toBe('DARK')
})

test('APK: la foto de una factura se convierte en un gasto, después de revisarla', async ({ page: p }) => {
  const errores: string[] = []
  p.on('pageerror', (e) => errores.push(e.message))
  await comoApk(p, { hayNueva: false })
  await p.clock.setFixedTime(new Date('2026-12-23T10:00:00'))
  const lee = (lineas: unknown[]) => p.evaluate((l) => { Object.assign(window, { lineas: l }) }, lineas)
  const boton = (nombre: string) => p.getByRole('button', { name: nombre, exact: true })
  const foto = async (n: string) => { if (process.env.FOTOS) { await p.waitForTimeout(400); await p.screenshot({ path: `${process.env.FOTOS}/foto-${n}.png` }) } }
  // Un QR cualquiera hace de foto; el texto lo pone el Android de mentira
  const imagen = async (texto: string) => ({ name: 'foto.png', mimeType: 'image/png', buffer: await QRCode.toBuffer(texto, { width: 600, margin: 6 }) })
  await p.goto('/')
  await boton('Escribir mi saldo').click()
  await p.getByRole('dialog').getByPlaceholder('0').fill('5000')
  await boton('Guardar saldo').click()

  await p.getByRole('button', { name: /^Escanear/ }).click()
  await foto('inicio')
  // El escáner de documentos: si no está listo lo dice; si lo cierras, no pasa nada
  const escaneado = (paginas: string[] | null) => p.evaluate((x) => { Object.assign(window, { escaneado: x }) }, paginas)
  const escaner = p.getByRole('dialog').getByRole('button', { name: 'Escanear', exact: true })
  await escaner.click()
  await expect(p.getByRole('alert')).toContainText('Usa «Tomar foto»')
  await escaneado([])
  await escaner.click()
  await expect(p.getByRole('alert')).toHaveCount(0)
  await expect(escaner).toBeEnabled()
  const camara = p.getByLabel('Tomar foto')
  await expect(camara).toHaveAttribute('capture', 'environment')
  await lee([])
  await camara.setInputFiles(await imagen('hola'))
  await expect(p.getByRole('alert')).toContainText('No encontré texto')
  await camara.setInputFiles({ name: 'rota.png', mimeType: 'image/png', buffer: Buffer.from('nada') })
  await expect(p.getByRole('alert')).toContainText('No se pudo abrir la foto')

  await lee(LEIDAS['super-recta']!)
  await camara.setInputFiles(await imagen('hola'))
  const hoja = p.getByRole('dialog', { name: 'Revisa la factura' })
  await expect(hoja.getByLabel('Total')).toHaveValue('1250.10')
  await expect(hoja.getByLabel('Comercio')).toHaveValue('Supermercado El Ahorro')
  await expect(hoja.getByLabel('Fecha')).toHaveValue('2026-12-21')
  await expect(hoja.getByRole('button', { name: 'Efectivo', exact: true })).toHaveAttribute('aria-pressed', 'true')
  expect(await p.evaluate(() => (window as unknown as { imagen: string }).imagen.startsWith('/9j/'))).toBe(true) // JPEG
  await foto('revisar')
  await p.setViewportSize({ width: 320, height: 640 })
  expect(await hoja.evaluate((d) => d.scrollWidth - d.clientWidth)).toBeLessThanOrEqual(0)
  await p.setViewportSize({ width: 375, height: 812 })
  // Cada producto con su categoría; el detergente va a Casa. Los impuestos se reparten
  await expect(hoja.getByRole('status')).toContainText('RD$134.10 de impuestos o propina')
  await expect(boton('Registrar 2 gastos')).toBeEnabled()
  // Cambiar uno de categoría, quitar otro y devolverlo a mano
  await hoja.getByRole('button', { name: /^Pollo fresco/ }).click()
  await hoja.getByRole('button', { name: 'Compras', exact: true }).click()
  await foto('producto')
  await boton('Listo').click()
  await expect(boton('Registrar 3 gastos')).toBeEnabled()
  await hoja.getByRole('button', { name: /^Leche entera/ }).click()
  await boton('Quitar').click()
  await expect(hoja.getByRole('status')).toContainText('Faltan RD$219.10')
  await boton('Agregar producto').click()
  await hoja.getByLabel('Producto', { exact: true }).fill('Leche')
  await hoja.getByLabel('Precio').fill('9000')
  await expect(hoja.getByRole('status')).toContainText('más que el total')
  await expect(boton('Registrar gasto')).toBeDisabled()
  await hoja.getByLabel('Precio').fill('85')
  await boton('Listo').click()
  await p.setViewportSize({ width: 320, height: 640 })
  expect(await hoja.evaluate((d) => d.scrollWidth - d.clientWidth)).toBeLessThanOrEqual(0)
  await p.setViewportSize({ width: 375, height: 812 })
  await hoja.getByRole('status').scrollIntoViewIfNeeded()
  await foto('productos')
  await boton('Registrar 3 gastos').click()
  await expect(p.locator('.mensaje')).toContainText('RD$1,250.10 en 3 gastos')

  // La misma otra vez: avisa. Y se puede elegir otro monto de la factura
  await p.getByRole('button', { name: /^Escanear/ }).click()
  await p.getByLabel('Elegir una foto').setInputFiles(await imagen('hola'))
  await expect(p.getByRole('alert')).toContainText('Parece que ya la registraste')
  await expect(boton('Registrar de todos modos')).toBeVisible()
  // Todo igual: un solo gasto en la categoría que elijas
  await boton('Todo igual').click()
  await hoja.getByRole('button', { name: 'Casa', exact: true }).click()
  await foto('igual')
  await hoja.getByRole('button', { name: 'RD$1,116', exact: true }).click()
  await expect(hoja.getByLabel('Total')).toHaveValue('1116')

  // Sin total: lo pide en vez de inventarlo
  await boton('Escanear otra vez').click()
  await lee(LEIDAS['gasolina-girada']!)
  await escaneado([(await imagen('hola')).buffer.toString('base64')])
  await escaner.click()
  await expect(p.getByText('No encontré el total: escríbelo.')).toBeVisible()
  await expect(boton('Registrar gasto')).toBeDisabled()
  await foto('sin-total')
  await p.getByText('¿Salió mal? Ver lo que leyó').click()
  await expect(hoja.locator('pre')).toContainText(/texaco/i)
  await foto('leido')

  // Factura electrónica: el total sale del QR, no del texto
  await boton('Escanear otra vez').click()
  await camara.setInputFiles(await imagen('https://fc.dgii.gov.do/eCF/ConsultaTimbreFC?RncEmisor=101000222&ENCF=E320000000009&MontoTotal=1500.67&CodigoSeguridad=abc123'))
  await expect(hoja.getByLabel('Total')).toHaveValue('1500.67')
  await expect(p.getByText('No encontré el total')).toHaveCount(0)
  await boton('Registrar gasto').click()
  await expect(p.locator('[data-cifra]')).toBeVisible()
  await p.goto('/lista')
  await expect(p.getByText('Estacion Texaco Churchill')).toBeVisible()
  await expect(p.getByText('Supermercado El Ahorro')).toHaveCount(3)
  // El detalle guarda los productos y el buscador los encuentra
  await p.goto('/buscar')
  await p.getByLabel('Buscar').fill('pollo')
  await expect(p.locator('.respuesta')).toContainText('RD$371')
  await p.getByRole('button', { name: /Supermercado El Ahorro/ }).click()
  await expect(p.getByRole('dialog').getByText('Pollo fresco')).toBeVisible()
  await expect(p.getByRole('dialog').getByText('Impuestos y otros')).toBeVisible()
  await foto('detalle')
  expect(errores).toEqual([])
})

test('APK: una factura larga se lee en dos fotos y lo repetido cuenta una vez', async ({ page: p }) => {
  await comoApk(p, { hayNueva: false })
  await p.clock.setFixedTime(new Date('2026-12-23T10:00:00'))
  const papel = (...filas: string[]) => filas.flatMap((f, i) => f.split('|').map((texto, j) => ({ texto, x1: j * 400, y1: i * 30, x2: j * 400 + texto.length * 10, y2: i * 30, x3: j * 400, y3: i * 30 + 20 })))
  const arriba = papel('Supermercado Largo', 'Fecha 21/12/2026', 'Arroz selecto|100.00', 'Leche entera|80.00', 'Queso blanco|150.00', 'Pan de agua|40.00')
  const abajo = papel('Queso blanco|150.00', 'Pan de agua|40.00', 'Detergente|200.00', 'Jugo de naranja|60.00', 'TOTAL|630.00', 'EFECTIVO|700.00')
  const partes = (x: unknown[][]) => p.evaluate((y) => { Object.assign(window, { partes: y, turno: -1 }) }, x)
  const imagen = { name: 'foto.png', mimeType: 'image/png', buffer: await QRCode.toBuffer('hola', { width: 600, margin: 6 }) }
  const boton = (nombre: string) => p.getByRole('button', { name: nombre, exact: true })
  const foto = async (n: string) => {
    await p.setViewportSize({ width: 320, height: 640 })
    expect(await p.getByRole('dialog').evaluate((d) => d.scrollWidth - d.clientWidth)).toBeLessThanOrEqual(0)
    await p.setViewportSize({ width: 375, height: 812 })
    if (process.env.FOTOS) { await p.waitForTimeout(400); await p.screenshot({ path: `${process.env.FOTOS}/larga-${n}.png` }) }
  }
  const hoja = p.getByRole('dialog', { name: 'Revisa la factura' })
  const completa = async () => {
    await expect(hoja.getByLabel('Total')).toHaveValue('630')
    await expect(hoja.getByLabel('Comercio')).toHaveValue('Supermercado Largo')
    await expect(hoja.getByRole('status')).toContainText('suman justo el total')
    await expect(hoja.getByRole('button', { name: /^Queso blanco/ })).toHaveCount(1)
  }
  await p.goto('/')

  // Diciéndolo desde el principio
  await p.getByRole('button', { name: /^Escanear/ }).click()
  await foto('0')
  await boton('Es muy larga: en 2 fotos').click()
  await partes([arriba, abajo])
  await p.getByLabel('Tomar foto').setInputFiles(imagen)
  await expect(p.getByText('Foto 2: lo que sigue hacia abajo')).toBeVisible()
  await foto('1')
  await p.getByLabel('Tomar foto').setInputFiles(imagen)
  await completa()
  await foto('2')

  // O después, cuando la primera foto salió sin el final
  await boton('Escanear otra vez').click()
  await partes([arriba])
  await p.getByLabel('Tomar foto').setInputFiles(imagen)
  await expect(hoja.getByText('¿Falta el final?')).toBeVisible()
  await foto('3')
  await boton('Agregar otra foto').click()
  await partes([arriba, abajo])
  await p.getByLabel('Tomar foto').setInputFiles(imagen)
  await completa()
})
