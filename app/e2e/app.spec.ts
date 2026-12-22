import { chromium, expect, test, type Page } from '@playwright/test'
import { readFileSync, writeFileSync } from 'node:fs'
import QRCode from 'qrcode'
import type { FacturaRecibida } from '../src/dominio/factura'
import { hoy, sumarDias } from '../src/dominio/fechas'
import { aCodigos } from '../src/dominio/qr'

const FOTOS = process.env.FOTOS // carpeta opcional para guardar capturas
const foto = async (p: Page, nombre: string) => { if (FOTOS) { await p.waitForTimeout(300); await p.screenshot({ path: `${FOTOS}/${nombre}.png` }) } }
const boton = (p: Page, nombre: string | RegExp) => p.getByRole('button', { name: nombre, exact: typeof nombre === 'string' })
const disponible = (p: Page) => p.locator('p[class*=monto]')

/** Cualquier error de JavaScript hace fallar la prueba. */
function vigilar(p: Page) {
  const errores: string[] = []
  p.on('pageerror', (e) => errores.push(e.message))
  p.on('console', (m) => { if (m.type() === 'error') errores.push(m.text()) })
  return errores
}
async function saldo(p: Page, monto: string) {
  await p.goto('/')
  await boton(p, 'Escribir mi saldo').click()
  await p.getByRole('dialog').getByPlaceholder('0').fill(monto)
  await boton(p, 'Guardar saldo').click()
}
async function agregar(p: Page, tipo: RegExp) {
  await boton(p, 'Agregar').click()
  await p.getByRole('dialog').getByRole('button', { name: tipo }).click()
}
async function gasto(p: Page, monto: string, nombre: string, categoria = 'Alimentación') {
  await agregar(p, /^Gasto/)
  const d = p.getByRole('dialog')
  await d.getByPlaceholder('0').fill(monto)
  await d.getByLabel('Descripción').fill(nombre)
  await d.getByRole('button', { name: categoria, exact: true }).click()
  await boton(p, 'Guardar gasto').click()
  await expect(d).toBeHidden()
}

test('registrar, editar, deshacer, límites, metas e ingresos cuadran', async ({ page: p }) => {
  const errores = vigilar(p)
  await saldo(p, '20,000')
  await expect(disponible(p)).toHaveText('RD$20,000')

  // Límite y aviso
  await p.goto('/ajustes')
  await boton(p, 'Agregar límite').click()
  await p.getByLabel('Se aplica a').selectOption('Alimentación')
  await p.getByRole('dialog').getByPlaceholder('0').fill('5000')
  await boton(p, 'Guardar límite').click()
  await p.getByRole('link', { name: 'Inicio' }).click()
  await gasto(p, '4350.50', 'Supermercado')
  await expect(p.locator('.mensaje')).toContainText('Alimentación llegó al 85% del límite.')
  await expect(disponible(p)).toHaveText('RD$15,649.50')
  await foto(p, 'inicio-aviso')

  // Deshacer y volver a registrar
  await boton(p, 'Deshacer').click()
  await expect(disponible(p)).toHaveText('RD$20,000')
  await gasto(p, '1000', 'Colmado')

  // Editar
  await p.getByRole('button', { name: /Colmado/ }).click()
  await foto(p, 'detalle')
  await boton(p, 'Editar').click()
  await p.getByRole('dialog').getByPlaceholder('0').fill('1500')
  await foto(p, 'editar')
  await boton(p, 'Guardar cambios').click()
  await expect(disponible(p)).toHaveText('RD$18,500')

  // Eliminar y recuperar
  await p.getByRole('button', { name: /Colmado/ }).click()
  await boton(p, 'Eliminar').click()
  await expect(disponible(p)).toHaveText('RD$20,000')
  await boton(p, 'Deshacer').click()
  await expect(disponible(p)).toHaveText('RD$18,500')

  // Meta: aportar no es gastar
  await agregar(p, /^Meta de ahorro/)
  await p.getByLabel('Nombre de la meta').fill('Teléfono nuevo')
  await p.getByRole('dialog').getByPlaceholder('0').fill('10000')
  await boton(p, 'Crear meta').click()
  await p.getByRole('link', { name: 'Ahorros' }).click()
  await boton(p, 'Agregar a Teléfono nuevo').click()
  await boton(p, '+RD$2,000').click()
  await boton(p, '+RD$500').click()
  await boton(p, 'Agregar a la meta').click()
  await expect(p.getByText('25%')).toBeVisible()
  await foto(p, 'ahorros')

  // Ingreso futuro: no suma hasta confirmarlo
  await agregar(p, /^Ingreso/)
  await p.getByRole('dialog').getByPlaceholder('0').fill('32000')
  await p.getByLabel('Frecuencia').selectOption('Quincenal')
  await p.getByLabel('Primer pago').fill(sumarDias(hoy(), 1))
  await boton(p, 'Guardar ingreso').click()
  await p.getByRole('link', { name: 'Inicio' }).click()
  await expect(disponible(p)).toHaveText('RD$16,000')
  await p.goto('/movimientos/ingresos')
  await foto(p, 'ingresos')
  await boton(p, 'Ya lo recibí').first().click()
  await p.getByRole('link', { name: 'Inicio' }).click()
  await expect(disponible(p)).toHaveText('RD$48,000')
  await foto(p, 'inicio')
  await p.goto('/movimientos/gastos'); await foto(p, 'gastos')
  await p.goto('/estadisticas'); await foto(p, 'estadisticas')
  await expect(p.getByText('Disponible').locator('..')).toContainText('RD$48,000')
  await p.goto('/historial'); await foto(p, 'historial')
  await expect(p.getByText('Monto: de RD$1,000 a RD$1,500')).toBeVisible()

  // Tema oscuro
  await p.goto('/ajustes'); await boton(p, 'Oscuro').click(); await foto(p, 'oscuro-ajustes')
  await p.goto('/'); await foto(p, 'oscuro-inicio')
  await p.goto('/estadisticas'); await p.getByText('En qué gastaste').scrollIntoViewIfNeeded(); await p.mouse.wheel(0, 500); await foto(p, 'oscuro-estadisticas')

  // Nada se sale de la pantalla, ni con el teléfono más angosto
  await p.setViewportSize({ width: 320, height: 640 })
  for (const ruta of ['/', '/movimientos/gastos', '/movimientos/ingresos', '/ahorros', '/estadisticas', '/ajustes', '/historial']) {
    await p.goto(ruta)
    await p.locator('main').waitFor()
    expect(await p.evaluate(() => document.documentElement.scrollWidth - innerWidth), ruta).toBeLessThanOrEqual(0)
  }
  expect(errores).toEqual([])
})

