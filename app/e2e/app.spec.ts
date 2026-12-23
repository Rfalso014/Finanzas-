import { chromium, expect, test, type Page } from '@playwright/test'
import { readFileSync, writeFileSync } from 'node:fs'
import QRCode from 'qrcode'
import type { FacturaRecibida } from '../src/dominio/factura'
import { hoy, sumarDias } from '../src/dominio/fechas'
import { aCodigos } from '../src/dominio/qr'

const FOTOS = process.env.FOTOS // carpeta opcional para guardar capturas
const foto = async (p: Page, nombre: string) => { if (FOTOS) { await p.waitForTimeout(300); await p.screenshot({ path: `${FOTOS}/${nombre}.png` }) } }
const boton = (p: Page, nombre: string | RegExp) => p.getByRole('button', { name: nombre, exact: typeof nombre === 'string' })
const disponible = (p: Page) => p.locator('[data-cifra]')

// En Inicio el dial puede mostrar el día o el mes. Las cuentas se comprueban con el mes, que no depende de la fecha.
test.beforeEach(({ page }) => page.addInitScript(() => localStorage.setItem('inicio-ver', 'mes')))
const irA = (p: Page, nombre: 'Inicio' | 'Gastos' | 'Ahorros' | 'Más') => p.getByRole('navigation', { name: 'Principal' }).getByRole('link', { name: nombre }).click()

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
/** Escribe en el teclado propio de la app. */
async function teclear(p: Page, monto: string) {
  for (const t of monto) await p.getByRole('group', { name: 'Teclado' }).getByRole('button', { name: t === '.' ? 'Punto' : t, exact: true }).click()
}
const elegir = (p: Page, nombre: string) => p.getByRole('dialog').getByRole('button', { name: nombre, exact: true }).click()
async function abrirEscaner(p: Page) {
  await boton(p, 'Agregar').click()
  await boton(p, 'Escanear factura').click()
}
/** El botón rojo de la caja: guarda el ticket. */
const anotar = (p: Page) => p.getByRole('dialog').getByRole('button', { name: /^Anotar/ }).click()
async function gasto(p: Page, monto: string, nombre: string, categoria = 'Comida') {
  await boton(p, 'Agregar').click()
  const d = p.getByRole('dialog')
  await teclear(p, monto)
  await d.getByLabel('Nombre').fill(nombre)
  await elegir(p, categoria) // la tecla de color imprime una línea en el ticket
  await anotar(p)
  await expect(d).toBeHidden()
}
/** Ni desplazamiento lateral ni botones que se salgan o sean difíciles de tocar. */
async function revisarAncho(p: Page, donde: string) {
  const mal = await p.evaluate(() => {
    const fuera = document.documentElement.scrollWidth - innerWidth
    const botones = [...document.querySelectorAll('button, a')].filter((b) => !b.closest('.deslizable')).flatMap((b) => {
      const c = b.getBoundingClientRect()
      return c.width && (c.left < -1 || c.right > innerWidth + 1 || c.height < 43 || c.width < 34) ? [`${b.textContent || b.getAttribute('aria-label')} ${Math.round(c.width)}x${Math.round(c.height)}`] : []
    })
    return { fuera, botones }
  })
  expect(mal, donde).toEqual({ fuera: 0, botones: [] })
}
const RUTAS = ['/', '/cuenta', '/mas', '/buscar', '/gastos', '/lista', '/limites', '/ahorros', '/comparar', '/pagos', '/deudas', '/alcanza', '/ingresos', '/ajustes', '/historial']

