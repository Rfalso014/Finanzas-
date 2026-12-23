#!/usr/bin/env bash
# Prueba, compila y publica en GitHub. Los teléfonos con la app avisan de la versión de version.json.
# Uso, en Git Bash y con los cambios ya escritos:
#   ./publicar.sh 1.2 "Qué hay de nuevo"
#   ./publicar.sh            (publica version.json tal como está)
set -euo pipefail
cd "$(dirname "$0")"
H="$HOME/herramientas-android"; H="$(cygpath -m "$H")"
. "$H/entorno.sh"

if [ $# -ge 2 ]; then
  node -e '
    const fs = require("fs"), v = JSON.parse(fs.readFileSync("version.json", "utf8"))
    fs.writeFileSync("version.json", JSON.stringify({ codigo: v.codigo + 1, nombre: process.argv[1], novedades: process.argv[2] }, null, 2) + "\n")' "$1" "$2"
fi
NOMBRE=$(node -p 'require("./version.json").nombre')

cd app
npm test
npm run e2e
npx cap sync android
(cd android && "$H/gradle-9.8.2/bin/gradle.bat" :app:testDebugUnitTest assembleRelease --console=plain -q)
APK=android/app/build/outputs/apk/release/app-release.apk

# Con otra firma, Android rechazaría la actualización: mejor descubrirlo aquí que en el teléfono.
firma() { "$H/sdk/build-tools/37.0.0/apksigner.bat" verify --print-certs "$1" 2>/dev/null | grep -o 'SHA-256 digest: .*'; }
[ "$(firma "$APK")" = "$(firma ../Finanzas.apk)" ] || { echo "ERROR: la firma no es la de siempre. No se publica."; exit 1; }
cp "$APK" ../Finanzas.apk
cd ..

# El APK y version.json van en el mismo cambio: nunca se anuncia una versión que no está.
git add -A
git commit -m "Versión $NOMBRE" ${COAUTOR:+-m "$COAUTOR"}
git push origin main
echo "Publicada la versión $NOMBRE."
