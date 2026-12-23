import { secretosDe } from '../src/nube/cofre'
import { expect, test, type BrowserContext, type Page } from '@playwright/test'

/**
 * Un Supabase de mentira, con dos personas y la misma regla que el de verdad: cada quien solo toca lo suyo.
 * Las pruebas nunca contactan con el proyecto real.
 */
interface Fila { usuario: string; id: string; llave: string; datos: string; cambiado: string }
class Supabase {
  usuarios = new Map<string, { id: string; clave: string }>()
  llaves = new Map<string, { usuario: string; id: string; sobre: string }>()
  /** Todo lo que llegó desde los teléfonos, tal cual. */
  recibido = ''
  filas = new Map<string, Fila>()
  peticiones: string[] = []
  caido = false
  async alta(correo: string, id: string, clave: string) { this.usuarios.set(correo, { id, clave: (await secretosDe(correo, clave)).entrar }) }
  sesion(correo: string) {
    const id = this.usuarios.get(correo)!.id, ahora = Math.floor(Date.now() / 1000)
    const b = (o: object) => Buffer.from(JSON.stringify(o)).toString('base64url')
    return { access_token: `${b({ alg: 'HS256', typ: 'JWT' })}.${b({ sub: id, exp: ahora + 36000 })}.firma`, token_type: 'bearer', expires_in: 36000, expires_at: ahora + 36000, refresh_token: `r-${id}`, user: { id, email: correo, aud: 'authenticated', app_metadata: {}, user_metadata: {}, created_at: '' } }
  }
  async conectar(c: BrowserContext) {
    await c.route('https://hontqzvckexqgngvaflm.supabase.co/**', async (r) => {
      const q = r.request(), u = new URL(q.url())
      const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*', 'access-control-expose-headers': '*', 'x-supabase-api-version': '2024-01-01' }
      if (q.method() === 'OPTIONS') return r.fulfill({ status: 200, headers: cors })
      if (this.caido) return r.abort('internetdisconnected')
      this.peticiones.push(`${q.method()} ${u.pathname}`)
      const dar = (status: number, json?: unknown) => r.fulfill({ status, headers: cors, json: json ?? {} })
      this.recibido += u.search + (q.postData() ?? '')
      const cuerpo = q.postData() ? q.postDataJSON() : {}
      const yo = JSON.parse(Buffer.from((q.headers().authorization ?? '').split('.')[1] ?? 'e30', 'base64url').toString()).sub as string | undefined
      if (u.pathname === '/auth/v1/token') {
        const p = this.usuarios.get(cuerpo.email)
        return p?.clave === cuerpo.password ? dar(200, this.sesion(cuerpo.email)) : dar(400, { code: 'invalid_credentials', message: 'Invalid login credentials' })
      }
      if (u.pathname === '/auth/v1/signup') { this.usuarios.set(cuerpo.email, { id: `u-${cuerpo.email}`, clave: cuerpo.password }); return dar(200, { id: `u-${cuerpo.email}`, email: cuerpo.email }) }
      if (u.pathname === '/auth/v1/recover') return dar(200)
      if (u.pathname === '/auth/v1/verify') return cuerpo.token === '123456' ? dar(200, this.sesion(cuerpo.email)) : dar(403, { code: 'otp_expired', message: 'Token has expired or is invalid' })
      if (u.pathname === '/auth/v1/user' && q.method() === 'PUT') { const [correo, p] = [...this.usuarios].find(([, x]) => x.id === yo)!; p.clave = cuerpo.password; return dar(200, this.sesion(correo).user) }
      if (u.pathname === '/auth/v1/logout') return r.fulfill({ status: 204, headers: cors })
      if (!yo) return dar(401)
      if (u.pathname === '/rest/v1/rpc/borrar_mi_cuenta') { for (const [k, f] of this.filas) if (f.usuario === yo) this.filas.delete(k); this.llaves.delete(yo); return r.fulfill({ status: 204, headers: cors }) }
      if (u.pathname === '/rest/v1/llaves') {
        const mia = this.llaves.get(yo)
        if (q.method() === 'GET') return dar(200, mia ? [mia] : [])
        if (q.method() === 'POST') { if (cuerpo.usuario !== yo) return dar(403, { code: '42501' }); this.llaves.set(yo, cuerpo) }
        if (q.method() === 'PATCH') Object.assign(mia!, cuerpo)
        if (q.method() === 'DELETE') { this.llaves.delete(yo); for (const [k, f] of this.filas) if (f.usuario === yo) this.filas.delete(k) }
        return r.fulfill({ status: 204, headers: cors })
      }
      if (q.method() === 'POST') {
        const lote = cuerpo as Fila[]
        if (lote.some((f) => f.usuario !== yo)) return dar(403, { code: '42501' })
        if (lote.some((f) => f.llave !== this.llaves.get(yo)?.id)) return dar(409, { code: '23503' })
        const cambiado = new Date().toISOString()
        for (const f of lote) this.filas.set(`${yo}|${f.id}`, { ...f, cambiado })
        return r.fulfill({ status: 201, headers: cors })
      }
      const desde = Date.parse(u.searchParams.get('cambiado')!.slice(4)), salto = Number(u.searchParams.get('offset') ?? 0)
      return dar(200, [...this.filas.values()].filter((f) => f.usuario === yo && Date.parse(f.cambiado) >= desde).sort((a, b) => b.cambiado.localeCompare(a.cambiado)).slice(salto, salto + 500))
    })
  }
  de(id: string) { return [...this.filas.values()].filter((f) => f.usuario === id) }
}