test('registrar, editar, deshacer, límites, metas e ingresos cuadran', async ({ page: p }) => {
  const errores = vigilar(p)
  await saldo(p, '20,000')
  await expect(disponible(p)).toHaveText('RD$20,000')

  // Límite y aviso
  await irA(p, 'Más')
  await boton(p, /^Límites/).click()
  await boton(p, 'Agregar límite').click()
  await elegir(p, 'Comida')
  await p.getByRole('dialog').getByPlaceholder('0').fill('5000')
  await boton(p, 'Guardar límite').click()
  await irA(p, 'Inicio')
  await gasto(p, '4350.5', 'Supermercado')
  await expect(p.locator('.mensaje')).toContainText('Comida llegó al 85% del límite.')
  await expect(disponible(p)).toHaveText('RD$15,649.50')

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

  // Meta: ahorrar no es gastar
  await irA(p, 'Ahorros')
  await boton(p, 'Crear una meta').click()
  await p.getByLabel('Nombre de la meta').fill('Teléfono nuevo')
  await p.getByRole('dialog').getByPlaceholder('0').fill('10000')
  await boton(p, 'Crear meta').click()
  await boton(p, 'Guardar en Teléfono nuevo').click()
  await teclear(p, '2437')
  await elegir(p, 'Guardar en Teléfono nuevo')
  await expect(p.getByRole('dialog')).toBeHidden()
  await boton(p, 'Guardar en Teléfono nuevo').click()
  await teclear(p, '63')
  await foto(p, 'agregar-ahorro')
  await elegir(p, 'Guardar en Teléfono nuevo')
  await expect(p.getByRole('region', { name: 'Teléfono nuevo' })).toContainText('TienesRD$2,500FaltanRD$7,500')
  await foto(p, 'ahorros')

  // Ingreso futuro: no suma hasta confirmarlo
  await p.goto('/ingresos')
  await boton(p, 'Poner mi salario').click()
  await boton(p, 'Quincenal').click()
  await p.getByRole('dialog').getByPlaceholder('0').fill('32000')
  await p.getByLabel('Próximo cobro').fill(sumarDias(hoy(), 1))
  await foto(p, 'salario')
  await boton(p, 'Guardar mi salario').click()
  await irA(p, 'Inicio')
  await expect(disponible(p)).toHaveText('RD$16,000')
  await p.goto('/ingresos')
  await foto(p, 'ingresos')
  await boton(p, /^Ya recibí/).first().click()
  await irA(p, 'Inicio')
  await expect(disponible(p)).toHaveText('RD$48,000')
  await irA(p, 'Gastos')
  await boton(p, /^Balance del mes/).click()
  await expect(p.getByText('Dinero disponible').locator('..')).toContainText('RD$48,000')
  await p.goto('/historial'); await foto(p, 'historial')
  await expect(p.getByText('Monto: de RD$1,000 a RD$1,500')).toBeVisible()
  await p.goto('/ajustes'); await foto(p, 'ajustes')

  // Nada se sale de la pantalla, ni con el teléfono más angosto
  await p.setViewportSize({ width: 320, height: 640 })
  for (const ruta of RUTAS) { await p.goto(ruta); await p.locator('main').waitFor(); await revisarAncho(p, ruta) }
  expect(errores).toEqual([])
})

test('el salario diario se suma por días y se puede pasar a semanal', async ({ page: p }) => {
  const errores = vigilar(p)
  await p.clock.setFixedTime(new Date('2026-12-22T10:00:00')) // martes
  await saldo(p, '1000')
  await boton(p, /^Mi salario/).click()
  await boton(p, 'Diario').click()
  await p.getByRole('dialog').getByPlaceholder('0').fill('500')
  await expect(p.getByText('Se suman RD$500 hoy. Después: 23 dic y 24 dic.')).toBeVisible()
  await foto(p, 'salario-diario')
  await p.setViewportSize({ width: 320, height: 640 }); await revisarAncho(p, 'salario'); await p.setViewportSize({ width: 375, height: 812 })
  await p.getByRole('switch', { name: /Sumarlo solo/ }).click() // aquí se confirma a mano
  await boton(p, 'Guardar mi salario').click()
  await expect(disponible(p)).toHaveText('RD$1,500')
  await expect(boton(p, /^Mi salario/)).toContainText('Llega mañana')

  // Tres días después hay tres cobros sin confirmar (23, 24 y 25)
  await p.clock.setFixedTime(new Date('2026-12-25T10:00:00'))
  await p.goto('/ingresos')
  await expect(boton(p, /^Ya recibí Sueldo/)).toHaveCount(4) // y el próximo, el lunes 28
  await foto(p, 'ingresos-diario')
  await boton(p, 'Ya recibí los 3 que tocaban').click()
  await expect(boton(p, /^Ya recibí Sueldo/)).toHaveCount(1)

  await boton(p, /^Sueldo, diario/).click()
  await boton(p, 'Semanal').click()
  await p.getByRole('dialog').getByPlaceholder('0').fill('3000')
  await p.getByLabel('Próximo cobro').fill('2026-12-31')
  await boton(p, 'Guardar cambios').click()
  await expect(boton(p, /^Sueldo, semanal/)).toContainText('RD$3,000. Llega el jueves 31')
  await expect(p.getByRole('button', { name: /^Ya recibí Sueldo/ })).toHaveCount(1)
  await irA(p, 'Inicio')
  await expect(disponible(p)).toHaveText('RD$3,000')
  expect(errores).toEqual([])
})

