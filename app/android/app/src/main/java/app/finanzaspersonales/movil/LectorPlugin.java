package app.finanzaspersonales.movil;

import android.app.Activity;
import android.content.Intent;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.Point;
import android.net.Uri;
import android.os.Environment;
import android.util.Base64;
import androidx.activity.result.ActivityResultLauncher;
import androidx.activity.result.IntentSenderRequest;
import androidx.activity.result.contract.ActivityResultContracts;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.google.mlkit.vision.common.InputImage;
import com.google.mlkit.vision.documentscanner.GmsDocumentScannerOptions;
import com.google.mlkit.vision.documentscanner.GmsDocumentScanning;
import com.google.mlkit.vision.documentscanner.GmsDocumentScanningResult;
import com.google.mlkit.vision.text.Text;
import com.google.mlkit.vision.text.TextRecognition;
import com.google.mlkit.vision.text.TextRecognizer;
import com.google.mlkit.vision.text.latin.TextRecognizerOptions;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.InputStream;

/**
 * Lee el texto de una foto. El modelo viene dentro del APK: funciona sin Internet y la foto no sale del teléfono.
 * Aquí solo se obtiene texto y su posición. Decidir cuál es el total es trabajo de src/dominio/recibo.ts.
 */
@CapacitorPlugin(name = "Lector")
public class LectorPlugin extends Plugin {

    private static final int PAGINAS = 4;
    private ActivityResultLauncher<IntentSenderRequest> escaner;
    private PluginCall esperando;

    @Override
    public void load() {
        escaner = bridge.registerForActivityResult(new ActivityResultContracts.StartIntentSenderForResult(),
            r -> recibir(r.getResultCode(), r.getData()));
    }

    /** Escáner de documentos de Google Play: trabaja en el teléfono. La primera vez Google Play descarga sus piezas. */
    @PluginMethod
    public void escanear(PluginCall call) {
        if (esperando != null) {
            call.reject("El escáner ya está abierto.");
            return;
        }
        esperando = call;
        GmsDocumentScannerOptions opciones = new GmsDocumentScannerOptions.Builder()
            .setGalleryImportAllowed(true)
            .setPageLimit(PAGINAS)
            .setResultFormats(GmsDocumentScannerOptions.RESULT_FORMAT_JPEG)
            .setScannerMode(GmsDocumentScannerOptions.SCANNER_MODE_FULL)
            .build();
        try {
            GmsDocumentScanning.getClient(opciones).getStartScanIntent(getActivity())
                .addOnSuccessListener(i -> {
                    try {
                        escaner.launch(new IntentSenderRequest.Builder(i).build());
                    } catch (Exception e) {
                        fallar(e);
                    }
                })
                .addOnFailureListener(this::fallar);
        } catch (Exception e) {
            fallar(e);
        }
    }

    private void fallar(Exception e) {
        if (esperando != null) esperando.reject("El escáner no está listo en este teléfono. Usa «Tomar foto».", e);
        esperando = null;
    }

    private void recibir(int codigo, Intent datos) {
        final PluginCall call = esperando;
        esperando = null;
        if (call == null) return;
        GmsDocumentScanningResult r = codigo == Activity.RESULT_OK ? GmsDocumentScanningResult.fromActivityResultIntent(datos) : null;
        if (r == null || r.getPages() == null) {
            call.resolve(new JSObject().put("paginas", new JSArray())); // se cerró sin escanear
            return;
        }
        // Leer archivos grandes no debe congelar la pantalla.
        new Thread(() -> {
            try {
                JSArray paginas = new JSArray();
                for (GmsDocumentScanningResult.Page p : r.getPages()) paginas.put(Base64.encodeToString(bytes(p.getImageUri()), Base64.NO_WRAP));
                call.resolve(new JSObject().put("paginas", paginas));
            } catch (Exception e) {
                call.reject("No se pudo abrir lo escaneado. Prueba otra vez.", e);
            }
        }).start();
    }

    private byte[] bytes(Uri uri) throws Exception {
        try (InputStream de = getContext().getContentResolver().openInputStream(uri); ByteArrayOutputStream a = new ByteArrayOutputStream()) {
            if (de == null) throw new Exception("vacío");
            byte[] trozo = new byte[65536];
            for (int n; (n = de.read(trozo)) > 0; ) a.write(trozo, 0, n);
            return a.toByteArray();
        }
    }

    @PluginMethod
    public void leer(PluginCall call) {
        TextRecognizer lector = null;
        try {
            byte[] bytes = Base64.decode(call.getString("imagen", ""), Base64.DEFAULT);
            Bitmap foto = BitmapFactory.decodeByteArray(bytes, 0, bytes.length);
            if (foto == null) {
                call.reject("No se pudo abrir la foto.");
                return;
            }
            lector = TextRecognition.getClient(TextRecognizerOptions.DEFAULT_OPTIONS);
            final TextRecognizer abierto = lector;
            lector.process(InputImage.fromBitmap(foto, 0))
                .addOnSuccessListener(texto -> call.resolve(new JSObject().put("lineas", lineas(texto))))
                .addOnFailureListener(e -> call.reject("No se pudo leer la foto.", e))
                .addOnCompleteListener(t -> abierto.close());
        } catch (Exception e) {
            if (lector != null) lector.close();
            call.reject("No se pudo leer la foto.", e);
        } finally {
            borrarFotos();
        }
    }

    /** Cada línea con sus esquinas: arriba a la izquierda (x1, y1), arriba a la derecha (x2, y2) y abajo a la izquierda (x3, y3). */
    private static JSArray lineas(Text texto) {
        JSArray lista = new JSArray();
        for (Text.TextBlock bloque : texto.getTextBlocks()) {
            for (Text.Line linea : bloque.getLines()) {
                Point[] p = linea.getCornerPoints();
                if (p == null || p.length < 4) continue;
                lista.put(new JSObject()
                    .put("texto", linea.getText())
                    .put("x1", p[0].x).put("y1", p[0].y)
                    .put("x2", p[1].x).put("y2", p[1].y)
                    .put("x3", p[3].x).put("y3", p[3].y));
            }
        }
        return lista;
    }

    /** La cámara deja su foto en la carpeta privada de la app. Después de leerla ya no hace falta. */
    private void borrarFotos() {
        File carpeta = getContext().getExternalFilesDir(Environment.DIRECTORY_PICTURES);
        File[] fotos = carpeta == null ? null : carpeta.listFiles((d, nombre) -> nombre.startsWith("JPEG_"));
        if (fotos != null) for (File f : fotos) f.delete();
    }
}
