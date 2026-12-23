import { registerPlugin } from '@capacitor/core'
import { useEffect } from 'react'
import { recordatorios } from '../dominio/plan'
import { useApp } from '../estado/contexto'
import { esNativa } from './nativo'

/** El otro lado está en Java: RecordatoriosPlugin.java */
const Recordatorios = registerPlugin<{ programar(o: { avisos: { momento: number; titulo: string; texto: string }[] }): Promise<void> }>('Recordatorios')

/**
 * Entrega a Android la lista completa de avisos cada vez que cambia. Android la guarda y
 * los muestra a su hora aunque la app esté cerrada o el teléfono se haya reiniciado.
 */
export function useRecordatorios(): void {
  const { pagos, movimientos, hoy, ajustes, $real } = useApp()
  // Con bloqueo o montos ocultos, la notificación tampoco enseña cifras.
  const discreto = !!ajustes.bloqueo || ajustes.ocultarMontos
  const lista = !esNativa || !ajustes.avisosPagos ? [] : recordatorios(pagos, movimientos, hoy, discreto ? () => '' : $real)
  // Como texto, para que React solo repita el envío si de verdad cambió algo.
  const texto = JSON.stringify(lista)
  useEffect(() => {
    if (!esNativa) return
    const avisos = (JSON.parse(texto) as typeof lista)
      .map(({ fecha, titulo, texto }) => ({ momento: new Date(`${fecha}T09:00:00`).getTime(), titulo, texto }))
      .filter((a) => a.momento > Date.now())
    Recordatorios.programar({ avisos }).catch(console.error)
  }, [texto])
}
