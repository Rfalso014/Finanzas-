# Versión 1.2: secciones de color y funciones nuevas

## Dónde está cada cosa

| Qué | Dónde |
|---|---|
| Colores de cada sección, claro y oscuro | `app/src/tema/tema.css` (`data-seccion`) |
| Cabecera de color y cifra grande | `app/src/componentes/Cabecera.tsx` |
| Color de cada categoría | `app/src/componentes/colores.ts` |
| Botón +, con teclado propio | `app/src/hojas/HojaAgregar.tsx`, `app/src/componentes/Teclado.tsx` |
| Cálculos de pagos, deudas y «¿Me alcanza?» | `app/src/dominio/plan.ts` |
| Guardar pagos fijos y deudas | `app/src/datos/pagos.ts`, `app/src/datos/deudas.ts` |
| Avisos de pagos en Android | `app/src/nativo/recordatorios.ts` → `RecordatoriosPlugin.java` → `RecordatorioDePago.java` |

## Reglas de las cuentas

- **Puedes gastar** = dinero disponible − pagos fijos sin pagar de este mes.
- «Pagado» no se guarda: se mira si existe el gasto de ese pago y ese mes. Si eliminas el gasto, vuelve a estar pendiente.
- Un pago fijo solo cuenta en su mes. Si no lo marcas, el mes siguiente ya no aparece el anterior.
- Los préstamos y abonos (`tipo: 'deuda'`) cambian el dinero, pero no son ingreso, gasto ni ahorro.
- La base pasó a `version(2)`: solo añade las tablas `pagos` y `deudas`. Las copias anteriores se restauran igual.

## Avisos de pagos

Uno el día antes y otro el mismo día, sobre las 9 a. m. Android puede retrasarlos para ahorrar batería. Se programan
para tres meses cada vez que abres la app. Con PIN o montos ocultos, la notificación no enseña cifras.
Se apagan en Configuración → Recordar pagos fijos.
