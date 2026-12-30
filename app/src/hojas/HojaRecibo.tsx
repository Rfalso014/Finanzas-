import { useEffect, useRef, useState } from 'react'
import { Campo, CampoMonto, Chips, Formulario, Insignia, Segmentos } from '../componentes/Controles'
import { colorCategoria } from '../componentes/colores'
import { Hoja } from '../componentes/Hoja'
import { iconoCategoria } from '../componentes/Icono'
import { SelectorCategoria } from '../componentes/SelectorCategoria'
import { registrarRecibo } from '../datos/facturas'
import { eliminarMovimiento } from '../datos/movimientos'
import { aTexto, leerMonto } from '../dominio/dinero'
import { fechaCorta } from '../dominio/fechas'
import { repartir, type Recibo } from '../dominio/recibo'
import { METODOS, metodoActual, nombreCategoria } from '../dominio/tipos'
import { useApp } from '../estado/contexto'

/** Más fotos tardarían demasiado en leerse. */
const MAXIMO = 4

interface Fila { clave: number; nombre: string; monto: string; categoria: string }

/** Lo leído de la foto, para comprobarlo. Nada se registra hasta tocar el botón. */
export function HojaRecibo({ recibo: r, fotos }: { recibo: Recibo; fotos: Blob[] }) {
  const { hoy, movimientos, ajustes, $, $real, abrir, cerrar, ejecutar } = useApp()
  const [monto, setMonto] = useState(r.total ? aTexto(r.total) : '')
  const [tocado, setTocado] = useState(false)
  const [comercio, setComercio] = useState(r.comercio ?? '')
  const [fecha, setFecha] = useState(r.fecha ?? hoy)
  const [categoria, setCategoria] = useState(r.categoria)
  const [metodo, setMetodo] = useState<string>(r.metodo ?? metodoActual(localStorage.getItem('ultimo-metodo')))
  const [filas, setFilas] = useState<Fila[]>(() => r.productos.map((p, i) => ({ clave: i, nombre: p.nombre, monto: aTexto(p.monto), categoria: p.categoria })))
  const [abierta, setAbierta] = useState<number | null>(null)
  const [modo, setModo] = useState<'producto' | 'igual'>(
    // Si los productos leídos no cuadran, se empieza por lo más simple para no trabar el registro.
    r.productos.length > 1 && (!r.total || repartir(r.productos, r.total, r.descuento)) ? 'producto' : 'igual')
  const [copiado, setCopiado] = useState(false)
  const siguiente = useRef(r.productos.length)
  const [grande, setGrande] = useState(false)
  const [urls, setUrls] = useState<string[]>([])
  useEffect(() => {
    const us = fotos.map((f) => URL.createObjectURL(f))
    setUrls(us)
    return () => us.forEach((u) => URL.revokeObjectURL(u))
  }, [fotos])

  const n = leerMonto(monto) ?? 0
  const poner = (m: string) => { setMonto(m); setTocado(true) }
  const cambiar = (clave: number, c: Partial<Fila>) => setFilas((fs) => fs.map((f) => (f.clave === clave ? { ...f, ...c } : f)))

  const productos = filas.map((f) => ({ nombre: f.nombre.trim() || nombreCategoria(f.categoria), monto: leerMonto(f.monto) ?? 0, categoria: f.categoria }))
  const resta = n - productos.reduce((s, p) => s + p.monto, 0)
  const completos = productos.length > 0 && productos.every((p) => p.monto > 0)
  const reparto = completos ? repartir(productos, n, r.descuento) : null
  const porProducto = modo === 'producto'
  // "Todo igual" conserva la lista de productos si cuadra: solo cambia que van juntos en una categoría.
  const gastos = porProducto ? reparto : [{ categoria, monto: n, productos: (completos && repartir(productos.map((p) => ({ ...p, categoria })), n, r.descuento)?.[0]?.productos) || undefined }]

  /** Dice en qué se convierte la diferencia entre los productos y el total. */
  const cuenta = !n ? 'Escribe el total para comprobar que cuadra.'
    : !productos.length ? 'No pude separar los productos. Agrégalos o elige «Todo igual».'
    : !completos ? 'Falta el monto de un producto.'
    : !reparto ? `Los productos suman ${$real(-resta)} más que el total. Corrige un monto o quita uno.`
    : resta === 0 ? 'Los productos suman justo el total.'
    : resta < 0 ? `Tiene ${$real(-resta)} de descuento, repartido entre los productos.`
    : Math.abs(resta - r.impuestos) <= 100 ? `Tiene ${$real(resta)} de impuestos o propina, repartidos entre los productos.`
    : `Faltan ${$real(resta)}. Si son impuestos, se reparten solos. Si es un producto, agrégalo.`

  const agregar = () => {
    const clave = siguiente.current++
    setFilas((fs) => [...fs, { clave, nombre: '', monto: resta > 0 ? aTexto(resta) : '', categoria: r.categoria }])
    setAbierta(clave)
  }

  // La misma factura: igual NCF, o el mismo comercio, día y monto (en uno o en varios gastos).
  const suyos = movimientos.filter((m) => m.tipo === 'gasto' && m.fecha === fecha && !!comercio && m.descripcion === comercio.trim())
  const repetida = movimientos.find((m) => m.tipo === 'gasto' && !!r.ncf && m.notas?.includes(r.ncf))
    ?? suyos.find((m) => m.monto === n) ?? (n > 0 && suyos.reduce((s, m) => s + m.monto, 0) === n ? suyos[0] : undefined)
  const dudas = [
    !r.total ? 'No encontré el total: escríbelo.' : !r.seguro && !tocado ? 'No estoy seguro del total: compáralo con la factura.' : '',
    r.fecha ? '' : 'No encontré la fecha: puse la de hoy.',
    r.extranjera ? `La factura parece estar en otra moneda. Escribe el monto en ${ajustes.simbolo}.` : '',
  ].filter(Boolean)

  /** Lo leído y dónde estaba cada trozo: con las posiciones se puede repetir la lectura y corregirla. */
  const paraRevisar = [r.leido.join('\n'), ...(r.trozos ?? []).map((t) => t.map((l) => `${[l.x1, l.y1, l.x2, l.y2, l.x3, l.y3].map(Math.round).join(',')} ${l.texto}`).join('\n'))].join('\n---\n')

  const cuantos = gastos?.length ?? 1
  const guardar = () => ejecutar(
    () => registrarRecibo(gastos!, { comercio, fecha, metodo, ncf: r.ncf }),
    cuantos > 1 ? `${$(n)} en ${cuantos} gastos.` : `${$(n)} en ${comercio.trim() || nombreCategoria(gastos![0]!.categoria)}.`,
    async (ids) => { for (const id of ids) await eliminarMovimiento(id) },
  )

  return (
    <Hoja titulo="Revisa la factura" alCerrar={cerrar}>
      <Formulario boton={repetida ? 'Registrar de todos modos' : cuantos > 1 ? `Registrar ${cuantos} gastos` : 'Registrar gasto'} listo={n > 0 && !!gastos && !!fecha && fecha <= hoy} alEnviar={guardar}>
        <button type="button" aria-label={grande ? 'Hacer pequeña la foto' : 'Ver la foto completa'} aria-expanded={grande} onClick={() => setGrande(!grande)} style={{ padding: 0, border: 0, borderRadius: 20, overflow: 'hidden', background: 'none' }}>
          {urls.slice(0, grande ? undefined : 1).map((u) => <img key={u} src={u} alt="Foto de la factura" style={{ display: 'block', width: '100%', height: grande ? 'auto' : 120, objectFit: 'cover' }} />)}
        </button>
        {fotos.length < MAXIMO && (
          <div>
            {/* Sin un total claro, lo más probable es que el final del papel no saliera en la foto. */}
            {!r.seguro && <p className="pista ojo" style={{ marginBottom: 10 }}>¿Falta el final? Si la factura es larga, toma otra foto de lo que sigue.</p>}
            <button type="button" className="boton-suave" style={{ width: '100%' }} onClick={() => abrir({ tipo: 'escanear', fotos })}>Agregar otra foto</button>
          </div>
        )}
        <CampoMonto rotulo="Total" valor={monto} alCambiar={poner} />
        {/* Con los productos a la vista, los demás montos solo ayudan si el total no está claro. */}
        {r.otros.length > 0 && (!r.seguro || !porProducto || !reparto) && (
          <div>
            <span className="rotulo">{r.total ? '¿No es ese? Toca el correcto' : '¿Es alguno de estos?'}</span>
            <Chips nombre="Otros montos de la factura" opciones={r.total ? [r.total, ...r.otros] : r.otros} activos={[n]} texto={$real} alElegir={(m) => poner(aTexto(m))} />
          </div>
        )}
        {dudas.map((d) => <p key={d} className="pista ojo">{d}</p>)}

        <Segmentos nombre="Cómo registrarla" opciones={[['producto', 'Por producto'], ['igual', 'Todo igual']]} activo={modo} alElegir={setModo} />
        {porProducto ? (
          <div>
            {filas.length > 0 && <p className="tenue">Toca un producto para cambiarlo.</p>}
            <div className="lineas">
              {filas.map((f, i) => {
                const p = productos[i]!
                const esta = abierta === f.clave
                return (
                  <div key={f.clave}>
                    <button type="button" className="fila" aria-expanded={esta} onClick={() => setAbierta(esta ? null : f.clave)}>
                      <Insignia icono={iconoCategoria(f.categoria)} color={colorCategoria(f.categoria)} />
                      <span className="crece"><b>{f.nombre || 'Producto nuevo'}</b><span className="tenue">{nombreCategoria(f.categoria)}</span></span>
                      <strong>{$real(p.monto)}</strong>
                    </button>
                    {esta && (
                      <div className="dentro formulario">
                        <Campo rotulo="Producto"><input value={f.nombre} maxLength={80} onChange={(e) => cambiar(f.clave, { nombre: e.target.value })} /></Campo>
                        <Campo rotulo="Precio"><input inputMode="decimal" autoComplete="off" maxLength={14} value={f.monto} onChange={(e) => cambiar(f.clave, { monto: e.target.value.replace(/[^\d.,]/g, '') })} /></Campo>
                        <SelectorCategoria valor={f.categoria} alElegir={(c) => cambiar(f.clave, { categoria: c })} />
                        <div className="fila-botones">
                          <button type="button" className="boton-peligro" onClick={() => { setFilas(filas.filter((x) => x.clave !== f.clave)); setAbierta(null) }}>Quitar</button>
                          <button type="button" className="boton-suave" onClick={() => setAbierta(null)}>Listo</button>
                        </div>
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
            <p className={`pista ${reparto || !n ? '' : 'ojo'}`} role="status" style={{ margin: '10px 0' }}>{cuenta}</p>
            {reparto && reparto.length > 1 && <div style={{ marginBottom: 10 }}>{reparto.map((g) => <div key={g.categoria} className="dato"><span className="tenue">{nombreCategoria(g.categoria)}</span><span>{$real(g.monto)}</span></div>)}</div>}
            <button type="button" className="boton-suave" style={{ width: '100%' }} onClick={agregar}>Agregar producto</button>
          </div>
        ) : (
          <div><span className="rotulo">Toda la factura en</span><SelectorCategoria valor={categoria} alElegir={setCategoria} />
            {filas.length > 1 && n > 0 && !reparto && <p className="pista ojo" style={{ marginTop: 10 }}>Los productos que leí no cuadran con el total. Para separarlos, corrígelos en «Por producto».</p>}
          </div>
        )}

        <Campo rotulo="Comercio"><input value={comercio} maxLength={80} placeholder="Opcional" onChange={(e) => setComercio(e.target.value)} /></Campo>
        <Campo rotulo="Fecha"><input type="date" required value={fecha} max={hoy} onChange={(e) => setFecha(e.target.value)} /></Campo>
        <div><span className="rotulo">Método de pago</span><Chips nombre="Método de pago" opciones={METODOS} activos={[metodo as never]} alElegir={setMetodo} /></div>
        {repetida && <p className="error" role="alert">Parece que ya la registraste: {repetida.descripcion}, {fechaCorta(repetida.fecha)}.</p>}
        <details>
          <summary className="boton-texto" style={{ listStyle: 'none', textAlign: 'center' }}>¿Salió mal? Ver lo que leyó</summary>
          <pre style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere', font: 'inherit', fontSize: 14, margin: '4px 0 10px', padding: 14, borderRadius: 18, background: 'var(--superficie)' }}>{r.leido.join('\n')}</pre>
          <button type="button" className="boton-suave" style={{ width: '100%' }} onClick={() => void navigator.clipboard.writeText(paraRevisar).then(() => setCopiado(true), () => {})}>{copiado ? 'Copiado' : 'Copiar el texto'}</button>
        </details>
        <button type="button" className="boton-texto" onClick={() => abrir({ tipo: 'escanear' })}>Escanear otra vez</button>
      </Formulario>
    </Hoja>
  )
}