test('cobro quincenal: el día 15 la quincena se suma sola otra vez', async ({ page: p }) => {
  const errores = vigilar(p)
  await p.clock.setFixedTime(new Date('2027-01-10T10:00:00'))
  await saldo(p, '1000')
  await boton(p, /^Mi salario/).click()
  await p.getByRole('dialog').getByPlaceholder('0').fill('16000')
  await p.getByLabel('Próximo cobro').fill('2027-01-15')
  await p.getByLabel('Nombre (opcional)').fill('Quincena')
  await foto(p, 'salario-quincenal')
  await boton(p, 'Guardar mi salario').click()
  await expect(p.locator('.mensaje')).toContainText('Salario guardado.') // antes de adelantar el reloj
  await expect(disponible(p)).toHaveText('RD$1,000')

  await p.clock.setFixedTime(new Date('2027-01-15T08:00:00'))
  await p.goto('/')
  await expect(p.locator('.mensaje')).toContainText('Llegó Quincena: RD$16,000')
  await expect(disponible(p)).toHaveText('RD$17,000')
  await expect(boton(p, /^Mi salario/)).toContainText('Llega el 30 ene')
  await foto(p, 'llego-quincena')
  await p.goto('/')
  await expect(disponible(p)).toHaveText('RD$17,000') // abrir otra vez no la repite
  await p.goto('/ingresos'); await foto(p, 'ingresos-quincenal')

  // La siguiente también; y si aún no te pagaron, se deshace y no vuelve sola.
  await p.clock.setFixedTime(new Date('2027-01-30T08:00:00'))
  await p.goto('/')
  await expect(disponible(p)).toHaveText('RD$33,000')
  await boton(p, 'Deshacer').click()
  await expect(disponible(p)).toHaveText('RD$17,000')
  await p.goto('/')
  await expect(p.getByText('¿Ya lo recibiste?')).toBeVisible()
  await expect(disponible(p)).toHaveText('RD$17,000')
  expect(errores).toEqual([])
})

test('gastos fijos, deudas y ¿me alcanza? cambian lo que puedes gastar', async ({ page: p }) => {
  const errores = vigilar(p)
  await p.clock.setFixedTime(new Date('2026-12-22T10:00:00'))
  await saldo(p, '10000')

  // Un gasto fijo se reserva antes de pagarlo
  await irA(p, 'Más')
  await boton(p, /^Gastos fijos/).click()
  const crear = async (nombre: string, monto: string, dia: string) => {
    await boton(p, 'Agregar gasto fijo').click()
    await p.getByRole('dialog').getByPlaceholder('0').fill(monto)
    await p.getByLabel('Nombre del gasto').fill(nombre)
    await p.getByLabel('Día del mes').fill(dia)
    await elegir(p, 'Tarjeta')
    if (dia === '1') await expect(p.getByText('Empieza a contar en enero')).toBeVisible()
    await boton(p, 'Crear gasto fijo').click()
    await expect(p.getByRole('dialog')).toBeHidden()
  }
  await crear('Internet', '1800', '26')
  await crear('Alquiler', '5000', '1')
  await expect(disponible(p)).toHaveText('RD$1,800')
  await expect(p.getByText('Internet vence en 4 días', { exact: true })).toBeVisible()
  await expect(p.getByText('Empieza en enero, día 1')).toBeVisible()
  await boton(p, /^Día 26, Internet/).click()
  await expect(p.getByRole('heading', { name: 'Día 26' })).toBeVisible()
  await expect(boton(p, 'Editar Alquiler')).toHaveCount(0)
  await boton(p, 'Ver todos').click()
  await boton(p, 'Volver').click()
  await expect(p.getByRole('heading', { name: 'Más' })).toBeVisible()
  await irA(p, 'Inicio')
  await expect(disponible(p)).toHaveText('RD$8,200')
  await boton(p, /^Te quedan este mes/).click()
  await expect(p.getByText('Hoy puedes gastar')).toBeVisible()
  await expect(disponible(p)).toHaveText('RD$820')
  await p.goto('/pagos')
  await boton(p, 'Marcar Internet como pagado').click()
  await expect(p.getByText('No falta ningún pago este mes')).toBeVisible()
  await boton(p, 'Deshacer').click()
  await expect(disponible(p)).toHaveText('RD$1,800')
  await boton(p, 'Marcar Internet como pagado').click()
  await expect(p.locator('.mensaje')).toContainText('Internet pagado')
  await p.goto('/')
  await expect(disponible(p)).toHaveText('RD$8,200') // no se resta dos veces
  await expect(boton(p, /^Internet/)).toContainText('Hoy, tarjeta')

  // Deudas: el abono es libre y no cuenta como ingreso
  await boton(p, /^Deudas/).click()
  await expect(boton(p, 'Debo')).toHaveClass(/activo/) // lo que debes va primero
  await boton(p, 'Me deben').click()
  await boton(p, 'Alguien me debe').click()
  await p.getByRole('dialog').getByPlaceholder('0').fill('1500')
  await p.getByLabel('Nombre de la persona').fill('Carlos')
  await p.getByRole('switch', { name: /Le presté/ }).click()
  await boton(p, 'Crear deuda').click()
  await boton(p, 'Abonar, Carlos').click()
  await p.getByRole('dialog').getByPlaceholder('0').fill('1600')
  await expect(boton(p, 'Guardar abono')).toBeDisabled()
  await p.getByRole('dialog').getByPlaceholder('0').fill('375')
  await boton(p, 'Guardar abono').click()
  await expect(p.getByRole('region', { name: 'Carlos' })).toContainText('AbonadoRD$375FaltaRD$1,125')
  await boton(p, 'Me pagó todo, Carlos').click()
  await expect(p.getByText('Deuda saldada')).toBeVisible()
  await boton(p, 'Deshacer').click()
  await expect(p.getByText('Deuda saldada')).toHaveCount(0)
  await expect(p.locator('.mensaje')).toContainText('Cambio deshecho')
  await p.goto('/')
  await expect(disponible(p)).toHaveText('RD$7,075')
  await p.goto('/ingresos')
  await expect(p.getByText('No hay ingresos')).toBeVisible()

  // ¿Me alcanza?
  await p.goto('/alcanza')
  await teclear(p, '8000')
  await expect(p.getByText('Este mes no')).toBeVisible()
  await expect(p.getByText('Te faltarían RD$925.')).toBeVisible()
  await expect(boton(p, 'Comprarlo')).toHaveCount(0)
  for (let i = 0; i < 4; i++) await boton(p, 'Borrar').click()
  await teclear(p, '250')
  await expect(p.getByText('Sí, te alcanza')).toBeVisible()
  await boton(p, 'Ahorrar para esto').click()
  await expect(p.getByLabel('Nombre de la meta')).toHaveValue('Compra de comida')
  await boton(p, 'Cerrar').click()
  await boton(p, 'Comprarlo').click()
  await expect(p.getByRole('dialog').locator('[data-monto]')).toHaveText('RD$250')
  await expect(p.getByRole('dialog').getByRole('button', { name: 'Transferencia' })).toHaveCount(0)
  await elegir(p, 'Pagaste con Efectivo. Toca para cambiar')
  await elegir(p, 'Comida')
  await anotar(p)
  await expect(p.locator('.mensaje')).toContainText('RD$250 en Comida')
  await p.goto('/')
  await expect(disponible(p)).toHaveText('RD$6,825')
  await boton(p, 'Agregar').click()
  await expect(p.getByRole('dialog').getByRole('button', { name: /^Pagaste con Tarjeta/ })).toBeVisible() // recuerda el último método
  expect(errores).toEqual([])
})

