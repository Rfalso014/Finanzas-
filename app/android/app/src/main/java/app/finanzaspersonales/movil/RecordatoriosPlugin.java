package app.finanzaspersonales.movil;

import androidx.work.WorkManager;
import com.getcapacitor.JSArray;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import org.json.JSONException;

/** Puente: recibe de las pantallas la lista de avisos de gastos fijos. */
@CapacitorPlugin(name = "Recordatorios")
public class RecordatoriosPlugin extends Plugin {

    /** Sustituye todos los avisos programados: así un pago ya hecho o eliminado deja de avisar. */
    @PluginMethod
    public void programar(PluginCall call) {
        JSArray avisos = call.getArray("avisos", new JSArray());
        try {
            var tareas = RecordatorioDePago.tareas(avisos, System.currentTimeMillis());
            WorkManager gestor = WorkManager.getInstance(getContext());
            gestor.cancelAllWorkByTag(RecordatorioDePago.ETIQUETA);
            if (!tareas.isEmpty()) gestor.enqueue(tareas);
            call.resolve();
        } catch (JSONException e) {
            call.reject("Lista de avisos no válida", e);
        }
    }
}
