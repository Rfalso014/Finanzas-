package app.finanzaspersonales.movil;

import static org.junit.Assert.*;

import java.util.List;
import androidx.work.WorkRequest;
import org.json.JSONArray;
import org.json.JSONException;
import org.junit.Test;

public class RecordatorioDePagoTest {

    @Test
    public void programaSoloLosAvisosFuturos() throws Exception {
        JSONArray avisos = new JSONArray("[{\"momento\":500,\"titulo\":\"Luz\",\"texto\":\"\"},{\"momento\":4000,\"titulo\":\"Internet vence hoy\",\"texto\":\"RD$1,800\"}]");
        List<WorkRequest> tareas = RecordatorioDePago.tareas(avisos, 1000);
        assertEquals(1, tareas.size());
        WorkRequest t = tareas.get(0);
        assertEquals(3000, t.getWorkSpec().initialDelay);
        assertEquals("Internet vence hoy", t.getWorkSpec().input.getString("titulo"));
        assertTrue(t.getTags().contains(RecordatorioDePago.ETIQUETA));
    }

    @Test(expected = JSONException.class)
    public void rechazaUnAvisoIncompleto() throws Exception {
        RecordatorioDePago.tareas(new JSONArray("[{\"momento\":9}]"), 1);
    }
}