test('la copia cifrada se guarda y se restaura', async ({ page: p }) => {
  const errores = vigilar(p)
  await saldo(p, '7000')
  await p.goto('/ajustes')
  await boton(p, 'Guardar copia').click()
  await p.getByLabel('Contraseña (mínimo 8 caracteres)').fill('contraseña de prueba')
  await p.getByLabel('Repite la contraseña').fill('contraseña de prueba')
  const [descarga] = await Promise.all([p.waitForEvent('download'), boton(p, 'Crear copia cifrada').click()])
  const ruta = await descarga.path()
  expect(readFileSync(ruta, 'utf8')).not.toContain('Saldo inicial')
  await p.goto('/')
  await gasto(p, '100', 'Posterior a la copia')
  await p.goto('/ajustes')
  await boton(p, 'Restaurar').click()
  await p.getByLabel('Archivo de la copia').setInputFiles({ name: 'copia.json', mimeType: 'application/json', buffer: readFileSync(ruta) })
  await p.getByLabel('Contraseña de la copia').fill('incorrecta')
  await boton(p, 'Abrir copia').click()
  await expect(p.getByRole('alert')).toContainText('contraseña no es correcta')
  await p.getByLabel('Contraseña de la copia').fill('contraseña de prueba')
  await boton(p, 'Abrir copia').click()
  await boton(p, 'Reemplazar con la copia').click()
  // Hay que esperar: salir de la página a mitad cancelaría la restauración (y dejaría los datos como estaban).
  await expect(p.locator('.mensaje')).toContainText('Copia restaurada')
  await p.goto('/')
  await expect(disponible(p)).toHaveText('RD$7,000')
  expect(errores).toEqual([])
})

test('el PIN bloquea la app y resiste intentos repetidos', async ({ page: p }) => {
  await saldo(p, '5000')
  await p.goto('/ajustes')
  await p.getByRole('switch', { name: /Pedir PIN/ }).click()
  await p.getByLabel('PIN de 6 números').fill('135790')
  await p.getByLabel('Repite el PIN').fill('135790')
  await boton(p, 'Activar bloqueo').click()
  await expect(p.getByRole('switch', { name: /Pedir PIN/ })).toBeChecked()
  await p.goto('/')
  await expect(p.getByText('Escribe tu PIN')).toBeVisible()
  await expect(p.getByText('RD$5,000')).toHaveCount(0)
  await foto(p, 'bloqueo')
  const campo = p.getByLabel('PIN de 6 números')
  await campo.fill('135790')
  await expect(disponible(p)).toHaveText('RD$5,000')
  await p.reload()
  for (let i = 0; i < 5; i++) { await campo.fill('000000'); await expect(campo).toHaveValue('') }
  await expect(p.getByText(/Podrás probar otra vez/)).toBeVisible()
  await p.reload()
  await expect(campo).toBeDisabled() // recargar no evita la espera
})

