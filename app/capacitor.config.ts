import type { CapacitorConfig } from '@capacitor/cli'

const config: CapacitorConfig = {
  // Identidad del APK. Si cambia, Android la trata como otra app y los datos no pasan a ella.
  appId: 'app.finanzaspersonales.movil',
  appName: 'Finanzas',
  webDir: 'dist', // Android empaqueta el mismo resultado de `npm run build`
  android: { backgroundColor: '#0C3B5E' },
}
export default config
