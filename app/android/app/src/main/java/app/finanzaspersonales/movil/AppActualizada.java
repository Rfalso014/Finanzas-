package app.finanzaspersonales.movil;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

/** Al actualizarse, Android cierra la app y no le deja abrirse sola. Un aviso permite volver con un toque. */
public class AppActualizada extends BroadcastReceiver {

    @Override
    public void onReceive(Context c, Intent i) {
        if (Intent.ACTION_MY_PACKAGE_REPLACED.equals(i.getAction())) Avisos.notificarActualizada(c);
    }
}
