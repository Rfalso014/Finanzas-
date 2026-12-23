package app.finanzaspersonales.movil;

import static org.junit.Assert.*;

import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.util.ArrayList;
import java.util.List;
import org.junit.Test;

public class DescargaTest {

    private final byte[] datos = new byte[1_000_000];

    @Test
    public void cuentaHastaCienSinRepetir() throws Exception {
        List<Integer> avisos = new ArrayList<>();
        ByteArrayOutputStream salida = new ByteArrayOutputStream();
        Descarga.copiar(new ByteArrayInputStream(datos), salida, datos.length, avisos::add);
        assertEquals(datos.length, salida.size());
        assertEquals(100, (int) avisos.get(avisos.size() - 1));
        for (int i = 1; i < avisos.size(); i++) assertTrue(avisos.get(i) > avisos.get(i - 1));
    }

    @Test(expected = IOException.class)
    public void rechazaUnaDescargaCortada() throws Exception {
        Descarga.copiar(new ByteArrayInputStream(datos), new ByteArrayOutputStream(), datos.length + 1, x -> {});
    }

    @Test
    public void sinTamanoConocidoDescargaSinPorcentaje() throws Exception {
        List<Integer> avisos = new ArrayList<>();
        Descarga.copiar(new ByteArrayInputStream(datos), new ByteArrayOutputStream(), -1, avisos::add);
        assertTrue(avisos.isEmpty());
    }
}