const boton = (p: Page, nombre: string) => p.getByRole('button', { name: nombre, exact: true })
const cifra = (p: Page) => p.locator('[data-cifra]')
const foto = async (p: Page, n: string) => { if (process.env.FOTOS) { await p.waitForTimeout(400); await p.screenshot({ path: `${process.env.FOTOS}/cuenta-${n}.png` }) } }
async function saldo(p: Page, monto: string) {
  await p.goto('/')
  await boton(p, 'Escribir mi saldo').click()
  await p.getByRole('dialog').getByPlaceholder('0').fill(monto)
  await boton(p, 'Guardar saldo').click()
  await expect(cifra(p)).toHaveText(`RD$${monto}`)
}
async function gasto(p: Page, monto: string) {
  await boton(p, 'Agregar').click()
  await p.keyboard.type(monto)
  await p.getByRole('dialog').getByRole('button', { name: 'Comida', exact: true }).click()
  await p.getByRole('dialog').getByRole('button', { name: /^Anotar/ }).click()
  await expect(p.getByRole('dialog')).toBeHidden()
}
async function entrar(p: Page, correo: string, clave: string) {
  await p.goto('/cuenta')
  await p.getByLabel('Correo').fill(correo)
  await p.getByLabel('Contraseña').fill(clave)
  await boton(p, 'Entrar en mi cuenta').click()
}
async function telefono(nuevo: () => Promise<BrowserContext>, s: Supabase) {
  const c = await nuevo()
  await c.addInitScript(() => { localStorage.setItem('inicio-ver', 'mes'); localStorage.setItem('instalar-despues', 'si') })
  await s.conectar(c)
  const p = await c.newPage()
  const errores: string[] = []
  p.on('pageerror', (e) => errores.push(e.message))
  p.on('console', (m) => { if (m.type() === 'error' && !/status of 4|INTERNET_DISCONNECTED/.test(m.text())) errores.push(m.text()) })
  return { p, c, errores }
}

