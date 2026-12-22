import { useEffect, useId, useRef, type ReactNode } from 'react'
import css from './Hoja.module.css'
import { Icono } from './Icono'

interface Props {
  titulo: string
  abierta: boolean
  alCerrar: () => void
  children: ReactNode
}

/**
 * Panel que sube desde abajo. Usa <dialog>, que ya resuelve lo difícil:
 * bloquea el fondo, encierra el foco y se cierra con Escape o con el gesto atrás de Android.
 */
export function Hoja({ titulo, abierta, alCerrar, children }: Props) {
  const ref = useRef<HTMLDialogElement>(null)
  const idTitulo = useId()

  // React decide si está abierta; el navegador necesita que se lo pidamos con showModal().
  useEffect(() => {
    const dialogo = ref.current
    if (!dialogo) return
    if (abierta && !dialogo.open) dialogo.showModal()
    if (!abierta && dialogo.open) dialogo.close()
  }, [abierta])

  return (
    <dialog
      ref={ref}
      className={css.hoja}
      aria-labelledby={idTitulo}
      onClose={alCerrar}
      // Un toque en el fondo oscuro llega al propio <dialog>, no a su contenido.
      onClick={(e) => {
        if (e.target !== e.currentTarget) return
        const caja = e.currentTarget.getBoundingClientRect()
        if (e.clientY < caja.top || e.clientX < caja.left || e.clientX > caja.right) alCerrar()
      }}
    >
      <div className={css.titulo}>
        <h2 id={idTitulo}>{titulo}</h2>
        <button type="button" className="boton-icono" aria-label="Cerrar" onClick={alCerrar}>
          <Icono nombre="cerrar" />
        </button>
      </div>
      {children}
    </dialog>
  )
}
