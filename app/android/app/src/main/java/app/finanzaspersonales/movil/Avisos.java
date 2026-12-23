package app.finanzaspersonales.movil;

import android.Manifest;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import androidx.core.app.NotificationCompat;
import androidx.core.app.NotificationManagerCompat;
import androidx.core.content.ContextCompat;
import androidx.core.content.pm.PackageInfoCompat;

/** Notificaciones: versión nueva y gastos fijos por vencer. */
final class Avisos {

    private static final String CANAL = "actualizaciones";
    private static final String CANAL_PAGOS = "pagos";
    private static final int ID = 1;
    private static final String AVISADA = "ultima-avisada";

    static SharedPreferences preferencias(Context c) {
        return c.getSharedPreferences("actualizaciones", Context.MODE_PRIVATE);
    }

    static long versionInstalada(Context c) {
        try {
            return PackageInfoCompat.getLongVersionCode(c.getPackageManager().getPackageInfo(c.getPackageName(), 0));
        } catch (PackageManager.NameNotFoundException e) {
            throw new IllegalStateException(e); // imposible: es esta misma app
        }
    }

    /** Hasta Android 12 no hace falta permiso; desde Android 13 sí. */
    static boolean permitidos(Context c) {
        boolean concedido = android.os.Build.VERSION.SDK_INT < 33
            || ContextCompat.checkSelfPermission(c, Manifest.permission.POST_NOTIFICATIONS) == PackageManager.PERMISSION_GRANTED;
        return concedido && NotificationManagerCompat.from(c).areNotificationsEnabled();
    }

    /** Avisa una sola vez por versión, para no molestar cada día con lo mismo. */
    static void notificar(Context c, Version v) {
        if (!v.esMasNuevaQue(versionInstalada(c)) || !permitidos(c)) return;
        if (preferencias(c).getLong(AVISADA, 0) >= v.codigo) return;

        NotificationManager gestor = c.getSystemService(NotificationManager.class);
        gestor.createNotificationChannel(new NotificationChannel(CANAL, "Actualizaciones", NotificationManager.IMPORTANCE_DEFAULT));

        // Abre la app: allí aparece el botón Actualizar.
        PendingIntent alTocar = abrirApp(c, 0);
        String texto = (v.novedades + " Toca para actualizar.").trim();
        gestor.notify(ID, new NotificationCompat.Builder(c, CANAL)
            .setSmallIcon(R.drawable.ic_aviso)
            .setColor(0xFF0B6B49)
            .setContentTitle("Finanzas " + v.nombre + " está disponible")
            .setContentText(texto)
            .setStyle(new NotificationCompat.BigTextStyle().bigText(texto))
            .setContentIntent(alTocar)
            .setAutoCancel(true)
            .build());
        preferencias(c).edit().putLong(AVISADA, v.codigo).apply();
    }

    /** Confirma que la actualización terminó. Usa el mismo número que el aviso de versión nueva, así que lo reemplaza. */
    static void notificarActualizada(Context c) {
        if (!permitidos(c)) return;
        NotificationManager gestor = c.getSystemService(NotificationManager.class);
        gestor.createNotificationChannel(new NotificationChannel(CANAL, "Actualizaciones", NotificationManager.IMPORTANCE_DEFAULT));
        gestor.notify(ID, new NotificationCompat.Builder(c, CANAL)
            .setSmallIcon(R.drawable.ic_aviso)
            .setColor(0xFF0B6B49)
            .setContentTitle("Finanzas se actualizó")
            .setContentText("Tus datos siguen ahí. Toca para abrirla.")
            .setContentIntent(abrirApp(c, 0))
            .setAutoCancel(true)
            .build());
    }

    private static PendingIntent abrirApp(Context c, int numero) {
        Intent abrir = c.getPackageManager().getLaunchIntentForPackage(c.getPackageName());
        return PendingIntent.getActivity(c, numero, abrir, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    /** Al tocarlo se abre la app. En la pantalla bloqueada, Android respeta si el usuario oculta el contenido. */
    static void notificarPago(Context c, int id, String titulo, String texto) {
        if (!permitidos(c)) return;
        NotificationManager gestor = c.getSystemService(NotificationManager.class);
        gestor.createNotificationChannel(new NotificationChannel(CANAL_PAGOS, "Gastos fijos", NotificationManager.IMPORTANCE_DEFAULT));

        PendingIntent alTocar = abrirApp(c, 1);
        gestor.notify(id, new NotificationCompat.Builder(c, CANAL_PAGOS)
            .setSmallIcon(R.drawable.ic_aviso)
            .setColor(0xFF0B6B49)
            .setContentTitle(titulo)
            .setContentText(texto)
            .setVisibility(NotificationCompat.VISIBILITY_PRIVATE)
            .setContentIntent(alTocar)
            .setAutoCancel(true)
            .build());
    }

    private Avisos() {}
}
