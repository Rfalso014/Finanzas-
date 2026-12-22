# Evaluación técnica del proyecto

Fecha: 22 de diciembre de 2026. Fase actual: diseño y arquitectura, todavía sin código.

**Decisión del 22 de diciembre de 2026:** la aplicación del teléfono será una PWA, no una app nativa. No requiere Android Studio ni emulador y se instala desde un enlace.

Diseño de las pantallas: https://claude.ai/artifact/JnXkJqmoysReh72s8PN28H

## Veredicto

La idea es viable y la separación entre el teléfono y Windows es correcta. La parte difícil no es la interfaz: es que las cuentas cuadren siempre y que el OCR lea bien facturas reales. Por eso el plan construye primero la contabilidad y prueba el OCR temprano, antes de invertir en la conexión.

## 1. Arquitectura general

```
Windows                                    Teléfono (PWA)
Factura -> texto/OCR -> revisión           Pantallas (React)
              |                                 |
       código QR en pantalla  ---cámara---> Casos de uso (reglas contables)
       (o archivo JSON)                         |
                                           Repositorios -> IndexedDB
```

- El teléfono es el único dueño del dinero: ingresos, gastos, presupuestos y metas.
- Windows solo produce un borrador de factura. No conoce saldos.
- Las reglas contables son TypeScript puro, sin depender de React ni de la base. Así se prueban en segundos.

### Carpetas

```
finanzas personales/
  docs/                    decisiones
  contrato/                esquema JSON y facturas de ejemplo para ambos programas
  app/
    public/                iconos y manifiesto de la PWA
    src/
      dominio/             reglas contables (TypeScript puro)
      datos/               base de datos, repositorios, copias de seguridad
      pantallas/           inicio, movimientos, ahorros, estadisticas, ajustes, facturas
      componentes/         barra de navegación, hojas, botones, gráficos
      tema/                colores, letras y tema oscuro
    tests/
  windows/
    LectorFacturas.App/    ventana (WPF)
    LectorFacturas.Core/   lectura, interpretación y validación
    LectorFacturas.Tests/
```

## 2. Tecnologías

### Teléfono

| Pieza | Elección | Para qué |
|---|---|---|
| Lenguaje | TypeScript | Detecta errores de tipos antes de ejecutar |
| Interfaz | React | Divide la pantalla en componentes reutilizables |
| Construcción | Vite | Servidor de desarrollo rápido y versión final optimizada |
| PWA | vite-plugin-pwa | Instalación y uso sin conexión |
| Datos | IndexedDB con Dexie | Guarda en el teléfono, con transacciones y avisos cuando algo cambia |
| Navegación | React Router | Rutas y botón atrás |
| Validación | Zod | Rechaza facturas o copias con formato incorrecto |
| Lectura de QR | BarcodeDetector del navegador, con una librería de respaldo | No todos los navegadores traen lector propio |
| Pruebas | Vitest y Playwright | Contabilidad y recorridos completos |
| Gráficos | SVG propio | Los del diseño son simples; evitamos una librería |

### Windows

| Pieza | Elección | Para qué |
|---|---|---|
| Lenguaje e interfaz | C# con .NET 10 y WPF | Nativo, maduro y con mucha documentación |
| PDF digital | PdfPig | Muchos PDF ya contienen texto: se lee directo, sin errores de OCR |
| OCR | Una interfaz `IMotorOcr` con motor intercambiable | Permite comparar motores sin reescribir el programa |
| Código QR | QRCoder | Dibuja la factura como código |

**Motor de OCR.** Las comparaciones públicas que encontré favorecen a PaddleOCR sobre Tesseract en recibos y facturas, aunque es más lento y más difícil de instalar en .NET. Una de ellas es de un vendedor, y ninguna usa facturas en español. No es base suficiente para decidir: probaremos los motores con 20 o 30 facturas tuyas y elegiremos con ese resultado.

## 3. Conexión entre Windows y el teléfono

| Alternativa | A favor | En contra | Decisión |
|---|---|---|---|
| **Código QR en pantalla** | Sin red, sin vincular y sin certificados | Una factura larga necesita varios códigos | **Principal** |
| Archivo JSON | Sin límite de tamaño | Hay que pasarlo a mano | **Respaldo** |
| Wi-Fi local | Automático | El navegador rechaza el certificado propio de la PC | No |
| Nube | Funciona a distancia | Expone datos financieros a terceros | No |

### Cómo funciona

1. En Windows revisas la factura. Si las líneas no suman el total, no se puede continuar.
2. Windows comprime el JSON y lo muestra como QR.
3. En el teléfono pulsas **+**, eliges «Factura de la PC» y apuntas la cámara.
4. La app comprueba formato, suma y que esa factura no exista ya.
5. Queda como borrador. No toca el balance hasta que la conviertas en gastos.

**Límite de tamaño.** Un QR admite como máximo unos 2,900 bytes, y los muy densos se leen mal. Las facturas largas se dividirán en varios códigos numerados. El tamaño cómodo por código lo mediremos con tu teléfono.

