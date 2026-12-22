import { devices, expect, test } from '@playwright/test'

const { defaultBrowserType: _, ...pixel } = devices['Pixel 7']!
test.use(pixel)

test('el botón de Inicio abre la ventana de instalación del navegador', async ({ page: p }) => {
  await p.goto('/')
  await p.getByRole('region', { name: 'Instalar la app' }).waitFor()
  await p.evaluate(() => {
    const e = new Event('beforeinstallprompt', { cancelable: true })
    Object.assign(e, { prompt: async () => { (window as { abierta?: boolean }).abierta = true } })
    window.dispatchEvent(e)
  })
  await p.getByRole('button', { name: 'Instalar', exact: true }).click()
  expect(await p.evaluate(() => (window as { abierta?: boolean }).abierta)).toBe(true)
  await p.evaluate(() => window.dispatchEvent(new Event('appinstalled')))
  await expect(p.getByRole('region', { name: 'Instalar la app' })).toHaveCount(0)
})

test('sin oferta del navegador, explica los pasos', async ({ page: p }) => {
  await p.goto('/')
  await p.getByRole('button', { name: 'Instalar', exact: true }).click()
  await expect(p.getByRole('dialog', { name: 'Cómo instalarla' })).toContainText('tres puntos')
  await p.waitForTimeout(400)
  if (process.env.FOTOS) await p.screenshot({ path: `${process.env.FOTOS}/instalar-pasos.png` })
  await p.getByRole('button', { name: 'Cerrar' }).click()
  if (process.env.FOTOS) await p.screenshot({ path: `${process.env.FOTOS}/instalar-inicio.png` })
  await p.getByRole('button', { name: 'Ahora no' }).click()
  await p.reload()
  await expect(p.getByText('Disponible hoy')).toBeVisible()
  await expect(p.getByRole('region', { name: 'Instalar la app' })).toHaveCount(0)
})
