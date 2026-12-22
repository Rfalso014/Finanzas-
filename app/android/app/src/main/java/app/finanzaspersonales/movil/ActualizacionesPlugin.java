package app.finanzaspersonales.movil;

import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.net.Uri;
import android.provider.Settings;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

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
