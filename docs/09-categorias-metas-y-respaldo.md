# Categorías propias, metas y respaldo (1.8)

## Categorías propias
- «Otros» pregunta un nombre (`componentes/SelectorCategoria.tsx`). La categoría nueva aparece en todas las pantallas.
- No hay una lista guardada: existen mientras un gasto, un límite o un gasto fijo las use (`dominio/categorias.ts`).
- «Límites» muestra también lo gastado en categorías sin límite.

## Metas
- Se puede guardar más del objetivo. Al hacerlo aparece «¡Logrado!», cuánto hay de extra y la pregunta de subir la meta (`HojaFiesta`).

## Transferencia
- Ya no se ofrece. Lo registrado antes no se modifica: `metodoActual()` lo muestra como tarjeta.

## Respaldo de Android
- `res/xml/respaldo.xml` permite que Android copie la base de la app a la cuenta de Google del teléfono, solo si puede cifrarla con el bloqueo de pantalla. En Android 8 no se copia nada.
- La persona debe tener activada la copia de seguridad en los Ajustes del teléfono. Android la hace cuando quiere (normalmente de noche, cargando y con Wi-Fi).
- Para no depender de eso siguen estando «Mi cuenta» y «Guardar copia».
- Falta comprobar en un teléfono real que los datos vuelven al reinstalar.