test('ahorrar respeta lo disponible y celebra la meta cumplida', async ({ page: p }) => {
  const errores = vigilar(p)
  await saldo(p, '900')
  await boton(p, 'Agregar').click()
  await elegir(p, 'Ahorro')
  await boton(p, 'Nueva meta').click()
  await p.getByLabel('Nombre de la meta').fill('Zapatos')
  await p.getByRole('dialog').getByPlaceholder('0').fill('1000')
  await boton(p, 'Crear meta').click()
  await boton(p, 'Agregar').click()
  await elegir(p, 'Ahorro')
  await teclear(p, '950')
  await expect(p.getByText('Solo tienes RD$900 disponibles')).toBeVisible()
  await elegir(p, 'Zapatos')
  await expect(p.getByRole('alert')).toContainText('Solo tienes RD$900 disponibles') // no guarda de más
  await boton(p, 'Borrar').click()
  await elegir(p, 'Zapatos')
  await anotar(p)
  await expect(p.locator('.mensaje')).toContainText('Guardaste RD$95 en Zapatos')
  await boton(p, 'Agregar').click()
  await elegir(p, 'Ingreso')
  await teclear(p, '500')
  await elegir(p, 'Sueldo')
  await anotar(p)
  await irA(p, 'Ahorros')
  await boton(p, 'Guardar en Zapatos').click()
  await p.keyboard.type('999') // un teclado físico también sirve
  await expect(p.getByText('Completas la meta y guardas RD$94 extra')).toBeVisible()
  await elegir(p, 'Guardar en Zapatos')
  const logrado = p.getByRole('dialog', { name: '¡Logrado!' })
  await expect(logrado).toContainText('RD$94 extra')
  await foto(p, 'fiesta')
  await boton(p, 'Dejarla así').click()
  await expect(p.getByText('Logrado, con extra')).toBeVisible()
  await expect(p.getByRole('region', { name: 'Zapatos' })).toContainText('TienesRD$1,094ExtraRD$94')
  await foto(p, 'extra')
  // Otro extra vuelve a preguntar; esta vez se sube la meta
  await boton(p, 'Guardar en Zapatos').click()
  await teclear(p, '6')
  await elegir(p, 'Guardar en Zapatos')
  await expect(logrado).toContainText('RD$100 extra')
  await logrado.getByLabel('Nueva cantidad').fill('1000')
  await expect(boton(p, 'Subir la meta')).toBeDisabled()
  await logrado.getByLabel('Nueva cantidad').fill('1500')
  await boton(p, 'Subir la meta').click()
  await expect(p.getByRole('region', { name: 'Zapatos' })).toContainText('TienesRD$1,100FaltanRD$400')
  await boton(p, 'Sacar de Zapatos').click()
  await teclear(p, '100')
  await elegir(p, 'Sacar de Zapatos')
  await expect(p.locator('.mensaje')).toContainText('Sacaste RD$100')
  await p.goto('/')
  await expect(disponible(p)).toHaveText('RD$400')
  expect(errores).toEqual([])
})

