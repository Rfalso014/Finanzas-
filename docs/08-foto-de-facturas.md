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

## Mejorar la lectura

Si una factura real se lee mal, escribe sus líneas en `tests/recibo.test.ts` con `papel(...)`, comprueba que falla y ajusta `recibo.ts`. No pongas ahí datos personales: el proyecto es público.
