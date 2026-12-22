package app.finanzaspersonales.movil;

import static org.junit.Assert.*;

import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Paths;
import org.json.JSONException;
import org.junit.Test;

public class VersionTest {

    @Test
    public void soloAvisaSiEsMasNueva() throws Exception {
        Version v = Version.leer("{\"codigo\":10,\"nombre\":\"1.9\"}");
        assertTrue(v.esMasNuevaQue(9));
        assertFalse(v.esMasNuevaQue(10));
        assertFalse(v.esMasNuevaQue(11));
        assertEquals("", v.novedades);
        assertEquals("https://github.com/Rfalso014/Finanzas-/raw/main/Finanzas.apk?v=10", v.enlace());
    }

    @Test
    public void elArchivoPublicadoEsValido() throws Exception {
        String json = new String(Files.readAllBytes(Paths.get("../../../version.json")), StandardCharsets.UTF_8);
        assertTrue(Version.leer(json).codigo >= 2);
    }

    @Test(expected = JSONException.class)
    public void rechazaUnArchivoMalEscrito() throws Exception {
        Version.leer("<html>404</html>");
    }
}