test('un ticket con varias cosas se anota y se deshace entero', async ({ page: p }) => {
  const errores = vigilar(p)
  await saldo(p, '5000')
  await boton(p, 'Agregar').click()
  const d = p.getByRole('dialog')
  const ticket = d.getByRole('list', { name: 'Ticket' })
  await anotar(p)
  await expect(p.getByRole('alert')).toHaveText('Primero escribe el monto')
  await d.getByLabel('Nombre').fill('Café')
  await teclear(p, '75')
  await anotar(p)
  await expect(p.getByRole('alert')).toHaveText('Falta tocar en qué fue')
  await elegir(p, 'Comida')
  await expect(d.getByLabel('Nombre')).toHaveValue('')
  for (const [monto, donde] of [['200', 'Transporte'], ['1200', 'Servicios'], ['60.5', 'Salud']] as const) { await teclear(p, monto); await elegir(p, donde) }
  await expect(ticket.getByRole('listitem')).toHaveCount(4)
  await foto(p, 'ticket')
  await boton(p, 'Quitar Salud').click()
  await expect(boton(p, 'Más opciones')).toHaveCount(0)
  await elegir(p, 'Ahorro') // no se pierde lo impreso
  await expect(p.getByRole('alert')).toHaveText('Primero anota o borra este ticket')
  await expect(ticket.getByRole('listitem')).toHaveText([/Café.*75/, /Transporte.*200/, /Servicios.*1,200/])
  await p.setViewportSize({ width: 320, height: 640 }); await revisarAncho(p, 'ticket'); await foto(p, 'ticket-320'); await p.setViewportSize({ width: 375, height: 812 })
  await teclear(p, '9')
  await anotar(p)
  await expect(p.getByRole('alert')).toHaveText('Falta tocar en qué fueron los RD$9')
  await boton(p, 'Borrar').click()
  await boton(p, 'Anotar RD$1,475').click()
  await expect(p.locator('.mensaje')).toContainText('3 gastos anotados: RD$1,475')
  await expect(disponible(p)).toHaveText('RD$3,525')
  await expect(boton(p, /^Café/)).toBeVisible()
  await boton(p, 'Deshacer').click()
  await expect(disponible(p)).toHaveText('RD$5,000')
  // Un ahorro repartido no puede pasar de lo que tienes, contando lo ya impreso
  for (const meta of ['Viaje', 'Emergencia']) {
    await p.goto('/ahorros')
    await boton(p, 'Crear una meta').click()
    await d.getByLabel('Nombre de la meta').fill(meta)
    await d.getByPlaceholder('0').fill('9000')
    await boton(p, 'Crear meta').click()
    await expect(d).toBeHidden()
  }
  await boton(p, 'Agregar').click()
  await teclear(p, '3000'); await elegir(p, 'Viaje')
  await teclear(p, '2500'); await elegir(p, 'Emergencia')
  await expect(p.getByRole('alert')).toHaveText('Solo tienes RD$2,000 disponibles')
  await boton(p, 'Borrar').click()
  await elegir(p, 'Emergencia')
  await foto(p, 'ticket-ahorro')
  await anotar(p)
  await expect(p.locator('.mensaje')).toContainText('Guardaste RD$3,250')
  await p.goto('/')
  await expect(disponible(p)).toHaveText('RD$1,750')
  expect(errores).toEqual([])
})

