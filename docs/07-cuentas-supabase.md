# Cuentas y sincronización con Supabase

La cuenta es opcional. Todo se guarda primero en el teléfono; con cuenta, además, se copia cifrado a Supabase.

## Preparar Supabase (una sola vez)

1. **SQL Editor → New query**: pega `supabase/migrations/001_cuentas.sql` y pulsa **Run**.
2. **Authentication → Emails → Templates**: en «Confirm signup» y «Reset password», añade el código al mensaje: `Tu código es {{ .Token }}`. Sin él, la contraseña no se puede recuperar desde la app.
3. Antes de que se registre más gente: **Authentication → Emails → SMTP Settings**. El correo que trae Supabase es solo para pruebas.

## Dónde está cada cosa

| Qué | Dónde |
|---|---|
| Dirección y clave pública | `app/src/nube/config.ts` |
| Cifrar y descifrar | `app/src/nube/cofre.ts` |
| Comparar, bajar y subir | `app/src/nube/sincronizar.ts` |
| Entrar, salir y cuándo sincronizar | `app/src/nube/cuenta.ts` |
| Pantalla | `app/src/pantallas/Cuenta.tsx` |
| Tabla y reglas de acceso | `supabase/migrations/001_cuentas.sql` |
| Pruebas | `app/tests/nube.test.ts`, `app/e2e/cuenta.spec.ts` |

## Reglas

- La base de tus cuentas sigue en `version(2)`. Lo último acordado con la nube está en otra base, `finanzas-nube`.
- Si el mismo dato cambia en dos teléfonos, gana el último que sincroniza.
- Un saldo inicial, ingreso esperado o pago fijo anotado en dos teléfonos se cuenta una vez: queda el primero.
- No viajan: el PIN, la huella, el tema, «Ocultar montos», los recordatorios ni el historial de cambios.
- Un teléfono con datos de una persona no deja entrar a otra hasta usar «Salir y borrar de este teléfono».
## Cómo se cifran los datos

1. Al crear la cuenta, el teléfono inventa una **llave** al azar. Con ella se cierra cada dato (AES-GCM) antes de subirlo.
2. La llave viaja dentro de un **sobre** que solo abre tu contraseña. Así otro teléfono puede recuperarla.
3. De la contraseña salen dos claves distintas (PBKDF2 y HKDF): una inicia sesión en Supabase y la otra abre el sobre. La segunda, y la contraseña que escribes, nunca salen del teléfono.

Quien administra Supabase ve los correos, cuántos datos hay, su tamaño y cuándo cambian. No ve qué son ni cuánto dinero es.

| Si olvidas la contraseña… | Qué pasa |
|---|---|
| y la cambias en el teléfono que tiene tus datos | No se pierde nada: ese teléfono recuerda la llave. |
| y la cambias en un teléfono vacío | Hace falta la contraseña anterior. Sin ella, solo se puede empezar una copia nueva. |

No cambies `VUELTAS`, la sal ni los textos de `derivar()`: las cuentas que ya existen dejarían de abrir.

## Errores frecuentes

- **«No se pudo guardar» nada más entrar:** falta ejecutar el SQL.
- **No llega el correo:** mira en spam; el correo de prueba de Supabase tiene un límite muy bajo por hora.
- **Clave secreta:** nunca pongas `sb_secret_` ni `service_role` en la app. Se saltan todas las reglas.
