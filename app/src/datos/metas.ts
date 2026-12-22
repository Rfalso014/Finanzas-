import { ErrorContable, saldo } from '../dominio/contabilidad'
import { hoy } from '../dominio/fechas'
import { PRINCIPAL, type Meta } from '../dominio/tipos'
import { anotar, bd, enTransaccion } from './bd'
import { exigirSaldo, insertar } from './movimientos'

export type DatosMeta = Pick<Meta, 'nombre' | 'objetivo' | 'fechaLimite' | 'descripcion' | 'imagen'>

export function guardarMeta(datos: DatosMeta, id?: string): Promise<string> {
  return enTransaccion(async () => {
    if (!datos.nombre.trim()) throw new ErrorContable('Escribe el nombre de la meta.')
    if (!Number.isSafeInteger(datos.objetivo) || datos.objetivo <= 0) throw new ErrorContable('Escribe la cantidad que quieres reunir.')
    const antes = id ? await bd.metas.get(id) : undefined
    const meta: Meta = { ...datos, nombre: datos.nombre.trim(), id: antes?.id ?? crypto.randomUUID(), creado: antes?.creado ?? new Date().toISOString() }
    await bd.metas.put(meta)
    // La imagen no se copia al historial: ocuparía mucho espacio.
    const sinImagen = (m?: Meta) => m && { ...m, imagen: m.imagen ? '(imagen)' : undefined }
    await anotar(meta.id, `Meta ${antes ? 'editada' : 'creada'}: ${meta.nombre}`, sinImagen(antes), sinImagen(meta))
    return meta.id
  })
}

/** Aportar y retirar son transferencias entre tus cuentas: nunca cuentan como gasto ni como ingreso. */
export function moverAhorro(metaId: string, monto: number, sentido: 'aportar' | 'retirar'): Promise<string> {
  return enTransaccion(async () => {
    const meta = await bd.metas.get(metaId)
    if (!meta || meta.eliminado) throw new ErrorContable('Esa meta ya no existe.')
    const [origen, destino] = sentido === 'aportar' ? [PRINCIPAL, metaId] : [metaId, PRINCIPAL]
    await exigirSaldo(origen, monto)
    return insertar({ tipo: 'transferencia', monto, fecha: hoy(), origen, destino, descripcion: `${sentido === 'aportar' ? 'Aporte a' : 'Retiro de'} ${meta.nombre}` })
  })
}

/** Al eliminar una meta, su dinero vuelve primero a tu disponible. */
export function eliminarMeta(metaId: string): Promise<void> {
  return enTransaccion(async () => {
    const meta = await bd.metas.get(metaId)
    if (!meta || meta.eliminado) return
    const guardado = saldo(await bd.movimientos.toArray(), metaId)
    if (guardado > 0) await moverAhorro(metaId, guardado, 'retirar')
    await bd.metas.put({ ...meta, eliminado: new Date().toISOString() })
    await anotar(metaId, `Meta eliminada: ${meta.nombre}`)
  })
}