test('«Otros» permite inventar una categoría, que aparece en límites, buscador y gastos fijos', async ({ page: p }) => {
  const errores = vigilar(p)
  await saldo(p, '9000')
  const d = p.getByRole('dialog')
  await boton(p, 'Agregar').click()
  await teclear(p, '300')
  await elegir(p, 'Otros')
  await expect(boton(p, 'Usar nombre')).toBeDisabled()
  await d.getByLabel('¿Cómo se llama?').fill('mascota')
  await foto(p, 'otros-nombre')
  await boton(p, 'Usar nombre').click()
  await anotar(p)
  await expect(p.locator('.mensaje')).toContainText('RD$300 en Mascota')
  // La segunda vez ya es una categoría más, y el mismo nombre no la duplica
  await boton(p, 'Agregar').click()
  await teclear(p, '200')
  await foto(p, 'otros-propia')
  await elegir(p, 'Otros')
  await d.getByLabel('¿Cómo se llama?').fill('MASCOTA')
  await p.keyboard.press('Enter')
  await anotar(p)
  await expect(p.locator('.mensaje')).toContainText('RD$200 en Mascota')
  // Sin nombre sigue siendo Otros
  await boton(p, 'Agregar').click()
  await teclear(p, '50')
  await elegir(p, 'Otros')
  await boton(p, 'Sin nombre').click()
  await anotar(p)
  await expect(p.locator('.mensaje')).toContainText('RD$50 en Otros')
  // Límites la muestra aunque no tenga límite
  await p.goto('/limites')
  await foto(p, 'limites-sueltas')
  await boton(p, /^Mascota/).click()
  await d.getByPlaceholder('0').fill('400')
  await boton(p, 'Guardar límite').click()
  await expect(boton(p, /^Mascota/)).toContainText('por RD$100')
  await boton(p, 'Agregar límite').click()
  await foto(p, 'limite-nuevo')
  await elegir(p, 'Mascota')
  await expect(d).toContainText('Mascota ya tiene un límite de RD$400')
  await elegir(p, 'Otros')
  await d.getByLabel('¿Cómo se llama?').fill('Gimnasio')
  await boton(p, 'Usar nombre').click()
  await expect(d.getByRole('button', { name: 'Gimnasio' })).toHaveAttribute('aria-pressed', 'true')
  await d.getByPlaceholder('0').fill('1500')
  await boton(p, 'Guardar límite').click()
  await expect(d).toBeHidden()
  await expect(boton(p, /^Gimnasio/)).toContainText('te quedan RD$1,500')
  await p.goto('/buscar')
  await p.getByRole('searchbox').fill('mascota')
  await expect(p.locator('.respuesta')).toContainText('En Mascota gastaste este mesRD$500')
  await p.goto('/')
  // Ingreso con nombre propio y deuda desde el mismo botón
  await boton(p, 'Agregar').click()
  await elegir(p, 'Ingreso')
  await teclear(p, '100')
  await elegir(p, 'Otros')
  await d.getByLabel('¿Cómo se llama?').fill('Propinas')
  await boton(p, 'Usar nombre').click()
  await anotar(p)
  await boton(p, 'Agregar').click()
  await elegir(p, 'Ingreso')
  await expect(d.getByRole('button', { name: 'Propinas' })).toBeVisible()
  await elegir(p, 'Deuda')
  await teclear(p, '700')
  await foto(p, 'agregar-deuda')
  await p.setViewportSize({ width: 320, height: 640 })
  await revisarAncho(p, 'agregar deuda'); await elegir(p, 'Gasto'); await revisarAncho(p, 'agregar gasto')
  await p.setViewportSize({ width: 375, height: 812 })
  await elegir(p, 'Deuda')
  await boton(p, 'Yo debo').click()
  await expect(d.getByPlaceholder('0')).toHaveValue('700')
  await d.getByLabel('Nombre de la persona').fill('Ana')
  await boton(p, 'Crear deuda').click()
  await boton(p, 'Agregar').click()
  await elegir(p, 'Deuda')
  await expect(d.getByRole('button', { name: 'A Ana' })).toBeVisible()
  expect(errores).toEqual([])
})

