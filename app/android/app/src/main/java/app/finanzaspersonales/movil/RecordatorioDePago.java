package app.finanzaspersonales.movil;

import android.content.Context;
import androidx.annotation.NonNull;
import androidx.work.Data;
import androidx.work.OneTimeWorkRequest;
import androidx.work.WorkRequest;
import androidx.work.Worker;
import androidx.work.WorkerParameters;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.TimeUnit;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/**
 * Un aviso de gasto fijo. Android guarda la tarea: sobrevive a cerrar la app y a reiniciar el teléfono.
 * La hora es aproximada, porque Android agrupa tareas para ahorrar batería.
 */
public class RecordatorioDePago extends Worker {

    static final String ETIQUETA = "recordatorio-de-pago";

    public RecordatorioDePago(@NonNull Context c, @NonNull WorkerParameters p) {
        super(c, p);
    }

    @NonNull
    @Override
    public Result doWork() {
        String titulo = getInputData().getString("titulo");
        // Un número propio por aviso: dos pagos del mismo día no se tapan entre sí.
        Avisos.notificarPago(getApplicationContext(), getId().hashCode() | 2, titulo, getInputData().getString("texto"));
        return Result.success();
    }

    /** Convierte la lista en tareas. Los avisos cuya hora ya pasó se ignoran. */
    static List<WorkRequest> tareas(JSONArray avisos, long ahora) throws JSONException {
        List<WorkRequest> lista = new ArrayList<>();
        for (int i = 0; i < avisos.length(); i++) {
            JSONObject a = avisos.getJSONObject(i);
            long espera = a.getLong("momento") - ahora;
            if (espera <= 0) continue;
            lista.add(new OneTimeWorkRequest.Builder(RecordatorioDePago.class)
                .setInitialDelay(espera, TimeUnit.MILLISECONDS)
                .setInputData(new Data.Builder().putString("titulo", a.getString("titulo")).putString("texto", a.getString("texto")).build())
                .addTag(ETIQUETA)
                .build());
        }
        return lista;
    }
}
