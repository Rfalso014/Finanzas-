package app.finanzaspersonales.movil;

import android.content.Context;
import androidx.annotation.NonNull;
import androidx.work.Constraints;
import androidx.work.ExistingPeriodicWorkPolicy;
import androidx.work.NetworkType;
import androidx.work.PeriodicWorkRequest;
import androidx.work.WorkManager;
import androidx.work.Worker;
import androidx.work.WorkerParameters;
import java.io.IOException;
import java.util.concurrent.TimeUnit;
import org.json.JSONException;

/** Tarea que Android ejecuta cada 12 horas aproximadamente, aunque la app esté cerrada. */
public class RevisorDeVersiones extends Worker {

    public RevisorDeVersiones(@NonNull Context c, @NonNull WorkerParameters p) {
        super(c, p);
    }

    @NonNull
    @Override
    public Result doWork() {
        try {
            Avisos.notificar(getApplicationContext(), Version.consultar());
            return Result.success();
        } catch (IOException e) {
            return Result.retry(); // sin conexión o GitHub caído: Android lo intenta más tarde
        } catch (JSONException e) {
            return Result.failure(); // archivo mal escrito: esperar a la próxima revisión
        }
    }

    /** KEEP: si ya estaba programada, no la reinicia cada vez que abres la app. */
    static void programar(Context c) {
        PeriodicWorkRequest tarea = new PeriodicWorkRequest.Builder(RevisorDeVersiones.class, 12, TimeUnit.HOURS)
            .setConstraints(new Constraints.Builder().setRequiredNetworkType(NetworkType.CONNECTED).build())
            .build();
        WorkManager.getInstance(c).enqueueUniquePeriodicWork("revisar-version", ExistingPeriodicWorkPolicy.KEEP, tarea);
    }
}
