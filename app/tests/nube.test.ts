import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'
import { guardarAjuste } from '../src/datos/ajustes'
import { bd } from '../src/datos/bd'
import { guardarMeta, moverAhorro } from '../src/datos/metas'
import { crearMovimiento, editarMovimiento, eliminarMovimiento, guardarApertura } from '../src/datos/movimientos'
import { guardarPresupuesto, quitarPresupuesto } from '../src/datos/presupuestos'
import { confirmarEsperado, crearRegla, detenerRegla } from '../src/datos/recurrentes'
import { saldo } from '../src/dominio/contabilidad'
import { hoy, sumarDias } from '../src/dominio/fechas'
import { PRINCIPAL } from '../src/dominio/tipos'
import { abrirCofre, abrirSobre, cerrarSobre, nuevaLlave, secretosDe } from '../src/nube/cofre'
import { acuerdos, canonico, sincronizar, vaciarTelefono, type Fila, type Nube } from '../src/nube/sincronizar'

/** Imita la tabla de Supabase: una hora por subida y campos en otro orden. */
function servidor() {
  const filas = new Map<string, Fila>()
  let reloj = Date.parse('2026-12-23T10:00:00Z')
  const nube: Nube & { filas: typeof filas; subidas: number; falla: boolean } = {
    filas, subidas: 0, falla: false,
    async leer(desde, salto) {
      return [...filas.values()].filter((f) => f.cambiado >= desde).sort((a, b) => b.cambiado.localeCompare(a.cambiado) || (a.tabla + a.id).localeCompare(b.tabla + b.id)).slice(salto, salto + 500).map((f) => structuredClone(f))
    },
    async subir(nuevas) {
      if (nube.falla) throw new Error('Failed to fetch')
      reloj += 5000
      nube.subidas += nuevas.length
      for (const f of nuevas) filas.set(f.tabla + f.id, { ...f, datos: Object.fromEntries(Object.entries(f.datos).reverse()), cambiado: new Date(reloj).toISOString() })
    },
  }
  return nube
}

/** Un "teléfono" es lo guardado en las dos bases. Cambiar de teléfono es guardar uno y poner el otro. */
type Foto = Record<string, unknown[]>
const todas = () => [...bd.tables, ...acuerdos.tables]
const sacar = async () => Object.fromEntries(await Promise.all(todas().map(async (t) => [t.name === 'datos' || t.name === 'acordado' ? `n-${t.name}` : t.name, await t.toArray()] as const))) as Foto
const poner = async (f: Foto = {}) => { for (const t of todas()) { await t.clear(); await t.bulkPut((f[t.name === 'datos' || t.name === 'acordado' ? `n-${t.name}` : t.name] ?? []) as never[]) } }

const H = hoy()
const disponible = async () => saldo(await bd.movimientos.toArray(), PRINCIPAL)
const gasto = (monto: number, descripcion = 'Gasto') => crearMovimiento({ tipo: 'gasto', monto, fecha: H, descripcion, categoria: 'Alimentación' })
beforeEach(async () => { await bd.open(); await acuerdos.open(); await poner() })