test('funciona sin conexión y conserva los datos', async ({ page: p, context }) => {
  await saldo(p, '900')
  await p.evaluate(() => navigator.serviceWorker.ready)
  await p.reload()
  await context.setOffline(true)
  await p.goto('/ahorros')
  await expect(p.getByRole('heading', { name: 'Ahorros' })).toBeVisible()
  await p.goto('/')
  await gasto(p, '100', 'Sin Internet')
  await p.reload()
  await expect(disponible(p)).toHaveText('RD$800')
})

const factura: FacturaRecibida = {
  version: 1, id: 'prueba-e2e-00000001', comercio: 'Supermercado de ejemplo', fecha: hoy(), ncf: 'B0200000123', moneda: 'DOP',
  lineas: [
    ...['Arroz 10 lb', 'Pollo', 'Leche entera', 'Aceite de soya', 'Café molido', 'Queso', 'Habichuelas rojas'].map((descripcion, i) => ({ descripcion, cantidad: '1', precioCentavos: 10000 + i * 137, impuestoCentavos: 0, totalCentavos: 10000 + i * 137 })),
    { descripcion: 'Champú', cantidad: '1', precioCentavos: 31000, impuestoCentavos: 5580, totalCentavos: 36580 },
    { descripcion: 'Cable USB-C', cantidad: '1', precioCentavos: 35000, impuestoCentavos: 6300, totalCentavos: 41300 },
  ],
  impuestoCentavos: 11880, totalCentavos: 0,
}
factura.totalCentavos = factura.lineas.reduce((s, l) => s + l.totalCentavos, 0)
const TOTAL = 'RD$' + (factura.totalCentavos / 100).toLocaleString('en-US')

async function registrar(p: Page) {
  await expect(p.getByRole('dialog', { name: 'Factura recibida' })).toBeVisible()
  await expect(p.getByLabel('Categoría de Champú')).toHaveValue('Compras personales')
  await foto(p, 'factura')
  await boton(p, 'Registrar 3 gastos').click()
  await expect(p.locator('.mensaje')).toContainText(`Factura de ${TOTAL} registrada`)
}

test('importa una factura desde un archivo y rechaza la repetida', async ({ page: p }) => {
  const archivo = (f: object) => ({ name: 'factura.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(f)) })
  await saldo(p, '5000')
  await agregar(p, /^Factura/)
  const entrada = p.getByLabel('O importa el archivo de la factura')
  await entrada.setInputFiles(archivo({ ...factura, totalCentavos: 1 }))
  await expect(p.getByRole('alert')).toContainText('no suman el total')
  await entrada.setInputFiles(archivo(factura))
  await registrar(p)
  await expect(disponible(p)).toHaveText('RD$' + (5000 - factura.totalCentavos / 100).toLocaleString('en-US'))
  await agregar(p, /^Factura/)
  await entrada.setInputFiles(archivo(factura))
  await expect(p.getByRole('alert')).toContainText('ya está registrada')
})

/** Crea un video con los códigos turnándose, como los mostraría la PC. */
function video(ruta: string, codigos: string[]) {
  const lado = 640
  const cuadros: Buffer[] = [Buffer.from(`YUV4MPEG2 W${lado} H${lado} F10:1 Ip A1:1 C420jpeg\n`)]
  for (const c of codigos) {
    const { modules } = QRCode.create(c, { errorCorrectionLevel: 'M' })
    const e = Math.floor(lado / (modules.size + 8)), margen = Math.floor((lado - modules.size * e) / 2)
    const y = Buffer.alloc(lado * lado, 235)
    for (let f = 0; f < modules.size * e; f++) for (let x = 0; x < modules.size * e; x++) if (modules.get(Math.floor(f / e), Math.floor(x / e))) y[(f + margen) * lado + x + margen] = 16
    for (let i = 0; i < 8; i++) cuadros.push(Buffer.from('FRAME\n'), y, Buffer.alloc((lado * lado) / 2, 128))
  }
  writeFileSync(ruta, Buffer.concat(cuadros))
}

test('lee con la cámara una factura repartida en varios códigos', async ({ baseURL }, info) => {
  const codigos = await aCodigos(factura, 200)
  expect(codigos.length).toBeGreaterThan(1)
  const ruta = info.outputPath('codigos.y4m')
  video(ruta, codigos)
  const navegador = await chromium.launch({ channel: 'msedge', args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream', `--use-file-for-fake-video-capture=${ruta}`] })
  const p = await navegador.newPage({ baseURL, viewport: { width: 375, height: 812 } })
  const errores = vigilar(p)
  await saldo(p, '5000')
  await agregar(p, /^Factura/)
  await foto(p, 'escanear')
  await registrar(p)
  expect(errores).toEqual([])
  await navegador.close()
})
