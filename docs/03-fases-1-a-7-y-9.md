# Fases 1 a 7 y recepción de facturas

Estado al 22 de diciembre de 2026: la app del teléfono está completa. Falta el lector de facturas de Windows (fase 8), que necesita el SDK de .NET.

## Cómo está organizado

```
app/src/
  dominio/     Reglas y cálculos. No saben nada de pantallas ni de la base.
  datos/       Guardan y leen. Cada función valida, cambia y anota en el historial.
  estado/      contexto.tsx reparte los datos a todas las pantallas.
  componentes/ Piezas reutilizables: botones, gráficos, filas.
  hojas/       Los paneles que suben desde abajo.
  pantallas/   Inicio, Movimientos, Ahorros, Estadísticas, Ajustes, Historial, Bloqueo.
app/tests/     Pruebas de las reglas.
app/e2e/       Pruebas que usan la app en Edge como lo haría una persona.
```

La regla más importante: una pantalla nunca escribe directamente en la base. Siempre llama a una función de `datos/`.

## Qué hace cada fase y dónde está

| Fase | Qué hace | Archivos para leer |
|---|---|---|
| 1. Contabilidad | Calcula el balance sumando movimientos. Nunca guarda un saldo | `dominio/contabilidad.ts`, `dominio/dinero.ts`, `datos/movimientos.ts` |
| 2. Movimientos y copias | Registrar, editar, eliminar, deshacer, filtrar. Copia cifrada con contraseña | `hojas/HojaMovimiento.tsx`, `datos/copias.ts` |
| 3. Recurrentes | Crea pagos pendientes. Solo suman al confirmarlos | `dominio/recurrencia.ts`, `datos/recurrentes.ts` |
| 4. Límites | Avisa una vez por porcentaje, categoría y mes | `dominio/presupuestos.ts`, `datos/presupuestos.ts` |
| 5. Metas | Ahorrar es transferir. Ni gasto ni ingreso | `datos/metas.ts` |
| 6. Estadísticas | Gráficos y frases que muestran sus cifras | `dominio/estadisticas.ts`, `componentes/Graficos.tsx` |
| 7. Seguridad | PIN, huella y política que impide enviar datos fuera | `datos/bloqueo.ts`, `vite.config.ts` |
| 9. Facturas (teléfono) | Lee el QR o el archivo, sugiere categorías y registra | `dominio/qr.ts`, `dominio/factura.ts`, `datos/facturas.ts` |

## Decisiones que conviene conocer

- **Quincenal** son dos días fijos con 15 días de diferencia. Si el primer pago es el 15, los siguientes son 30, 15, 30. En febrero, el 30 pasa al último día.
- **Comparar meses** usa los mismos días de ambos. Si faltan datos del mes anterior, no compara.
- **Eliminar** oculta el movimiento, pero el historial lo conserva.
- **Eliminar una meta** devuelve su dinero al disponible.
- **Los avisos aparecen dentro de la app.** Con la app cerrada no llegan: una PWA necesitaría un servidor para eso.
- **El PIN no cifra la base.** Impide abrir la app a quien tenga tu teléfono en la mano. Las copias sí van cifradas.

## Cómo probarlo

Desde la carpeta `finanzas personales`:

| Comando | Para qué |
|---|---|
| `npm --prefix app run dev` | Usar la app en http://localhost:5173 |
| `npm --prefix app test` | 29 pruebas de las reglas, unos 3 segundos |
| `npm --prefix app run e2e` | 6 recorridos completos en Edge, unos 20 segundos |

Los datos de `localhost:5173` y los de `localhost:4173` son distintos: el navegador separa los datos por dirección.

## Contrato con el lector de Windows

El programa de Windows debe producir este JSON. Los montos son centavos enteros y las líneas deben sumar el total exacto. Un descuento es una línea negativa.

```json
{
  "version": 1,
  "id": "identificador-unico-0001",
  "comercio": "Supermercado de ejemplo",
  "fecha": "2026-12-22",
  "ncf": "B0200000123",
  "moneda": "DOP",
  "lineas": [
    { "descripcion": "Champú", "cantidad": "1", "precioCentavos": 31000, "impuestoCentavos": 5580, "totalCentavos": 36580 }
  ],
  "impuestoCentavos": 5580,
  "totalCentavos": 36580
}
```

Para el QR, el JSON se comprime (deflate con cabecera zlib), se escribe en base64url y se corta en partes de hasta 700 caracteres. Cada código contiene `FP1|parte|total|grupo|datos`. El grupo son los primeros 8 caracteres del `id`, sin guiones. La PC los muestra por turnos y el teléfono los acepta en cualquier orden.

## Tres errores que aparecieron al probar

1. **La factura se abría sin categorías.** La pantalla se dibujaba un instante antes de que la factura llegara de la base, y `useState` solo usa su valor inicial la primera vez. Solución: no dibujar el formulario hasta tener la factura.
2. **La política de seguridad bloqueaba una librería.** Zod intentaba crear código al vuelo. Se desactivó con `jitless`.
3. **Varios botones se llamaban igual.** Quien usa un lector de pantalla no sabía a qué meta pertenecía cada «Agregar».

## Errores frecuentes

| Síntoma | Solución |
|---|---|
| La cámara no abre en el teléfono | El navegador solo la permite con HTTPS. En `localhost` funciona en la PC |
| «Los productos no suman el total» | Hay que corregir la factura en la PC antes de enviarla |
| Tus datos no aparecen | Revisa que uses la misma dirección y el mismo navegador |
| Quieres cambiar las tablas | No modifiques `version(1)` en `bd.ts`. Añade `version(2)` |

## 📚 Glosario de Aprendizaje

- **Transacción:** varios cambios que se guardan todos o ninguno. *Ejemplo:* el gasto y su nota en el historial. *Analogía:* una caja fuerte que solo se cierra si todo está dentro.
- **Partida de entrada y salida:** cada movimiento dice de qué cuenta sale y a cuál entra. *Ejemplo:* un aporte sale de `principal` y entra en la meta. *Analogía:* pasar billetes de un bolsillo a otro.
- **Clave única:** un identificador que no puede repetirse. *Ejemplo:* `regla:2026-12-30` impide crear dos veces ese pago. *Analogía:* un número de asiento.
- **Contexto de React:** datos disponibles para todas las pantallas. *Ejemplo:* `useApp()` da los movimientos. *Analogía:* una pizarra que todos pueden leer.
- **Validar:** revisar un dato antes de aceptarlo. *Ejemplo:* rechazar una factura que no suma. *Analogía:* contar el cambio antes de guardarlo.
- **Cifrar:** volver un texto ilegible sin su contraseña. *Ejemplo:* tu copia de seguridad. *Analogía:* una carta dentro de una caja con candado.
- **Prueba de extremo a extremo:** un programa que usa la app como una persona. *Ejemplo:* registra un gasto y revisa el saldo. *Analogía:* un probador que recorre toda la casa antes de entregarla.

## Publicación

La app está en https://mis-cuentas-4821.pages.dev (Cloudflare Pages, plan gratuito). Para subir una versión nueva, desde la carpeta `app`:

1. `npm run build`
2. `npx wrangler pages deploy dist --project-name mis-cuentas-4821 --branch main`

La app instalada avisará de la versión nueva. Los datos del teléfono no se tocan. No cambies la dirección: el teléfono asocia los datos a ella.

La primera vez hay que abrirla con Internet y esperar unos segundos para que se guarde en el teléfono. Después funciona sin conexión.
