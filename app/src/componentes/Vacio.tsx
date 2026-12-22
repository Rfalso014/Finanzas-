import { Icono, type NombreIcono } from './Icono'

/** Mensaje para una pantalla que todavía no tiene datos. */
export function Vacio({ icono, titulo, texto }: { icono: NombreIcono; titulo: string; texto: string }) {
  return (
    <section className="tarjeta vacio">
      <Icono nombre={icono} tamano={40} grosor={1.6} />
      <h2>{titulo}</h2>
      <p className="tenue">{texto}</p>
    </section>
  )
}
