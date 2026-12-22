# Fase 0: la base de la app

Al terminar esta fase la app abre, navega, cambia de tema, se puede instalar y funciona sin conexión. Todavía no guarda dinero.

## Cómo ejecutarla

Desde la carpeta `finanzas personales`:

| Comando | Para qué |
|---|---|
| `npm --prefix app run dev` | Programar. Los cambios se ven al guardar. Abre http://localhost:5173 |
| `npm --prefix app test` | Ejecutar las pruebas |
| `npm --prefix app run build` | Revisar los tipos y crear la versión final en `app/dist` |
| `npm --prefix app run preview` | Abrir la versión final en http://localhost:4173 |

El modo sin conexión solo existe en la versión final (`build` y luego `preview`).

## Qué hace cada archivo

| Archivo (en `app/`) | Función |
|---|---|
| `index.html` | La única página. React dibuja dentro de `<div id="raiz">` |
| `vite.config.ts` | Construcción, ficha de instalación y archivos que se guardan para usar sin Internet |
| `src/main.tsx` | Arranque: aplica el tema y dibuja la app |
| `src/App.tsx` | Une cada dirección con su pantalla |
| `src/tema/tema.css` | Colores, letra y estilos compartidos |
| `src/tema/tema.ts` | Decide y recuerda el tema |
| `src/componentes/BarraNavegacion.tsx` | La barra curva con el botón + |
| `src/componentes/Hoja.tsx` | El panel que sube desde abajo |
| `src/componentes/MenuAgregar.tsx` | Las opciones del botón + |
| `src/componentes/LimiteError.tsx` | Mensaje si algo falla, en vez de una pantalla en blanco |
| `src/componentes/Icono.tsx`, `Vacio.tsx` | Iconos y mensajes sin datos |
| `src/pwa/instalacion.ts` | Botón Instalar |
| `src/pwa/AvisoVersion.tsx` | Activa el modo sin conexión y avisa de versiones nuevas |
| `src/pantallas/` | Una pantalla por archivo |
| `tests/tema.test.ts` | Pruebas del tema |

Cada `.module.css` contiene los estilos de un solo componente. Sus nombres no chocan con los de otros.

## Un error real y su lección

Al cambiar de pantalla, la app quedaba en blanco. La causa era esta línea:

```tsx
useEffect(() => window.scrollTo(0, 0), [pathname])
```

Una flecha sin llaves devuelve el resultado. En Chrome reciente `scrollTo` devuelve una promesa, y React espera que un efecto devuelva una función de limpieza o nada. Al cambiar de pantalla intentó ejecutar la promesa y falló.

```tsx
useEffect(() => {
  window.scrollTo(0, 0)
}, [pathname])
```

Las pruebas y la compilación pasaban. El fallo solo apareció al usar la app: por eso cada fase se prueba también en el navegador.

## Errores frecuentes

| Síntoma | Solución |
|---|---|
| `Port 5173 is already in use` | Ya hay una copia abierta. Ciérrala o usa la dirección que indique Vite |
| Cambias código y la versión final no cambia | Repite `build` y pulsa «Actualizar» en el aviso |
| No aparece el botón Instalar | Depende del navegador. Usa su menú, o comprueba que no esté ya instalada |
| En el teléfono no abre `localhost` | `localhost` es el propio teléfono. Hará falta publicarla con HTTPS |

## Pendiente

- `npm audit` muestra 4 avisos moderados en `glob` y `minimatch`. Son herramientas de construcción y no llegan al teléfono. La corrección automática instalaría una versión anterior del complemento de PWA, así que esperamos una actualización.
- Falta probarla instalada en un teléfono real.