describe('sincronización', () => {
  it('sube todo y lo recupera en un teléfono recién instalado', async () => {
    const s = servidor()
    await guardarApertura(1_000_000)
    await gasto(25_000)
    const meta = await guardarMeta({ nombre: 'Viaje', objetivo: 500_000 })
    await moverAhorro(meta, 10_000, 'aportar')
    await guardarPresupuesto('Alimentación', 300_000)
    await guardarAjuste('simbolo', 'US$')
    await guardarAjuste('bloqueo', { sal: 's', resumen: 'secreto' })
    await sincronizar(s)
    expect([...s.filas.values()].some((f) => JSON.stringify(f).includes('secreto'))).toBe(false) // el PIN no sale del teléfono
    const antes = canonico(await bd.movimientos.toArray())

    await poner() // teléfono nuevo
    await sincronizar(s)
    expect(canonico(await bd.movimientos.toArray())).toBe(antes)
    expect(await disponible()).toBe(965_000)
    expect((await bd.presupuestos.toArray())[0]?.limite).toBe(300_000)
    expect((await bd.ajustes.get('simbolo'))?.valor).toBe('US$')
  })

  it('sin cambios no sube nada, y un fallo no duplica', async () => {
    const s = servidor()
    await gasto(100)
    s.falla = true
    await expect(sincronizar(s)).rejects.toThrow()
    s.falla = false
    await sincronizar(s)
    expect(s.subidas).toBe(1)
    expect(await sincronizar(s)).toEqual({ bajadas: 0, subidas: 0 })
    expect(await bd.movimientos.count()).toBe(1)
  })

  it('dos teléfonos se intercambian altas, ediciones y borrados', async () => {
    const s = servidor()
    const id = await gasto(100, 'Pan')
    await guardarPresupuesto('Transporte', 5000)
    await sincronizar(s)
    const a = await sacar()

    await poner(); await sincronizar(s)
    await editarMovimiento(id, { monto: 200 })
    await gasto(50, 'Café')
    await quitarPresupuesto('Transporte')
    await sincronizar(s)
    const b = await sacar()

    await poner(a); await sincronizar(s)
    expect((await bd.movimientos.toArray()).map((m) => m.monto).sort()).toEqual([200, 50])
    expect(await bd.presupuestos.count()).toBe(0) // un límite quitado no resucita
    await eliminarMovimiento(id)
    await sincronizar(s)

    await poner(b); await sincronizar(s)
    expect((await bd.movimientos.get(id))?.eliminado).toBeTruthy()
  })

  it('si cambian los dos, gana el último en llegar y ambos quedan iguales', async () => {
    const s = servidor()
    const id = await gasto(100)
    await sincronizar(s)
    const a = await sacar()
    await editarMovimiento(id, { monto: 200 })
    await sincronizar(s)
    const b = await sacar()
    await poner(a)
    await editarMovimiento(id, { monto: 300 })
    await sincronizar(s)
    expect((await bd.movimientos.get(id))?.monto).toBe(300)
    await poner(b); await sincronizar(s)
    expect((await bd.movimientos.get(id))?.monto).toBe(300)
  })

  it('no cuenta dos veces el saldo inicial ni un ingreso confirmado en los dos', async () => {
    const s = servidor()
    await guardarApertura(1_000_000)
    const regla = await crearRegla({ descripcion: 'Sueldo', monto: 50_000, categoria: 'Salario', frecuencia: 'Mensual', inicio: sumarDias(H, 1) })
    await sincronizar(s)
    const a = await sacar()
    await confirmarEsperado(`${regla}:${sumarDias(H, 1)}`)
    await sincronizar(s)
    await poner(a)
    await confirmarEsperado(`${regla}:${sumarDias(H, 1)}`)
    await sincronizar(s)
    expect(await disponible()).toBe(1_050_000)

    await poner() // reinstala, escribe el saldo otra vez y luego entra
    await new Promise((r) => setTimeout(r, 5))
    await guardarApertura(1_000_000)
    await sincronizar(s)
    expect(await disponible()).toBe(1_050_000)
    await detenerRegla(regla)
    await sincronizar(s)
    expect([...s.filas.values()].some((f) => (f.datos as { _borrado?: boolean })._borrado)).toBe(true)
  })

  it('un teléfono que perdió los datos los recupera en vez de borrar la cuenta', async () => {
    const s = servidor()
    await gasto(100)
    await sincronizar(s)
    await bd.movimientos.clear()
    await sincronizar(s)
    expect(await bd.movimientos.count()).toBe(1)
  })

  it('vaciar el teléfono no borra la cuenta, y conserva el PIN', async () => {
    const s = servidor()
    await gasto(100)
    await guardarAjuste('bloqueo', { sal: 's', resumen: 'r' })
    await sincronizar(s)
    await vaciarTelefono()
    expect(await bd.movimientos.count()).toBe(0)
    expect(await bd.ajustes.get('bloqueo')).toBeTruthy()
    await sincronizar(s)
    expect(await bd.movimientos.count()).toBe(1)
  })

  it('rechaza datos dañados y tablas desconocidas, y baja más de una página', async () => {
    const s = servidor()
    const buena = (i: number) => ({ tabla: 'movimientos', id: `x${i}`, datos: { id: `x${i}`, tipo: 'gasto', monto: 1, fecha: H, descripcion: 'x', creado: '1' } })
    await s.subir(Array.from({ length: 1203 }, (_, i) => buena(i)))
    await s.subir([
      { tabla: 'movimientos', id: 'mal', datos: { id: 'mal', tipo: 'gasto', monto: 'mil', fecha: H, descripcion: '' } },
      { tabla: 'movimientos', id: 'otro', datos: buena(1).datos },
      { tabla: 'futura', id: '1', datos: {} },
      { tabla: 'ajustes', id: 'bloqueo', datos: { clave: 'bloqueo', valor: null } },
    ])
    await sincronizar(s)
    expect(await bd.movimientos.count()).toBe(1203)
    expect(await bd.ajustes.count()).toBe(0)
  })
})

describe('cifrado de la cuenta', () => {
  it('la contraseña abre el sobre, y lo que ve Supabase no', async () => {
    const s = await secretosDe(' Ana@Prueba.test', 'una clave larga')
    const llave = nuevaLlave()
    const sobre = await cerrarSobre(llave, s)
    expect(await abrirSobre(llave.id, sobre, await secretosDe('ana@prueba.test', 'una clave larga'))).toEqual(llave)
    expect(await abrirSobre(llave.id, sobre, await secretosDe('ana@prueba.test', 'otra clave larga'))).toBeNull()
    expect(await abrirSobre(llave.id, sobre, await secretosDe('luis@prueba.test', 'una clave larga'))).toBeNull()
    expect(await abrirSobre(llave.id, sobre, await secretosDe('ana@prueba.test', s.entrar))).toBeNull()
    expect(s.entrar).not.toContain('clave')
    expect(s.entrar.length).toBeLessThanOrEqual(72) // Supabase no acepta más
  })

  it('cierra cada dato, y rechaza lo alterado o cambiado de sitio', async () => {
    const llave = nuevaLlave()
    const cofre = await abrirCofre(llave)
    const dato = { tabla: 'presupuestos', id: 'Alimentación', datos: { categoria: 'Alimentación', limite: 500 } }
    const a = await cofre.guardar(dato), b = await cofre.guardar(dato)
    expect(a.id).toBe(b.id) // mismo dato, misma fila
    expect(a.datos).not.toBe(b.datos)
    expect(JSON.stringify(a)).not.toMatch(/Aliment|presupuestos|500,/)
    const cambiado = '2026-12-23T10:00:00Z'
    expect(await cofre.sacar({ ...a, cambiado })).toEqual({ ...dato, cambiado })
    expect((await cofre.sacar({ id: 'otra', datos: a.datos, cambiado })).tabla).toBe('')
    expect((await cofre.sacar({ id: a.id, datos: `${a.datos.slice(0, -6)}AAAAA=`, cambiado })).tabla).toBe('')
    expect((await (await abrirCofre(nuevaLlave())).sacar({ ...a, cambiado })).tabla).toBe('')
  })
})