/** Llena la base como la dejaría alguien que usa la app desde hace tres meses. */
async function conDatos(p: Page) {
  await p.clock.setFixedTime(new Date('2026-12-22T10:00:00'))
  await p.goto('/')
  await boton(p, 'Escribir mi saldo').waitFor()
  await p.evaluate(async () => {
    const P = 'principal', c = '2026-12-01T00:00:00Z'
    let n = 0
    const g = (fecha: string, descripcion: string, categoria: string, monto: number, metodo = 'Tarjeta', mas = {}) => ({ id: `m${n++}`, tipo: 'gasto', fecha, descripcion, categoria, monto: monto * 100, metodo, origen: P, creado: c, ...mas })
    const i = (fecha: string, monto: number, descripcion = 'Quincena') => ({ id: `m${n++}`, tipo: 'ingreso', fecha, descripcion, categoria: 'Salario', frecuencia: 'Quincenal', monto: monto * 100, destino: P, creado: c })
    const a = (fecha: string, meta: string, monto: number) => ({ id: `m${n++}`, tipo: 'transferencia', fecha, descripcion: 'Aporte', monto: monto * 100, origen: P, destino: meta, creado: c })
    const datos: Record<string, object[]> = {
      movimientos: [
        i('2026-10-01', 20000), i('2026-10-15', 20000), g('2026-10-01', 'Alquiler', 'Vivienda', 12000, 'Transferencia'), g('2026-10-10', 'Supermercado', 'Alimentación', 6800), g('2026-10-20', 'Luz', 'Servicios', 2200), a('2026-10-16', 'v', 12000),
        i('2026-11-01', 20000), i('2026-11-15', 20000), g('2026-11-01', 'Alquiler', 'Vivienda', 12000, 'Transferencia'), g('2026-11-09', 'Supermercado', 'Alimentación', 7900), g('2026-11-16', 'Gasolina', 'Transporte', 3100), g('2026-11-21', 'Concierto', 'Entretenimiento', 1900), g('2026-11-28', 'Luz', 'Servicios', 2050), a('2026-11-16', 't', 9500),
        i('2026-12-01', 20000), i('2026-12-15', 20000), i('2026-12-10', 5000, 'Trabajo web'), g('2026-12-01', 'Alquiler', 'Vivienda', 12000, 'Transferencia', { pagoId: 'p0:2026-12' }), g('2026-12-06', 'Supermercado', 'Alimentación', 1500), g('2026-12-16', 'Taxi', 'Transporte', 1000, 'Efectivo'), g('2026-12-17', 'Cena', 'Alimentación', 1500), g('2026-12-18', 'Farmacia', 'Salud', 1100, 'Efectivo'),
        g('2026-12-19', 'Electricidad', 'Servicios', 2150, 'Transferencia'), g('2026-12-20', 'Cine', 'Entretenimiento', 1200), g('2026-12-21', 'Gasolina', 'Transporte', 1800), g('2026-12-22', 'Supermercado', 'Alimentación', 3350), a('2026-12-16', 'v', 6000),
        { id: 'ab', tipo: 'deuda', fecha: '2026-12-20', descripcion: 'Abono de Carlos', monto: 50000, destino: P, deudaId: 'd1', creado: c },
      ],
      metas: [{ id: 't', nombre: 'Teléfono nuevo', objetivo: 1000000, creado: '1' }, { id: 'v', nombre: 'Vacaciones', objetivo: 3000000, creado: '2' }],
      presupuestos: [['Vivienda', 12500], ['Alimentación', 8000], ['Transporte', 4000], ['Servicios', 4500], ['Entretenimiento', 1000]].map(([categoria, l]) => ({ categoria, limite: Number(l) * 100 })),
      pagos: [['p0', 'Alquiler', 1, 12000, 'Vivienda'], ['p1', 'Netflix', 24, 450, 'Entretenimiento'], ['p2', 'Internet', 26, 1800, 'Servicios'], ['p3', 'Seguro del carro', 30, 1000, 'Transporte']].map(([id, nombre, dia, m, categoria]) => ({ id, nombre, dia, monto: Number(m) * 100, categoria, metodo: 'Tarjeta', desde: '2026-12', creado: c })),
      deudas: [{ id: 'd1', nombre: 'Carlos', nota: 'Almuerzo del grupo', lado: 'cobrar', total: 150000, creado: '2' }, { id: 'd2', nombre: 'Ana', nota: 'Entrada del cine', lado: 'cobrar', total: 80000, creado: '1' }, { id: 'd3', nombre: 'Luis', lado: 'pagar', total: 600000, creado: '1' }],
      ajustes: [{ clave: 'ultimaCopia', valor: '2026-12-20T00:00:00Z' }],
    }
    const bd = await new Promise<IDBDatabase>((ok, mal) => { const r = indexedDB.open('finanzas'); r.onsuccess = () => ok(r.result); r.onerror = mal })
    const tx = bd.transaction(Object.keys(datos), 'readwrite')
    for (const [tabla, filas] of Object.entries(datos)) for (const f of filas) tx.objectStore(tabla).put(f)
    await new Promise((ok) => { tx.oncomplete = ok })
    bd.close()
  })
  await p.goto('/')
}

