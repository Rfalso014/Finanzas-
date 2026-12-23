# Estilo «La caja» y escáner nuevo (versión 1.9)

## Qué cambia para ti

- **Toda la app es una caja registradora.** Arriba el mostrador verde, debajo el cuerpo de la caja con teclas, las cifras en una pantallita oscura y los movimientos en tickets de papel.
- **Botón +**: escribe el monto, toca una tecla de color y se imprime una línea en el ticket. Puedes imprimir varias. El botón rojo **Anotar** guarda el ticket entero y **Deshacer** lo quita entero.
- El método de pago y la fecha son de todo el ticket. El nombre es de cada línea.
- «Escanear» usa el escáner de documentos de Google: endereza y recorta la factura antes de leerla.
- Al agregar un gasto ya no se pregunta si es fijo.

## Los cinco materiales

| Nombre en `tema.css` | Qué es | Dónde se usa |
|---|---|---|
| `--mesa` | mostrador verde | cabecera de pantallas y hojas |
| `--suelo` | cuerpo gris | fondo del contenido |
| `--superficie` + `--relieve` | tecla | todo lo que se toca |
| `.visor` | pantalla oscura con luz verde | cifras y gráficos |
| `.ticket` | papel blanco, también de noche | movimientos y cuentas |

`--boton` (rojo) es solo para la acción principal. `--acento` (verde) es para enlaces, barras y lo activo.

## Dónde está cada cosa

| Archivo | Para qué sirve |
|---|---|
| `app/src/tema/tema.css` | colores, letras y piezas comunes |
| `app/src/componentes/colores.ts` | color de cada categoría |
| `app/src/hojas/HojaAgregar.tsx` y `.module.css` | la caja del botón + |
| `app/src/datos/caja.ts` | guarda y deshace un ticket, todo o nada |
| `app/src/componentes/Cabecera.tsx` | `portada`: lo que va sobre el mostrador |
| `app/src/nativo/lector.ts`, `LectorPlugin.java` | escáner y lectura |

## Probarlo (en la carpeta `app`)

```powershell
npm run dev
npx vitest run
npm run e2e
```

## Errores frecuentes

- **El texto de un ticket no se ve de noche.** Usa `var(--tinta)` y `var(--tenue)`; `.ticket` ya cambia su valor. Un color fijo no cambia.
- **Una tecla con texto blanco no se lee.** Las teclas de color llevan siempre tinta oscura, por eso sus colores son claros.
- **El escáner tarda la primera vez.** Google Play descarga sus piezas una sola vez y necesita Internet. Mientras tanto, usa «Tomar foto».
