/**
 * Tu proyecto de Supabase. Las dos cosas son públicas: van dentro de la app y cualquiera puede verlas.
 * Los datos los protegen el cifrado (cofre.ts) y las reglas de supabase/migrations/001_cuentas.sql.
 * NUNCA pongas aquí una clave que empiece por "sb_secret_" ni la "service_role": se saltan esas reglas.
 */
export const URL_NUBE = 'https://hontqzvckexqgngvaflm.supabase.co'
export const CLAVE_PUBLICA = 'sb_publishable_xixCVHh5Q15AMh67epo8XQ_jgMmahUi'
