package app.finanzaspersonales.movil;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import org.json.JSONException;
import org.json.JSONObject;

/**
 * La última versión publicada en GitHub.
 * Solo se descarga un archivo de texto: no se envía ningún dato de tus cuentas.
 */
final class Version {

    // Las direcciones están fijas aquí a propósito: el archivo descargado nunca decide adónde te lleva la app.
    private static final String ARCHIVO = "https://raw.githubusercontent.com/Rfalso014/Finanzas-/main/version.json";
    private static final String APK = "https://github.com/Rfalso014/Finanzas-/raw/main/Finanzas.apk";
    private static final int TAMANO_MAXIMO = 10_000;

    final long codigo;
    final String nombre;
    final String novedades;

    private Version(long codigo, String nombre, String novedades) {
        this.codigo = codigo;
        this.nombre = nombre;
        this.novedades = novedades;
    }

    static Version leer(String json) throws JSONException {
        JSONObject o = new JSONObject(json);
        return new Version(o.getLong("codigo"), o.getString("nombre"), o.optString("novedades"));
    }

    boolean esMasNuevaQue(long instalada) {
        return codigo > instalada;
    }

    /** El número al final evita que el navegador entregue un APK antiguo que tenía guardado. */
    String enlace() {
        return APK + "?v=" + codigo;
    }

    /** Usa Internet: hay que llamarlo fuera del hilo principal. */
    static Version consultar() throws IOException, JSONException {
        HttpURLConnection c = (HttpURLConnection) new URL(ARCHIVO).openConnection();
        c.setConnectTimeout(10_000);
        c.setReadTimeout(10_000);
        c.setUseCaches(false);
        try {
            if (c.getResponseCode() != 200) throw new IOException("GitHub respondió " + c.getResponseCode());
            try (InputStream entrada = c.getInputStream(); ByteArrayOutputStream salida = new ByteArrayOutputStream()) {
                byte[] trozo = new byte[2048];
                for (int n; (n = entrada.read(trozo)) != -1; ) {
                    salida.write(trozo, 0, n);
                    if (salida.size() > TAMANO_MAXIMO) throw new IOException("Respuesta demasiado grande");
                }
                return leer(new String(salida.toByteArray(), StandardCharsets.UTF_8));
            }
        } finally {
            c.disconnect();
        }
    }
}
