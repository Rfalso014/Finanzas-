// Crea todos los iconos de la app a partir de logo.svg. Uso, dentro de app/:  node logo/crear-iconos.mjs
import { readFileSync, writeFileSync } from 'node:fs'
import { chromium } from '@playwright/test'

const aqui = new URL('.', import.meta.url), res = new URL('../android/app/src/main/res/', aqui), pub = new URL('../public/', aqui)
const svg = readFileSync(new URL('logo.svg', aqui), 'utf8')
const formas = [...svg.matchAll(/<path fill="(.+?)" d="(.+?)"/g)].map(([, color, d]) => ({ color, d }))

/** Dibujo de Android. Mide 'lado' y centra el logo; con 'unico' lo pinta de un solo color. */
const vector = (dp, lado, x, y, unico) => `<?xml version="1.0" encoding="utf-8"?>
<!-- Creado por app/logo/crear-iconos.mjs: no lo edites a mano. -->
<vector xmlns:android="http://schemas.android.com/apk/res/android" android:width="${dp}dp" android:height="${dp}dp" android:viewportWidth="${lado}" android:viewportHeight="${lado}">
    <group android:translateX="${x}" android:translateY="${y}">
${formas.map((f) => `        <path android:fillColor="${unico ?? (f.color === '#fff' ? '#FFFFFF' : f.color)}" android:pathData="${f.d}" />`).join('\n')}
    </group>
</vector>
`
writeFileSync(new URL('drawable/ic_launcher_foreground.xml', res), vector(108, 108, 4, 4))
writeFileSync(new URL('drawable/ic_launcher_monochrome.xml', res), vector(108, 108, 4, 4, '#FFFFFF')) // Android 13: iconos con el color del fondo de pantalla
writeFileSync(new URL('drawable/ic_aviso.xml', res), vector(24, 48, -27, -26.5, '#FFFFFF')) // las notificaciones solo usan la silueta

const navegador = await chromium.launch({ channel: 'msedge' }), p = await navegador.newPage()
/** 'radio' redondea las esquinas (en %); 'caja' es el trozo del logo que se ve. */
async function png(destino, lado, radio, caja = '14 14 72 72') {
  await p.setViewportSize({ width: lado, height: lado })
  await p.setContent(`<style>body{margin:0}svg{display:block;width:${lado}px;height:${lado}px;border-radius:${radio}%}</style>${svg.replace('0 0 100 100', caja)}`)
  await p.screenshot({ path: decodeURIComponent(destino.pathname).slice(1), omitBackground: true })
}
for (const [d, lado] of [['mdpi', 48], ['hdpi', 72], ['xhdpi', 96], ['xxhdpi', 144], ['xxxhdpi', 192]]) {
  await png(new URL(`mipmap-${d}/ic_launcher.png`, res), lado, 22)
  await png(new URL(`mipmap-${d}/ic_launcher_round.png`, res), lado, 50)
}
await png(new URL('icono-192.png', pub), 192, 22)
await png(new URL('icono-512.png', pub), 512, 22)
await png(new URL('icono-apple-180.png', pub), 180, 0)
await png(new URL('icono-maskable-512.png', pub), 512, 0, '4 4 92 92')
await navegador.close()
