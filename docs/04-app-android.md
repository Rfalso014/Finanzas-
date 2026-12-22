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

## Crear un APK nuevo

1. En `app/android/app/build.gradle`, sube `versionCode` en 1. Android rechaza versiones más antiguas.
2. En Git Bash, desde `app/`:

```bash
. ~/herramientas-android/entorno.sh
npm run build && npx cap sync android
cd android && ~/herramientas-android/gradle-9.8.2/bin/gradle.bat assembleRelease
```

3. El resultado está en `app/android/app/build/outputs/apk/release/app-release.apk`.

Instálalo encima del anterior, sin desinstalar: así se conservan los datos.

## Los datos no se comparten con la versión de Chrome

Son dos apps distintas, cada una con su base de datos. Para pasar los datos: en Chrome,
Configuración → Guardar copia; en la app nueva, Configuración → Restaurar.

## Errores frecuentes

| Mensaje | Solución |
|---|---|
| `Unable to establish loopback connection` | Falta cargar `entorno.sh` en esa terminal. |
| `SDK location not found` | Crea `app/android/local.properties` con `sdk.dir=C:/Users/Administrador/herramientas-android/sdk`. |
| «App no instalada» en el teléfono | El APK lleva otra firma o un `versionCode` menor. |
| Se ve la versión antigua | Faltó `npx cap sync android` antes de compilar. |
