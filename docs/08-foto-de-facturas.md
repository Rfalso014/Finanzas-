# Leer facturas con una foto (1.6)

Solo en la app de Android. No usa Internet ni computadora.

1. **La cámara** toma la foto (`hojas/HojaEscanear.tsx`). La copia que deja en la carpeta de la app se borra al leerla.
2. **`nativo/lector.ts`** la endereza y la reduce. Además busca el código QR de las facturas electrónicas.
3. **`LectorPlugin.java`** saca el texto con ML Kit, de Google. El modelo va dentro del APK.
4. **`dominio/recibo.ts`** une cada nombre con su monto y busca total, fecha, comercio, NCF, método y categoría.
5. **`hojas/HojaRecibo.tsx`** lo enseña para corregirlo. Nada se registra hasta tocar el botón.

## Reglas

- Lo que no se encuentra se pregunta. Nunca se inventa un total.
- El QR de la DGII manda sobre el texto: trae el monto exacto.
- La misma factura se reconoce por su NCF, o por igual monto, día y comercio. Se avisa, pero no se impide.
- La foto no se guarda con el gasto ni sale del teléfono.
- ML Kit envía a Google estadísticas de uso (nunca la foto). Se quitó del `AndroidManifest.xml` el servicio que las envía.

## Productos (1.7)

- **Por producto:** cada producto lleva su categoría y se guarda un gasto por categoría, todos o ninguno (`registrarRecibo` en `datos/facturas.ts`).
- **Todo igual:** un solo gasto en la categoría elegida. Conserva la lista de productos si cuadra.
- `repartir()` divide impuestos, propina o descuento según lo que costó cada categoría, sin perder un centavo. Si los productos suman más que el total y ningún descuento lo explica, no deja registrar por producto.
- La lista va en `productos` del movimiento. Es opcional, así que los gastos anteriores no cambian. El detalle la muestra y el buscador la usa.
- Las palabras que sugieren la categoría están en `dominio/clasificar.ts`.

## Cómo se separan los productos (1.8)

- Empiezan debajo de los títulos («UNID. DESCRIPCIÓN PRECIO IMPORTE») y terminan en el total, la base o la forma de pago.
- La cantidad de delante («4 x», «2», «1,000») se aparta para no confundirla con un precio.
- Una fila sin precio y metida hacia la derecha es un detalle del producto de arriba. «INVITA.» y «gratis» se saltan.
- Si la suma no da el total, `cuadrar()` prueba los otros precios de cada fila (unidad por cantidad). Solo cambia algo si así cuadra exacto.
- En restaurantes, bares y panaderías todo se propone como Comida.
- Las fotos pequeñas se agrandan antes de leerlas.
- `tests/recibo.test.ts` contiene cuatro facturas reales copiadas sin nombres de personas.

## Facturas largas (1.11)

- «Es muy larga: en 2 fotos» al escanear, o «Agregar otra foto» al revisar. Hasta 4 fotos, de arriba abajo.
- Conviene repetir unas tres líneas entre una foto y la siguiente. `entenderPaginas()` busca dónde se pisan y las cuenta una sola vez.
- Si hay varias formas de unirlas (productos iguales seguidos), gana la que suma justo el total.

## Muchas formas de factura (1.12)

- **Papel curvado o de lado:** `enderezar()` calcula cómo se dobla el papel con la inclinación de cada línea. Antes, el precio de un producto acababa junto al nombre de otro.
- **Varias lecturas de la lista:** `buscarProductos()` prueba dónde termina la lista y si el precio va al lado, debajo o encima del nombre. Gana la forma que suma justo el total.
- **«Colgate Total 165.00»** ya no se confunde con el total ni corta la lista. Los títulos pueden ocupar dos filas.
- **Sin centavos** («TOTAL 1250»): se acepta si casi ninguna fila de la lista los trae.
- **QR:** se lee primero, y su total exacto ayuda a separar los productos.
- `tests/formatos.ts` tiene 11 formas de factura y 5 estados del papel. Si aparece una forma nueva, añádela ahí.

## Mejorar la lectura

«Copiar el texto» copia también la posición de cada trozo, para repetir la lectura en la computadora.

Si una factura real se lee mal, escribe sus líneas en `tests/recibo.test.ts` con `papel(...)`, comprueba que falla y ajusta `recibo.ts`. No pongas ahí datos personales: el proyecto es público.