test('los datos llegan a otro teléfono y nadie ve los de otra persona', async ({ browser, contextOptions, baseURL }) => {
  const s = new Supabase()
  await s.alta('ana@prueba.test', 'u-ana', 'clave-de-ana'); await s.alta('luis@prueba.test', 'u-luis', 'clave-de-luis')
  const nuevo = () => browser.newContext({ ...contextOptions, baseURL, viewport: { width: 375, height: 812 }, hasTouch: true, locale: 'es-DO' })
  const a = await telefono(nuevo, s)
  await saldo(a.p, '5,000')
  await a.p.waitForTimeout(500)
  expect(s.peticiones).toEqual([]) // sin cuenta, la app no contacta con nadie

  await entrar(a.p, 'ana@prueba.test', 'equivocada')
  await expect(a.p.getByRole('alert')).toHaveText('El correo o la contraseña no son correctos.')
  await foto(a.p, 'entrar')
  await a.p.getByLabel('Contraseña').fill('clave-de-ana')
  await boton(a.p, 'Entrar en mi cuenta').click()
  await expect(a.p.getByText('Todo guardado')).toBeVisible()
  await foto(a.p, 'dentro')
  // Lo que recibe Supabase no dice nada: ni la contraseña, ni qué se guarda, ni cuánto
  expect(s.de('u-ana').length).toBeGreaterThan(0)
  expect(s.recibido).not.toMatch(/clave-de-ana|movimientos|apertura|500000|Saldo/i)

  // Un teléfono nuevo recupera todo
  const b = await telefono(nuevo, s)
  await entrar(b.p, 'ana@prueba.test', 'clave-de-ana')
  await expect(b.p.getByText('Todo guardado')).toBeVisible()
  await b.p.goto('/')
  await expect(cifra(b.p)).toHaveText('RD$5,000')

  // Un gasto sin Internet sube cuando vuelve la conexión, y llega al primero
  s.caido = true
  await gasto(b.p, '1000')
  await expect(cifra(b.p)).toHaveText('RD$4,000')
  await b.p.goto('/cuenta')
  await expect(b.p.getByText('Sin Internet')).toBeVisible({ timeout: 20_000 }) // la librería reintenta antes de rendirse
  await foto(b.p, 'sin-internet')
  s.caido = false
  await b.p.evaluate(() => window.dispatchEvent(new Event('online')))
  await expect(b.p.getByText('Todo guardado')).toBeVisible()
  await a.p.goto('/')
  await expect(cifra(a.p)).toHaveText('RD$4,000')

  // Otra persona entra en un teléfono limpio y no ve nada de Ana
  const l = await telefono(nuevo, s)
  await entrar(l.p, 'luis@prueba.test', 'clave-de-luis')
  await expect(l.p.getByText('Todo guardado')).toBeVisible()
  await l.p.goto('/')
  await expect(boton(l.p, 'Escribir mi saldo')).toBeVisible()

  // En el teléfono de Ana no se puede entrar con otra cuenta sin borrar antes lo suyo
  await a.p.goto('/cuenta')
  await boton(a.p, 'Salir').click()
  await entrar(a.p, 'luis@prueba.test', 'clave-de-luis')
  await expect(a.p.getByRole('alert')).toContainText('datos de otra cuenta')
  expect(s.de('u-luis')).toEqual([])
  await entrar(a.p, 'ana@prueba.test', 'clave-de-ana')
  await expect(a.p.getByText('Todo guardado')).toBeVisible()
  const deAna = s.de('u-ana').length
  await boton(a.p, 'Salir y borrar de este teléfono').click()
  await expect(a.p.getByText('No pierdas tus datos')).toBeVisible()
  await a.p.goto('/')
  await expect(boton(a.p, 'Escribir mi saldo')).toBeVisible()
  expect(s.de('u-ana')).toHaveLength(deAna) // la cuenta sigue intacta
  for (const t of [a, b, l]) { expect(t.errores).toEqual([]); await t.c.close() }
})

