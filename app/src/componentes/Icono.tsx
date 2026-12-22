// Cada icono es una línea dibujada en una cuadrícula de 24 × 24.
const TRAZOS = {
  inicio: 'M4 11l8-7 8 7v8a1 1 0 0 1-1 1h-4v-6H9v6H5a1 1 0 0 1-1-1z',
  movimientos: 'M7 4v15M3.5 15.5L7 19l3.5-3.5M17 20V5M13.5 8.5L17 5l3.5 3.5',
  ahorros: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8z',
  estadisticas: 'M5 20v-7M12 20V5M19 20v-10',
  gasto: 'M12 20V7M6 13l6-6 6 6M5 3h14',
  ingreso: 'M12 4v13M6 11l6 6 6-6M5 21h14',
  escanear: 'M4 8V5a1 1 0 0 1 1-1h3M16 4h3a1 1 0 0 1 1 1v3M20 16v3a1 1 0 0 1-1 1h-3M8 20H5a1 1 0 0 1-1-1v-3M8 9h8M8 12h8M8 15h5',
  ajustes: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 9.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5zM9 19.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z',
  mas: 'M12 4v16M4 12h16',
  cerrar: 'M6 6l12 12M18 6L6 18',
  atras: 'M20 12H5M11 5l-7 7 7 7',
} as const

export type NombreIcono = keyof typeof TRAZOS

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
      <path d={TRAZOS[nombre]} />
    </svg>
  )
}
