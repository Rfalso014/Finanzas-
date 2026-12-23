import { useNavigate } from 'react-router'
import { Pantalla } from '../componentes/Cabecera'
import { AMBAR, AZUL, GRIS, MORADO, NARANJA, ROJO, ROSA, VERDE } from '../componentes/colores'
import { Ir } from '../componentes/Controles'
import { cuandoVence, abonado, pagosDelMes } from '../dominio/plan'
import { fechaCorta } from '../dominio/fechas'
import { estadoPresupuestos, fraseDeLimites } from '../dominio/presupuestos'
import { useApp } from '../estado/contexto'
import { useNube } from '../nube/cuenta'

/** Todo lo que no se usa a diario, con una frase que dice cómo va. */
export function Mas() {
  const { movimientos, pagos, deudas, esperados, presupuestos, ajustes, hoy, mes, abrir } = useApp()
  const navegar = useNavigate()
  const nube = useNube()
  const lista = pagosDelMes(pagos, movimientos, mes)
  const proximo = lista.find((p) => !p.pagado)
  const llega = esperados.find((e) => e.estado === 'pendiente')
  const viva = (lado: 'cobrar' | 'pagar') => deudas.filter((d) => d.lado === lado && abonado(d, movimientos) < d.total)
  const [cobrar, pagar] = [viva('cobrar'), viva('pagar')]
  const frase = fraseDeLimites(estadoPresupuestos(presupuestos, movimientos, mes), ajustes.umbrales)
  return (
    <Pantalla titulo="Más">
      <section>
        <h2>Mi dinero</h2>
        <div className="lineas">
          <Ir icono="deudas" color={AMBAR} titulo="Deudas y préstamos" texto={pagar.length ? (pagar.length > 1 ? `Debes a ${pagar.length} personas` : `Le debes a ${pagar[0]!.nombre}`) : cobrar.length ? (cobrar.length > 1 ? `${cobrar.length} personas te deben` : `${cobrar[0]!.nombre} te debe`) : 'Lo que debes y lo que te deben'} alTocar={() => navegar('/deudas')} />
          <Ir icono="pagos" color={AZUL} titulo="Gastos fijos" texto={proximo ? `${proximo.pago.nombre}: ${cuandoVence(proximo.fecha, hoy).toLowerCase()}` : lista.length ? 'Todo pagado este mes' : 'Alquiler, Internet, luz…'} alTocar={() => navegar('/pagos')} />
          <Ir icono="ingreso" color={VERDE} titulo="Ingresos" texto={llega ? `${llega.descripcion}: ${llega.fecha <= hoy ? 'confirma si llegó' : fechaCorta(llega.fecha)}` : 'Lo que recibes'} alTocar={() => navegar('/ingresos')} />
          <Ir icono="limites" color={NARANJA} titulo="Límites" texto={frase?.texto ?? 'Lo máximo que quieres gastar'} clase={frase && frase.nivel !== 'bien' ? 'ojo' : ''} alTocar={() => navegar('/limites')} />
        </div>
      </section>
      <section>
        <h2>Herramientas</h2>
        <div className="lineas">
          <Ir icono="comparar" color={MORADO} titulo="Comparar meses" texto="En qué subió y en qué bajó" alTocar={() => navegar('/comparar')} />
          <Ir icono="alcanza" color={ROJO} titulo="¿Me alcanza?" texto="Pruébalo antes de comprar" alTocar={() => navegar('/alcanza')} />
          <Ir icono="escanear" color={ROSA} titulo="Escanear factura" texto="Toma una foto y se llena sola" alTocar={() => abrir({ tipo: 'escanear' })} />
        </div>
      </section>
      <section>
        <h2>La app</h2>
        <Ir icono="copia" color={AZUL} titulo="Mi cuenta" texto={!nube.correo ? 'Para no perder tus datos' : nube.fase === 'caducada' ? 'Vuelve a entrar' : nube.fase === 'error' ? 'No se pudo guardar' : 'Tus datos se guardan solos'} clase={nube.fase === 'caducada' || nube.fase === 'error' ? 'ojo' : ''} alTocar={() => navegar('/cuenta')} />
        <Ir icono="ajustes" color={GRIS} titulo="Configuración" texto="PIN, copias, avisos y moneda" alTocar={() => navegar('/ajustes')} />
      </section>
    </Pantalla>
  )
}
