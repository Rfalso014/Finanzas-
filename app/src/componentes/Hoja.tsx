import { useEffect, useId, useRef, type ReactNode } from 'react'
import css from './Hoja.module.css'
import { Icono } from './Icono'

interface Props {
  titulo: string
  /** Reemplaza al título visible. El título se sigue leyendo en voz alta. */
  cabeza?: ReactNode
  /** Ocupa toda la pantalla y dibuja su propio panel. Solo la usa la caja del botón +. */
  entera?: boolean
  alCerrar: () => void
  children: ReactNode
}

/**
 * Panel que sube desde abajo. Usa <dialog>, que ya resuelve lo difícil:
 * bloquea el fondo, encierra el foco y se cierra con Escape o con el gesto atrás de Android.
 */
export function Hoja({ titulo, cabeza, entera = false, alCerrar, children }: Props) {
  const ref = useRef<HTMLDialogElement>(null)
  const idTitulo = useId()

  // La hoja existe solo mientras está abierta. showModal() la pone encima de todo.
  useEffect(() => {
    if (!ref.current!.open) ref.current!.showModal()
  }, [])

  return (
    <dialog
      ref={ref}
      className={`${css.hoja} ${entera ? css.entera : ''}`}
      aria-label={cabeza ? titulo : undefined}
      aria-labelledby={cabeza ? undefined : idTitulo}
      onClose={alCerrar}
      // Un toque en el fondo oscuro llega al propio <dialog>, no a su contenido.
      onClick={(e) => {
        if (e.target !== e.currentTarget) return
        const caja = e.currentTarget.getBoundingClientRect()
        if (e.clientY < caja.top || e.clientX < caja.left || e.clientX > caja.right) alCerrar()
      }}
    >
      <div className={css.titulo}>
        {cabeza ?? <h2 id={idTitulo}>{titulo}</h2>}
        <button type="button" className="boton-icono" aria-label="Cerrar" onClick={alCerrar}>
          <Icono nombre="cerrar" />
        </button>
      </div>
      <div className={css.panel}>{children}</div>
    </dialog>
  )
}
