package app.finanzaspersonales.movil;

import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.content.pm.PackageInstaller;
import android.net.Uri;
import androidx.activity.result.ActivityResult;
import android.provider.Settings;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.File;
import java.io.IOException;
import java.util.concurrent.atomic.AtomicBoolean;

/** Puente: permite que las pantallas (TypeScript) usen estas funciones de Android. */
@CapacitorPlugin(name = "Actualizaciones")
public class ActualizacionesPlugin extends Plugin {

    @PluginMethod
    public void revisar(PluginCall call) {
        new Thread(() -> {
            try {
                Version v = Version.consultar();
                call.resolve(new JSObject()
                    .put("hayNueva", v.esMasNuevaQue(Avisos.versionInstalada(getContext())))
                    .put("nombre", v.nombre)
                    .put("novedades", v.novedades)
                    .put("enlace", v.enlace()));
            } catch (Exception e) {
                call.reject("No se pudo comprobar", e);
            }
        }).start();
    }

    private final AtomicBoolean ocupado = new AtomicBoolean();

    /** Descarga la versión nueva y la instala. La primera vez, Android pide permitirlo en sus ajustes. */
    @PluginMethod
    public void actualizar(PluginCall call) {
        if (getContext().getPackageManager().canRequestPackageInstalls()) {
            descargarEInstalar(call);
            return;
        }
        Intent ajustes = new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:" + getContext().getPackageName()));
        try {
            startActivityForResult(call, ajustes, "trasElPermiso");
        } catch (ActivityNotFoundException e) {
            call.reject("Este teléfono no permite instalar desde la app.", "PERMISO");
        }
    }

    @ActivityCallback
    private void trasElPermiso(PluginCall call, ActivityResult r) {
        if (call == null) return;
        if (getContext().getPackageManager().canRequestPackageInstalls()) descargarEInstalar(call);
        else call.reject("Falta el permiso para instalar.", "PERMISO");
    }

    private void descargarEInstalar(PluginCall call) {
        if (!ocupado.compareAndSet(false, true)) {
            call.reject("Ya se está descargando.", "OCUPADO");
            return;
        }
        File apk = new File(getContext().getCacheDir(), "actualizacion.apk");
        new Thread(() -> {
            try {
                // La dirección sale de Version.java, no de la pantalla.
                Descarga.guardar(Version.consultar().enlace(), apk, p -> notifyListeners("progreso", new JSObject().put("porciento", p)));
                Instalador.comprobar(getContext(), apk);
                notifyListeners("instalando", new JSObject());
                Instalador.instalar(getContext().getApplicationContext(), apk, new Instalador.Respuesta() {
                    @Override
                    public void preguntar(Intent ventana) {
                        getActivity().startActivity(ventana);
                    }

                    @Override
                    public void fin(int estado, String detalle) {
                        // Si todo va bien, Android cierra la app y casi nunca se llega aquí.
                        terminar(apk);
                        if (estado == PackageInstaller.STATUS_SUCCESS) call.resolve();
                        else if (estado == PackageInstaller.STATUS_FAILURE_ABORTED) call.reject("Cancelaste la instalación.", "CANCELADA");
                        else if (estado == PackageInstaller.STATUS_FAILURE_STORAGE) call.reject("No hay espacio en el teléfono.", "ESPACIO");
                        else call.reject("Android no pudo instalarla.", "INSTALACION", new IOException(detalle));
                    }
                });
            } catch (Exception e) {
                terminar(apk);
                call.reject("No se pudo descargar. Revisa tu conexión.", "DESCARGA", e);
            }
        }).start();
    }

    private void terminar(File apk) {
        apk.delete();
        ocupado.set(false);
    }

    /** Plan B: abrir la descarga en el navegador. */
    @PluginMethod
    public void descargar(PluginCall call) {
        String enlace = call.getString("enlace", "");
        if (!enlace.startsWith("https://github.com/Rfalso014/Finanzas-/")) {
            call.reject("Dirección no permitida");
            return;
        }
        abrir(call, new Intent(Intent.ACTION_VIEW, Uri.parse(enlace)));
    }

    @PluginMethod
    public void avisosPermitidos(PluginCall call) {
        call.resolve(new JSObject().put("permitidos", Avisos.permitidos(getContext())));
    }

    @PluginMethod
    public void abrirAjustesDeAvisos(PluginCall call) {
        abrir(call, new Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS).putExtra(Settings.EXTRA_APP_PACKAGE, getContext().getPackageName()));
    }

    private void abrir(PluginCall call, Intent intent) {
        try {
            getActivity().startActivity(intent);
            call.resolve();
        } catch (ActivityNotFoundException e) {
            call.reject("No hay ninguna app para abrirlo", e);
        }
    }
}
