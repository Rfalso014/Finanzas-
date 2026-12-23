package app.finanzaspersonales.movil;

import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;

/** Descarga el APK nuevo y va contando cuánto lleva. */
final class Descarga {

    interface Progreso { void va(int porciento); }

    private static final long TAMANO_MAXIMO = 200_000_000;

    /** Usa Internet: hay que llamarlo fuera del hilo principal. Si algo falla, no deja medio archivo guardado. */
    static void guardar(String enlace, File destino, Progreso progreso) throws IOException {
        HttpURLConnection c = (HttpURLConnection) new URL(enlace).openConnection();
        c.setConnectTimeout(15_000);
        c.setReadTimeout(20_000);
        c.setUseCaches(false);
        c.setRequestProperty("Accept-Encoding", "identity"); // sin comprimir: así se conoce el tamaño y la barra es exacta
        boolean completa = false;
        try {
            if (c.getResponseCode() != 200) throw new IOException("GitHub respondió " + c.getResponseCode());
            try (InputStream entrada = c.getInputStream(); OutputStream salida = new FileOutputStream(destino)) {
                copiar(entrada, salida, c.getContentLengthLong(), progreso);
            }
            completa = true;
        } finally {
            c.disconnect();
            if (!completa) destino.delete();
        }
    }

    /** Avisa solo cuando cambia el porcentaje, no en cada trozo. Con total desconocido (-1) no avisa. */
    static void copiar(InputStream entrada, OutputStream salida, long total, Progreso progreso) throws IOException {
        byte[] trozo = new byte[64 * 1024];
        long lleva = 0;
        int ultimo = -1;
        for (int n; (n = entrada.read(trozo)) != -1; ) {
            salida.write(trozo, 0, n);
            lleva += n;
            if (lleva > TAMANO_MAXIMO) throw new IOException("Archivo demasiado grande");
            int porciento = total > 0 ? (int) Math.min(100, lleva * 100 / total) : -1;
            if (porciento != ultimo) progreso.va(ultimo = porciento);
        }
        if (total > 0 && lleva != total) throw new IOException("La descarga se cortó");
    }

    private Descarga() {}
}