**Seguridad.** El QR solo contiene esa factura y solo existe mientras está en pantalla. Quien pueda fotografiar la pantalla podría leerlo, igual que podría leer la factura.

### Contrato JSON (borrador)

```json
{
  "version": 1,
  "id": "uuid-de-la-factura",
  "comercio": "Supermercado de ejemplo",
  "fecha": "2026-12-22",
  "ncf": "B0200000000",
  "moneda": "DOP",
  "lineas": [
    { "descripcion": "Detergente", "cantidad": "2", "precioCentavos": 24500, "impuestoCentavos": 8820, "totalCentavos": 57820 }
  ],
  "impuestoCentavos": 20700,
  "totalCentavos": 213400
}
```

El ejemplo muestra una sola línea. En una factura real, la suma de líneas debe coincidir con el total.

## 4. Base de datos

### Tres decisiones que evitan casi todos los errores contables

1. **El balance no se guarda, se calcula** sumando movimientos. Si editas o eliminas un gasto, el balance queda bien porque nunca hubo un número aparte que corregir.
2. **Una meta de ahorro es una cuenta.** Ahorrar es una transferencia de «Principal» a la meta. Por eso no puede contarse como ingreso ni como gasto.
3. **El dinero se guarda en centavos enteros.** Los decimales de punto flotante producen errores: `0.1 + 0.2` no da exactamente `0.3`.

### Tablas

| Tabla | Contenido principal |
|---|---|
| `cuentas` | nombre, tipo (disponible o meta), saldo inicial |
| `movimientos` | tipo (ingreso, gasto, transferencia), monto, fecha, cuenta origen, cuenta destino, categoría, tipo de gasto, método de pago, notas, fecha de eliminación |
| `categorias` | nombre, tipo, icono |
| `reglas_recurrentes` | monto, frecuencia, próxima fecha |
| `ingresos_esperados` | regla, fecha, estado (pendiente, recibido, omitido), movimiento creado |
| `metas` | cuenta, objetivo, fecha límite, descripción, imagen |
| `presupuestos` | categoría (vacía significa general), límite, mes de inicio |
| `alertas_enviadas` | presupuesto, mes, porcentaje |
| `facturas` y `factura_lineas` | borrador recibido y su estado |
| `historial` | qué cambió, valor anterior, valor nuevo, fecha |

### Protecciones dentro de la base

- `ingresos_esperados`: combinación única de regla y fecha. Un salario no puede generarse dos veces.
- `facturas`: identificador único. Una factura no puede importarse dos veces.
- `alertas_enviadas`: combinación única de presupuesto, mes y porcentaje. No repite el mismo aviso.
- Cada cambio y su registro en `historial` van en una sola transacción: se guardan los dos o ninguno.
- Eliminar marca el movimiento como eliminado. Deja de contar, pero el historial se conserva.

### Fórmula

```
Disponible = saldo inicial + ingresos recibidos - gastos - aportes a metas + retiros de metas
```

Con los datos del prototipo: 8,000 + 46,000 - 24,325 - 9,200 = **20,475**.

## 5. Orden de desarrollo

> **Estado (22 de diciembre de 2026):** fases 0 a 7 terminadas, y también la parte del teléfono de la fase 9. Falta la fase 8. El contrato JSON definitivo está en [03-fases-1-a-7-y-9.md](03-fases-1-a-7-y-9.md).

| Fase | Resultado | Se aprueba cuando |
|---|---|---|
| 0. Preparación | Proyecto que abre, con tema, barra curva e instalación | Se instala y abre sin conexión |
| 1. Contabilidad | Reglas y base de datos, sin pantallas finales | Las pruebas de crear, editar, eliminar y transferir cuadran |
| 2. Gastos e ingresos ocasionales | Registrar, editar, eliminar, filtrar, Inicio y copia de seguridad | Puedes usarla a diario y restaurar una copia |
| 3. Ingresos recurrentes | Pendientes y confirmación | Nada se suma antes de recibirlo |
| 4. Presupuestos y alertas | Límites y avisos | Cada aviso aparece una sola vez |
| 5. Metas de ahorro | Aportar y retirar | Un retiro no aparece como ingreso |
| 6. Estadísticas | Gráficos y observaciones | Cada frase se verifica con sus datos |
| 7. Seguridad | Bloqueo y cifrado | La app no abre sin tu huella o PIN |
| 8. Lector Windows | OCR, revisión y exportación JSON | Lee tu grupo de facturas de prueba |
| 9. Conexión | QR y lectura con cámara | Leer dos veces el mismo código no duplica nada |

La copia de seguridad se adelanta a la fase 2 porque en una PWA es más fácil perder los datos. En paralelo a la fase 2 conviene una prueba corta de OCR con facturas reales: es el mayor riesgo del proyecto.

## 6. Riesgos

