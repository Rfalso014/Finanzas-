package app.finanzaspersonales.movil;

import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.Point;
import android.os.Environment;
import android.util.Base64;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.google.mlkit.vision.common.InputImage;
import com.google.mlkit.vision.text.Text;
import com.google.mlkit.vision.text.TextRecognition;
import com.google.mlkit.vision.text.TextRecognizer;
import com.google.mlkit.vision.text.latin.TextRecognizerOptions;
import java.io.File;

/**
 * Lee el texto de una foto. El modelo viene dentro del APK: funciona sin Internet y la foto no sale del teléfono.
 * Aquí solo se obtiene texto y su posición. Decidir cuál es el total es trabajo de src/dominio/recibo.ts.
 */
@CapacitorPlugin(name = "Lector")
public class LectorPlugin extends Plugin {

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
