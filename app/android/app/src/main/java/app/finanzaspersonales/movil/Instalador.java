package app.finanzaspersonales.movil;

import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.pm.PackageInfo;
import android.content.pm.PackageInstaller;
import android.os.Build;
import androidx.core.content.ContextCompat;
import androidx.core.content.IntentCompat;
import androidx.core.content.pm.PackageInfoCompat;
import java.io.File;
import java.io.FileInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;

/**
 * Entrega el APK descargado a Android para que lo instale encima de esta app. Los datos se conservan.
 * Desde Android 12, una app puede actualizarse a sí misma sin preguntar. Si Android prefiere preguntar, abre su ventana.
 * La firma la comprueba Android: un APK que no sea del mismo autor se rechaza.
 */
final class Instalador {

    interface Respuesta {
        void preguntar(Intent ventana);
        void fin(int estado, String detalle);
    }

    /** Evita instalar otra app, o la misma versión que GitHub aún tuviera guardada. */
    static void comprobar(Context c, File apk) throws IOException {
        PackageInfo p = c.getPackageManager().getPackageArchiveInfo(apk.getPath(), 0);
        if (p == null || !c.getPackageName().equals(p.packageName)) throw new IOException("El archivo no es esta app");
        if (PackageInfoCompat.getLongVersionCode(p) <= Avisos.versionInstalada(c)) throw new IOException("GitHub aún no entrega la versión nueva");
    }

    static void instalar(Context c, File apk, Respuesta respuesta) throws IOException {
        PackageInstaller instalador = c.getPackageManager().getPackageInstaller();
        PackageInstaller.SessionParams datos = new PackageInstaller.SessionParams(PackageInstaller.SessionParams.MODE_FULL_INSTALL);
        datos.setAppPackageName(c.getPackageName());
        datos.setSize(apk.length());
        if (Build.VERSION.SDK_INT >= 31) datos.setRequireUserAction(PackageInstaller.SessionParams.USER_ACTION_NOT_REQUIRED);

        int id = instalador.createSession(datos);
        try (PackageInstaller.Session sesion = instalador.openSession(id)) {
            try (InputStream entrada = new FileInputStream(apk); OutputStream salida = sesion.openWrite("Finanzas.apk", 0, apk.length())) {
                Descarga.copiar(entrada, salida, apk.length(), x -> {});
                sesion.fsync(salida);
            }
            sesion.commit(escuchar(c, id, respuesta).getIntentSender());
        } catch (IOException | RuntimeException e) {
            instalador.abandonSession(id);
            throw e;
        }
    }

    /** Android contesta con un aviso interno que solo recibe esta app. */
    private static PendingIntent escuchar(Context c, int id, Respuesta respuesta) {
        String accion = c.getPackageName() + ".INSTALACION_" + id;
        ContextCompat.registerReceiver(c, new BroadcastReceiver() {
            @Override
            public void onReceive(Context x, Intent i) {
                int estado = i.getIntExtra(PackageInstaller.EXTRA_STATUS, PackageInstaller.STATUS_FAILURE);
                if (estado == PackageInstaller.STATUS_PENDING_USER_ACTION) {
                    respuesta.preguntar(IntentCompat.getParcelableExtra(i, Intent.EXTRA_INTENT, Intent.class));
                    return; // habrá otra respuesta cuando la persona decida
                }
                c.unregisterReceiver(this);
                respuesta.fin(estado, i.getStringExtra(PackageInstaller.EXTRA_STATUS_MESSAGE));
            }
        }, new IntentFilter(accion), ContextCompat.RECEIVER_NOT_EXPORTED);
        // Modificable porque Android escribe el resultado dentro.
        int modificable = Build.VERSION.SDK_INT >= 31 ? PendingIntent.FLAG_MUTABLE : 0;
        return PendingIntent.getBroadcast(c, id, new Intent(accion).setPackage(c.getPackageName()), PendingIntent.FLAG_UPDATE_CURRENT | modificable);
    }

    private Instalador() {}
}
