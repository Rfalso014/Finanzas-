# App de Android (APK)

La misma app de siempre, metida en un APK con Capacitor. No necesita Chrome, ni Internet, ni la PC encendida.

## Dónde está cada cosa

| Qué | Dónde |
|---|---|
| Código de la app (el de siempre) | `app/src/` |
| Lo que cambia dentro del APK: huella, copias, botón atrás | `app/src/nativo/nativo.ts` |
| Configuración de Capacitor | `app/capacitor.config.ts` |
| Proyecto Android (permisos, iconos) | `app/android/` |
| Java, Android y Gradle | `C:\Users\Administrador\herramientas-android` |
| **Firma** | `C:\Users\Administrador\finanzas-firma` |

**Guarda una copia de la carpeta de la firma en un lugar seguro y no la compartas.** Android solo acepta una
actualización si lleva la misma firma. Si se pierde, habría que desinstalar la app, y eso borra los datos.

## Publicar una versión nueva

En Git Bash, desde la carpeta del proyecto:

```bash
./publicar.sh 1.2 "Qué hay de nuevo"
```

Sube el número en `version.json`, pasa las pruebas, compila, comprueba la firma y lo envía todo a GitHub.
Si algo falla, no publica.

## Cómo avisa la app

1. `RevisorDeVersiones.java` lee `version.json` en GitHub cada 12 horas aproximadamente, aunque la app esté cerrada.
2. Si `codigo` es mayor que el instalado, `Avisos.java` muestra una notificación. Una sola vez por versión.
3. Al tocarla se abre la app. **Actualizar** descarga el APK con una barra de carga (`Descarga.java`) y lo entrega a Android (`Instalador.java`).
   La primera vez hay que permitir «Instalar apps desconocidas» a Finanzas. Desde Android 12 no suele pedir más confirmaciones; antes, sí.
   Android cierra la app para instalar y `AppActualizada.java` deja un aviso para volver a abrirla. Si algo falla, queda el botón «Navegador».
4. Al abrir la app también se comprueba, y aparece un aviso abajo.

No se envía ningún dato de tus cuentas. **El repositorio debe seguir siendo público**: si pasa a privado, la app no
puede leer `version.json` ni descargar el APK. Android puede retrasar la comprobación para ahorrar batería, y si
fuerzas la detención de la app, no avisa hasta que la abras otra vez.

## Los datos no se comparten con la versión de Chrome

Son dos apps distintas, cada una con su base de datos. Para pasar los datos: en Chrome,
Configuración → Guardar copia; en la app nueva, Configuración → Restaurar.

## Errores frecuentes

| Mensaje | Solución |
|---|---|
| `Unable to establish loopback connection` | Falta cargar `entorno.sh` en esa terminal. |
| `SDK location not found` | Crea `app/android/local.properties` con `sdk.dir=C:/Users/Administrador/herramientas-android/sdk`. |
| «App no instalada» en el teléfono | El APK lleva otra firma o un `codigo` menor en `version.json`. |
| Se ve la versión antigua | Faltó `npx cap sync android` antes de compilar. |