| Riesgo | Cómo lo evitamos |
|---|---|
| Borrar los datos del navegador borra tus finanzas | Copia de seguridad desde la fase 2 y recordatorio para hacerla |
| El navegador elimina datos por falta de espacio | Pedimos almacenamiento persistente. Instalar la app ayuda a que lo conceda, pero no lo garantiza |
| No hay recordatorios fiables con la app cerrada | Los pendientes aparecen al abrir. Las alertas de gasto no se afectan: surgen al registrar |
| El bloqueo con huella no cifra por sí solo | Es una barrera de acceso. El cifrado de datos se decide en la fase 7. Las copias irán cifradas con contraseña |
| El OCR confunde números | Las líneas deben sumar el total, y siempre hay revisión humana |
| Cada comercio imprime distinto | Primero comercio, fecha y total; después el detalle. Las líneas se corrigen a mano |
| Doble conteo | Identificadores únicos en la base, no solo comprobaciones en pantalla |
| Comparar un mes incompleto con uno completo | Se comparan los mismos días de ambos meses |
| Pocos datos | Sin un mes anterior no se muestran comparaciones |
| Una actualización daña los datos | Migraciones de Dexie probadas con datos de ejemplo |

**Publicación.** Para instalarse en el teléfono, la PWA necesita una dirección HTTPS. Ahí estará solo el código, nunca tus datos. Las primeras fases se prueban en la PC, sin publicar nada.

## Ambigüedades por resolver

1. **Tarjeta de crédito.** Al pagar con ella, el dinero no sale ese día. Propuesta: en la primera versión, todo gasto descuenta de inmediato; las tarjetas como cuenta con deuda vendrían después. El modelo de cuentas ya lo permite.
2. **Varias cuentas (banco, efectivo).** Propuesta: la base las admite desde el inicio, pero la interfaz muestra una sola.
3. **Ingresos recurrentes.** Propuesta: al llegar la fecha la app pregunta y tú confirmas. Sumarlos solos mostraría dinero que quizá no ha llegado.
4. **Cambio de moneda.** Propuesta: cambia el símbolo, no convierte montos.
5. **Dinero sobrante del mes.** Propuesta: pasa al mes siguiente como saldo.

## 📚 Glosario de Aprendizaje

**PWA.** Una página web que se instala y se abre como app. *Ejemplo:* la añades a la pantalla de inicio desde Chrome. *Analogía:* un local dentro de un centro comercial: funciona bien, pero sigue las reglas del edificio.

**Service worker.** Un programa que guarda la app en el teléfono para abrirla sin Internet. *Ejemplo:* registras un gasto en modo avión. *Analogía:* un almacén en casa para no ir a la tienda cada vez.

**IndexedDB.** La base de datos que trae el navegador. *Ejemplo:* ahí se guardan tus movimientos. *Analogía:* un archivador dentro del navegador, con un cajón para cada sitio.

**Componente.** Una pieza de pantalla reutilizable. *Ejemplo:* la fila de un movimiento se usa en Inicio y en Movimientos. *Analogía:* una pieza de Lego.

**Consulta reactiva.** Una consulta que se repite sola cuando el dato cambia. *Ejemplo:* guardas un gasto y el balance de Inicio cambia solo. *Analogía:* suscribirte a un periódico en vez de ir cada día a preguntar si salió.

**Transacción.** Varios cambios que se guardan todos o ninguno. *Ejemplo:* el gasto y su línea en el historial. *Analogía:* un intercambio de mano a mano: o ambos entregan, o nadie entrega.

**Dato derivado.** Un valor que se calcula en lugar de guardarse. *Ejemplo:* el disponible. *Analogía:* contar los billetes de la cartera en vez de confiar en un papel con el total.

**Idempotencia.** Repetir una operación no cambia el resultado. *Ejemplo:* recibir dos veces la misma factura crea un solo borrador. *Analogía:* pulsar dos veces el botón del ascensor no trae dos ascensores.

**OCR.** Convertir la imagen de un texto en texto editable. *Ejemplo:* la foto de un recibo se vuelve una lista de productos. *Analogía:* alguien que transcribe una carta manchada: casi siempre acierta, pero conviene revisar.

**Código QR.** Texto dibujado como cuadros. *Ejemplo:* la factura completa viaja de la pantalla a la cámara. *Analogía:* enseñar una nota a través de una ventana: nadie más tiene que llevarla.

**Migración.** Pasos para cambiar la estructura de la base sin perder datos. *Ejemplo:* añadir la columna «notas». *Analogía:* remodelar la casa con los muebles dentro.

## Fuentes

- [Almacenamiento persistente](https://web.dev/articles/persistent-storage)
- [Datos sin conexión en una PWA](https://web.dev/learn/pwa/offline-data)
- [BarcodeDetector](https://developer.mozilla.org/en-US/docs/Web/API/BarcodeDetector)
- [Tesseract y PaddleOCR en recibos](https://imagetotable.ai/references/tesseract-vs-paddleocr-receipt-benchmark)
- [PaddleOCR y Tesseract en facturas](https://www.hivenet.com/post/paddleocr-vs-tesseract-invoice-ocr)
- [Librerías de OCR para .NET](https://hackernoon.com/c-ocr-libraries-the-definitive-net-comparison-for-2026)