test('crear cuenta, recuperar la contraseña y eliminarla', async ({ page: p, context, browser, contextOptions, baseURL }) => {
  const nuevo = () => browser.newContext({ ...contextOptions, baseURL, viewport: { width: 375, height: 812 }, hasTouch: true, locale: 'es-DO' })
  const s = new Supabase()
  await context.addInitScript(() => localStorage.setItem('inicio-ver', 'mes'))
  await s.conectar(context)
  await saldo(p, '700')
  await p.goto('/cuenta')
  await boton(p, 'Crear cuenta').click()
  await p.getByLabel('Correo').fill('nueva@prueba.test')
  await p.getByLabel(/^Contraseña/).fill('corta')
  await expect(boton(p, 'Crear mi cuenta')).toBeDisabled()
  await p.getByLabel(/^Contraseña/).fill('una clave larga')
  await foto(p, 'crear')
  await boton(p, 'Crear mi cuenta').click()
  await expect(p.getByText('Revisa tu correo')).toBeVisible()
  await p.getByLabel('Código del correo').fill('000000')
  await boton(p, 'Confirmar').click()
  await expect(p.getByRole('alert')).toContainText('no es correcto')
  await foto(p, 'codigo')
  await p.getByLabel('Código del correo').fill('123456')
  await boton(p, 'Confirmar').click()
  await expect(p.getByText('Todo guardado')).toBeVisible()
  await boton(p, 'Salir').click()

  await boton(p, 'Olvidé mi contraseña').click()
  await p.getByLabel('Correo').fill('nueva@prueba.test')
  await boton(p, 'Enviar código').click()
  await p.getByLabel('Código del correo').fill('123456')
  await p.getByLabel(/^Contraseña nueva/).fill('otra clave larga')
  await boton(p, 'Cambiar y entrar').click()
  await expect(p.getByText('Todo guardado')).toBeVisible()
  expect(s.usuarios.get('nueva@prueba.test')?.clave).toBe((await secretosDe('nueva@prueba.test', 'otra clave larga')).entrar)
  const deAntes = s.llaves.get('u-nueva@prueba.test')!.id

  // En un teléfono vacío, la contraseña nueva también abre la copia: el sobre se cambió
  const q = await telefono(nuevo, s)
  await entrar(q.p, 'nueva@prueba.test', 'otra clave larga')
  await expect(q.p.getByText('Todo guardado')).toBeVisible()
  await boton(q.p, 'Salir y borrar de este teléfono').click()
  await expect(q.p.getByText('No pierdas tus datos')).toBeVisible()

  // Pero si la cambias desde un teléfono vacío, hace falta la anterior
  await boton(q.p, 'Olvidé mi contraseña').click()
  await q.p.getByLabel('Correo').fill('nueva@prueba.test')
  await boton(q.p, 'Enviar código').click()
  await q.p.getByLabel('Código del correo').fill('123456')
  await q.p.getByLabel(/^Contraseña nueva/).fill('la tercera clave')
  await boton(q.p, 'Cambiar y entrar').click()
  await expect(q.p.getByText('Falta abrir tu copia')).toBeVisible()
  await foto(q.p, 'sin-llave')
  await q.p.getByLabel('Contraseña anterior').fill('no era esta')
  await boton(q.p, 'Abrir mi copia').click()
  await expect(q.p.getByRole('alert')).toContainText('tampoco se abre')
  await q.p.getByLabel('Contraseña anterior').fill('otra clave larga')
  await boton(q.p, 'Abrir mi copia').click()
  await expect(q.p.getByText('Todo guardado')).toBeVisible()
  await q.p.goto('/')
  await expect(cifra(q.p)).toHaveText('RD$700')

  // Sin la anterior se empieza otra copia. El primer teléfono se entera y pide entrar, sin perder lo suyo
  await q.p.goto('/cuenta')
  await boton(q.p, 'Salir y borrar de este teléfono').click()
  await boton(q.p, 'Olvidé mi contraseña').click()
  await q.p.getByLabel('Correo').fill('nueva@prueba.test')
  await boton(q.p, 'Enviar código').click()
  await q.p.getByLabel('Código del correo').fill('123456')
  await q.p.getByLabel(/^Contraseña nueva/).fill('la cuarta clave')
  await boton(q.p, 'Cambiar y entrar').click()
  await boton(q.p, 'No la recuerdo').click()
  await boton(q.p, 'Borrarla y empezar').click()
  await expect(q.p.getByText('Todo guardado')).toBeVisible()
  expect(s.llaves.get('u-nueva@prueba.test')!.id).not.toBe(deAntes)
  expect(q.errores).toEqual([]); await q.c.close()
  await p.reload()
  await expect(p.getByText('Vuelve a entrar')).toBeVisible()
  await p.getByLabel('Contraseña').fill('la cuarta clave')
  await boton(p, 'Entrar en mi cuenta').click()
  await expect(p.getByText('Todo guardado')).toBeVisible()
  expect(s.filas.size).toBeGreaterThan(0)

  await boton(p, 'Eliminar mi cuenta').click()
  await boton(p, 'Sí, eliminar').click()
  await expect(p.getByText('Cuenta eliminada.')).toBeVisible()
  expect(s.filas.size).toBe(0)
  await p.goto('/')
  await expect(cifra(p)).toHaveText('RD$700') // lo del teléfono se queda
})
