// Cada icono es una línea dibujada en una cuadrícula de 24 × 24.
const TRAZOS = {
  inicio: 'M4 11l8-7 8 7v8a1 1 0 0 1-1 1h-4v-6H9v6H5a1 1 0 0 1-1-1z',
  movimientos: 'M7 4v15M3.5 15.5L7 19l3.5-3.5M17 20V5M13.5 8.5L17 5l3.5 3.5',
  ahorros: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8z',
  limites: 'M12 3a9 9 0 1 0 9 9h-9zM16 3.500A9 9 0 0 1 20.500 8H16z',
  comparar: 'M5 20V10M10 20V4M15 20v-7M20 20V7',
  pagos: 'M4 6h16v14H4zM4 10.500h16M8 3v5M16 3v5',
  deudas: 'M4 9h14l-4-4M20 15H6l4 4',
  alcanza: 'M5 8h14l-1 12H6zM9 8a3 3 0 0 1 6 0',
  buscar: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM16 16l4 4',
  sol: 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.5 1.5M17.5 17.5L19 19M5 19l1.5-1.5M17.5 6.5L19 5',
  luna: 'M20 14A8 8 0 0 1 10 4a8 8 0 1 0 10 10z',
  menu: 'M5 5h5v5H5zM14 5h5v5h-5zM5 14h5v5H5zM14 14h5v5h-5z',
  borrar: 'M9 5h11v14H9l-6-7zM12.5 9.5l5 5M17.5 9.5l-5 5',
  regalo: 'M4 9h16v4H4zM6 13v7h12v-7M12 9v11M12 9c-6 0-5-6 0 0c5-6 6 0 0 0',
  reloj: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 7v5l3 2',
  copia: 'M7 18a4 4 0 0 1 0-8 5 5 0 0 1 10-1 4.500 4.500 0 0 1 0 9M12 12v8M9 17l3 3 3-3',
  sube: 'M7 17L17 7M9 7h8v8',
  baja: 'M7 7l10 10M17 9v8H9',
  detalles: 'M4 7h16M4 12h16M4 17h10',
  listo: 'M5 12.500l5 5L19.500 7',
  gasto: 'M12 20V7M6 13l6-6 6 6M5 3h14',
  ingreso: 'M12 4v13M6 11l6 6 6-6M5 21h14',
  escanear: 'M4 8V5a1 1 0 0 1 1-1h3M16 4h3a1 1 0 0 1 1 1v3M20 16v3a1 1 0 0 1-1 1h-3M8 20H5a1 1 0 0 1-1-1v-3M8 9h8M8 12h8M8 15h5',
  ajustes: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 9.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5zM9 19.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z',
  mas: 'M12 4v16M4 12h16',
  cerrar: 'M6 6l12 12M18 6L6 18',
  atras: 'M20 12H5M11 5l-7 7 7 7',
  seguir: 'M9 5l7 7-7 7',
  anterior: 'M15 5l-7 7 7 7',
  factura: 'M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6',
  candado: 'M6 11h12v9H6zM8.500 11V8a3.500 3.500 0 0 1 7 0v3',
  Alimentación: 'M7 3v8M4 3v5a3 3 0 0 0 6 0V3M7 11v10M17 3c-2 2-3 5-3 8h3zM17 11v10',
  Transporte: 'M5 16v-5l2-5h10l2 5v5zM5 11h14M8 16v3M16 16v3',
  Vivienda: 'M4 11l8-7 8 7v9H4zM10 20v-6h4v6',
  Servicios: 'M13 3L5 14h6l-1 7 8-11h-6z',
  Entretenimiento: 'M4 6h16v12H4zM10 9l5 3-5 3z',
  Salud: 'M12 20s-7-4.500-7-10a4 4 0 0 1 7-2.500A4 4 0 0 1 19 10c0 5.500-7 10-7 10z',
  Tecnología: 'M4 5h16v11H4zM9 20h6M12 16v4',
  'Compras personales': 'M5 8h14l-1 12H6zM9 8a3 3 0 0 1 6 0',
  Otros: 'M6 12h.01M12 12h.01M18 12h.01',
} as const

/** Un dibujo, o la inicial de una categoría propia. */
export type NombreIcono = keyof typeof TRAZOS | `letra:${string}`

/** El icono de una categoría lleva su mismo nombre. */
export const iconoCategoria = (c?: string): NombreIcono => (!c ? 'Otros' : Object.hasOwn(TRAZOS, c) ? (c as NombreIcono) : `letra:${[...c][0]!.toUpperCase()}`)

interface Props {
  nombre: NombreIcono
  tamano?: number
  grosor?: number
  relleno?: boolean
}

export function Icono({ nombre, tamano = 24, grosor = 1.9, relleno = false }: Props) {
  return (
    <svg
      width={tamano}
      height={tamano}
      viewBox="0 0 24 24"
      fill={relleno ? 'currentColor' : 'none'}
      stroke="currentColor"
      strokeWidth={grosor}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true" // el lector de pantalla lee el texto del botón, no el dibujo
    >
      {nombre.startsWith('letra:')
        ? <text x="12" y="18.5" textAnchor="middle" fontSize="19" fontWeight="600" fill="currentColor" stroke="none">{nombre.slice(6)}</text>
        : <path d={TRAZOS[nombre as keyof typeof TRAZOS]} />}
    </svg>
  )
}