for (const tema of ['claro', 'oscuro']) {
  test(`todas las pantallas con datos, tema ${tema}`, async ({ page: p }) => {
    const errores = vigilar(p)
    await p.addInitScript((t) => { localStorage.setItem('tema', t); localStorage.setItem('instalar-despues', 'si') }, tema)
    await conDatos(p)
    await expect(disponible(p)).not.toHaveText('RD$0')
    // El balance del mes cuadra: lo que había, más lo que entró, menos lo que salió, es lo que queda.
    await irA(p, 'Gastos')
    await boton(p, /^Balance del mes/).click()
    const n = (await p.getByRole('region', { name: 'Balance del mes' }).locator('.dato').allInnerTexts()).map((x) => Number((x.includes('−') ? '-' : '') + x.match(/RD\$([\d,.]+)/)![1]!.replaceAll(',', '')))
    expect(n).toHaveLength(8)
    expect(n.slice(0, 5).reduce((a, b) => a + b, 0)).toBe(n[5])
    expect(n[5]! + n[6]!).toBe(n[7])
    for (const ruta of RUTAS) {
      await p.goto(ruta)
      await p.locator('main').waitFor()
      await foto(p, `${tema}-${ruta.slice(1) || 'inicio'}`)
      if (FOTOS && ['/', '/gastos', '/comparar', '/pagos', '/limites'].includes(ruta)) { await p.mouse.wheel(0, 640); await foto(p, `${tema}-${ruta.slice(1) || 'inicio'}-2`) }
      await revisarAncho(p, ruta)
    }
    await p.goto('/'); await boton(p, 'Agregar').click(); await foto(p, `${tema}-agregar`)
    await boton(p, 'Más opciones').click(); await foto(p, `${tema}-detalles`)
    await p.goto('/pagos'); await boton(p, 'Editar Internet').click(); await foto(p, `${tema}-pago`)
    await p.goto('/deudas'); await boton(p, 'Le debo a alguien').click(); await foto(p, `${tema}-deuda`)
    await p.goto('/alcanza'); await teclear(p, '2500'); await foto(p, `${tema}-alcanza-si`)

    // Comparar: mismo día contra mes completo
    await p.goto('/comparar')
    await expect(disponible(p)).toHaveText('RD$700') // 25,600 contra 24,900 hasta el día 22
    await boton(p, 'Ver mes completo').click()
    await expect(disponible(p)).toHaveText('RD$1,350')
    await boton(p, 'Octubre').click()
    await expect(p.getByText('más que en octubre')).toBeVisible()

    // Otro mes, y la barra siempre vuelve al actual
    await irA(p, 'Gastos')
    await boton(p, 'Mes anterior').click()
    await expect(p.getByText('noviembre', { exact: true })).toBeVisible()
    await boton(p, /^Comida/).last().click()
    await expect(p.getByRole('region', { name: 'Comida' })).toContainText('SobraronRD$100')
    await p.getByRole('link', { name: 'Lista' }).click()
    await expect(p.getByText('Concierto')).toBeVisible()
    await irA(p, 'Gastos')
    await expect(p.getByText('diciembre', { exact: true })).toBeVisible()
    await p.getByRole('link', { name: 'Lista' }).click()
    await boton(p, 'Transporte').click()
    await expect(disponible(p)).toHaveText('RD$2,800')
    expect(errores).toEqual([])
  })
}

test('la caja anota, el buscador responde y el tema cambia', async ({ page: p }) => {
  const errores = vigilar(p)
  await conDatos(p)
  await boton(p, 'Agregar').click()
  await elegir(p, 'Comida')
  await expect(p.getByRole('alert')).toHaveText('Primero escribe el monto') // sin monto no se guarda nada
  await teclear(p, '125.5')
  await expect(boton(p, 'Pagaste con Efectivo. Toca para cambiar')).toBeVisible()
  await elegir(p, 'Tecnología')
  await anotar(p)
  await expect(p.locator('.mensaje')).toContainText('RD$125.50 en Tecnología')

  // Corregir la categoría desde el detalle
  await boton(p, /^Tecnología/).click()
  await expect(p.getByRole('dialog')).toContainText('Hoy, efectivo')
  await elegir(p, 'Casa')
  await expect(p.locator('.mensaje')).toContainText('Ahora está en Casa')
  await expect(boton(p, /^Casa/)).toContainText('RD$125.50')

  await boton(p, 'Busca o pregunta algo').click()
  await expect(p.getByRole('searchbox')).toBeFocused()
  await boton(p, '¿Cuánto gasté en comida?').click()
  await expect(p.locator('.respuesta')).toHaveText('En Comida gastaste este mesRD$6,350Te quedan RD$1,650 de tu límite.')
  await foto(p, 'buscar-respuesta')
  await p.getByRole('searchbox').fill('unicornio')
  await expect(p.getByText('No encontré nada con eso')).toBeVisible()
  await boton(p, 'Volver').click()

  await boton(p, 'Cambiar a modo oscuro').click()
  await expect(p.locator('html')).toHaveAttribute('data-tema', 'oscuro')
  await p.reload()
  await boton(p, 'Cambiar a modo claro').click()
  await expect(p.locator('html')).toHaveAttribute('data-tema', 'claro')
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
  await expect(p.getByRole('heading', { name: 'Mis ahorros' })).toBeVisible()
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
  await abrirEscaner(p)
  const entrada = p.getByLabel('O importa el archivo de la factura')
  await entrada.setInputFiles(archivo({ ...factura, totalCentavos: 1 }))
  await expect(p.getByRole('alert')).toContainText('no suman el total')
  await entrada.setInputFiles(archivo(factura))
  await registrar(p)
  await expect(disponible(p)).toHaveText('RD$' + (5000 - factura.totalCentavos / 100).toLocaleString('en-US'))
  await abrirEscaner(p)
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
  await abrirEscaner(p)
  await foto(p, 'escanear')
  await registrar(p)
  expect(errores).toEqual([])
  await navegador.close()
})
