# Versión 1.3: diseño limpio, buscador y agregar con un toque

Los datos no cambian: la base sigue en `version(2)` y nada de `app/src/datos/` se ha tocado.

## Dónde está cada cosa

| Qué | Dónde |
|---|---|
| Colores, claro y oscuro | `app/src/tema/tema.css` (las listas `:root`) |
| Color de cada categoría | `app/src/componentes/colores.ts` |
| Nombre corto de cada categoría («Casa» por «Vivienda») | `nombreCategoria` en `app/src/dominio/tipos.ts` |
| Barra de abajo y pantalla Más | `app/src/componentes/BarraNavegacion.tsx`, `app/src/pantallas/Mas.tsx` |
| Título, buscar y sol/luna | `app/src/componentes/Cabecera.tsx` |
| Filas que se abren, círculos de «hecho» | `Desplegable` y `Hecho` en `app/src/componentes/Controles.tsx` |
| Respuestas del buscador | `app/src/dominio/buscar.ts` (pruebas en `app/tests/buscar.test.ts`) |
| Frases «Vas bien, menos en…» | `fraseDeLimites` en `app/src/dominio/presupuestos.ts` |
| Botón + | `app/src/hojas/HojaAgregar.tsx` |

## Reglas

- **Agregar:** escribes el monto y tocas la categoría, el origen o la meta. Ese toque guarda. Sin monto no guarda, y siempre se puede deshacer.
- **Ahorros:** nunca se guarda más de lo que tienes ni más de lo que falta para la meta.
- **Nombres cortos:** solo cambian en pantalla. Lo guardado conserva el nombre largo, para que los datos y las copias anteriores sirvan.
- **Buscador:** reconoce palabras, no usa Internet ni inteligencia artificial. Para enseñarle una pregunta nueva, añade su caso en `buscar.ts` y una línea en su prueba.

## Probar y crear el APK

```bash
cd app
npm run dev      # verla en el navegador
npm test         # cálculos y buscador
npm run e2e      # pantallas completas, en Edge
```

`./publicar.sh` (sin nada más) publica la versión que diga `version.json`.

## Logo (1.4)

El dibujo está en `app/logo/logo.svg`. Si lo cambias, ejecuta `node logo/crear-iconos.mjs` dentro de `app/`: crea el icono, el de un solo color, el de las notificaciones y los de la web. El color de fondo de Android está en `res/values/ic_launcher_background.xml`.
