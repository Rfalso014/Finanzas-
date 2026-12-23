package app.finanzaspersonales.movil;

import android.Manifest;
import android.os.Build;
import android.os.Bundle;
import androidx.activity.EdgeToEdge;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    private static final String PREGUNTADO = "permiso-preguntado";

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        registerPlugin(ActualizacionesPlugin.class); // siempre antes de super.onCreate
        registerPlugin(RecordatoriosPlugin.class);
        registerPlugin(LectorPlugin.class);
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);
        RevisorDeVersiones.programar(this);
        pedirPermisoDeAvisos();
    }

    /** Se pregunta una sola vez. Después se cambia en Configuración. */
    private void pedirPermisoDeAvisos() {
        if (Build.VERSION.SDK_INT < 33 || Avisos.permitidos(this) || Avisos.preferencias(this).getBoolean(PREGUNTADO, false)) return;
        Avisos.preferencias(this).edit().putBoolean(PREGUNTADO, true).apply();
        requestPermissions(new String[] { Manifest.permission.POST_NOTIFICATIONS }, 1001);
    }
}
