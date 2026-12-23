import { useEffect, useState } from 'react'
import { Campo, CampoMonto, Chips, Formulario } from '../componentes/Controles'
import { Hoja } from '../componentes/Hoja'
import { SelectorCategoria } from '../componentes/SelectorCategoria'
import { crearMovimiento, eliminarMovimiento } from '../datos/movimientos'
import { aTexto, leerMonto } from '../dominio/dinero'
import { fechaCorta } from '../dominio/fechas'
import type { Recibo } from '../dominio/recibo'
import { METODOS, nombreCategoria } from '../dominio/tipos'
import { useApp } from '../estado/contexto'

/** Lo leído de la foto, para comprobarlo. Nada se registra hasta tocar el botón. */
export function HojaRecibo({ recibo: r, foto }: { recibo: Recibo; foto: Blob }) {
  const { hoy, movimientos, ajustes, $, $real, abrir, cerrar, ejecutar } = useApp()
  const [monto, setMonto] = useState(r.total ? aTexto(r.total) : '')
  const [tocado, setTocado] = useState(false)
  const [comercio, setComercio] = useState(r.comercio ?? '')
  const [fecha, setFecha] = useState(r.fecha ?? hoy)
  const [categoria, setCategoria] = useState(r.categoria)
  const [metodo, setMetodo] = useState<string>(r.metodo ?? localStorage.getItem('ultimo-metodo') ?? 'Efectivo')
  const [grande, setGrande] = useState(false)
  const [url, setUrl] = useState('')
  useEffect(() => {
    const u = URL.createObjectURL(foto)
    setUrl(u)
    return () => URL.revokeObjectURL(u)
  }, [foto])

  const n = leerMonto(monto) ?? 0
  const poner = (m: string) => { setMonto(m); setTocado(true) }
  // La misma factura: igual NCF, o igual monto, día y comercio.
  const repetida = movimientos.find((m) => m.tipo === 'gasto' && ((r.ncf && m.notas?.includes(r.ncf)) || (m.monto === n && m.fecha === fecha && !!comercio && m.descripcion === comercio.trim())))
  const dudas = [
    !r.total ? 'No encontré el total: escríbelo.' : !r.seguro && !tocado ? 'No estoy seguro del total: compáralo con la factura.' : '',
    r.fecha ? '' : 'No encontré la fecha: puse la de hoy.',
    r.extranjera ? `La factura parece estar en otra moneda. Escribe el monto en ${ajustes.simbolo}.` : '',
  ].filter(Boolean)

  const guardar = () => ejecutar(() => crearMovimiento({
    tipo: 'gasto', monto: n, fecha, descripcion: comercio.trim() || nombreCategoria(categoria), categoria, tipoGasto: 'Variable', metodo, ...(r.ncf && { notas: `NCF ${r.ncf}` }),
  }), `${$(n)} en ${comercio.trim() || nombreCategoria(categoria)}.`, eliminarMovimiento)

  return (
    <Hoja titulo="Revisa la factura" alCerrar={cerrar}>
      <Formulario boton={repetida ? 'Registrar de todos modos' : 'Registrar gasto'} listo={n > 0 && !!fecha && fecha <= hoy} alEnviar={guardar}>
        <button type="button" aria-label={grande ? 'Hacer pequeña la foto' : 'Ver la foto completa'} aria-expanded={grande} onClick={() => setGrande(!grande)} style={{ padding: 0, border: 0, borderRadius: 20, overflow: 'hidden', background: 'none' }}>
          {url && <img src={url} alt="Foto de la factura" style={{ display: 'block', width: '100%', height: grande ? 'auto' : 120, objectFit: 'cover' }} />}
        </button>
        <CampoMonto rotulo="Total" valor={monto} alCambiar={poner} />
        {r.otros.length > 0 && (
          <div>
            <span className="rotulo">{r.total ? '¿No es ese? Toca el correcto' : '¿Es alguno de estos?'}</span>
            <Chips nombre="Otros montos de la factura" opciones={r.total ? [r.total, ...r.otros] : r.otros} activos={[n]} texto={$real} alElegir={(m) => poner(aTexto(m))} />
          </div>
        )}
        {dudas.map((d) => <p key={d} className="pista ojo">{d}</p>)}
        <Campo rotulo="Comercio"><input value={comercio} maxLength={80} placeholder="Opcional" onChange={(e) => setComercio(e.target.value)} /></Campo>
        <Campo rotulo="Fecha"><input type="date" required value={fecha} max={hoy} onChange={(e) => setFecha(e.target.value)} /></Campo>
        <div><span className="rotulo">Categoría</span><SelectorCategoria valor={categoria} alElegir={setCategoria} /></div>
        <div><span className="rotulo">Método de pago</span><Chips nombre="Método de pago" opciones={METODOS} activos={[metodo as never]} alElegir={setMetodo} /></div>
        {repetida && <p className="error" role="alert">Parece que ya la registraste: {repetida.descripcion}, {$real(repetida.monto)}, {fechaCorta(repetida.fecha)}.</p>}
        <button type="button" className="boton-texto" onClick={() => abrir({ tipo: 'escanear' })}>Tomar otra foto</button>
      </Formulario>
    </Hoja>
  )
}
