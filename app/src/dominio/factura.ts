import { z } from 'zod'
import { MONTO_MAXIMO } from './dinero'
import { esFecha } from './fechas'

// Zod puede generar código al vuelo para ir más rápido. La política de seguridad lo prohíbe, y aquí no hace falta.
z.config({ jitless: true })

const centavos = z.number().int().min(-MONTO_MAXIMO).max(MONTO_MAXIMO)

/**
 * Contrato con el lector de Windows. Todo lo que llega de fuera se revisa aquí:
 * si falta un campo o la suma no cuadra, la factura se rechaza.
 */
export const esquemaFactura = z
  .object({
    version: z.literal(1),
    id: z.string().regex(/^[\w-]{8,64}$/),
    comercio: z.string().trim().min(1).max(120),
    fecha: z.string().refine(esFecha),
    ncf: z.string().max(20).optional(),
    moneda: z.string().max(5),
    lineas: z
      .array(z.object({
        descripcion: z.string().trim().min(1).max(120),
        cantidad: z.string().max(12),
        precioCentavos: centavos,
        impuestoCentavos: centavos,
        totalCentavos: centavos, // con impuesto; negativo si es un descuento
      }))
      .min(1)
      .max(200),
    impuestoCentavos: centavos,
    totalCentavos: centavos.positive(),
  })
  .refine((f) => f.lineas.reduce((s, l) => s + l.totalCentavos, 0) === f.totalCentavos, {
    message: 'Las líneas no suman el total',
  })

export type FacturaRecibida = z.infer<typeof esquemaFactura>
export interface Factura extends FacturaRecibida {
  recibida: string
  estado: 'pendiente' | 'registrada' | 'descartada'
}
