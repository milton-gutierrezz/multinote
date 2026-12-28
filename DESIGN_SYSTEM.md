# Sistema de diseño de Multinote

La app es una mesa de taller: papeles pastel sobre grafito y pizarra de noche, y sobre hueso y papel cálido de día, con una barra lateral callada. Los papeles ponen el color; la interfaz, el orden. Si un elemento nuevo no tiene un equivalente físico en esa mesa, probablemente debe ser discreto.

## Elevación

Los tokens están en `src/styles/tokens.css`. De atrás hacia delante:

| Token | Uso |
| --- | --- |
| `--strip` | Tira de pestañas |
| `--window` | Barra lateral, cabeceras, Índice y pestaña activa |
| `--well` | Huecos: campos de texto |
| `--page` | Tablero, pizarra y mesa del editor |
| `--surface` | Piezas apoyadas: botones |
| `--raised` | Lo que flota: menús, diálogos, avisos |
| `--hover` | Estado al pasar el puntero sobre `--raised` |

Reglas:
- Nunca `#000000` ni `#FFFFFF` como superficie o texto.
- El cristal (`--glass` con `backdrop-filter`) se reserva a lo que flota: barra superior, barra de formato, menús, diálogos, explorador, avisos y portada. Miniaturas y hoja son siempre sólidas.
- `--edge` dibuja el grosor: una línea de 1 px más clara arriba que abajo. Va en todo papel y en toda pieza flotante.
- Con `prefers-reduced-transparency` o `prefers-contrast: more`, el cristal pasa a ser opaco.
- El acento (`--accent`) es arena de noche y azul pizarra de día. Señala acción y selección, no decora. El foco usa `--focus-color`.
- La sombra indica altura: `--shadow-1` apoyado, `--shadow-2` levantado, `--shadow-3` flotando.

- `--grain` es el grano del papel, un ruido SVG apenas visible. Solo en mesas y en la hoja lisa del editor: no en miniaturas ni en capturas.

## Marca

- `Logo` tiene tres variantes: `full` (nota completa, tablero vacío), `compact` (barra lateral) y `mark` (inicial, barra estrecha e icono de la app).
- Sus colores son los del papel y la tinta, iguales en ambos temas.
- El icono sale de `src-tauri/assets/app-icon.svg` con `npm run tauri icon src-tauri/assets/app-icon.svg`.

## Navegación

- La tira de pestañas está siempre encima de la vista. La activa comparte color con la cabecera; las fijadas van delante y no se cierran con el teclado ni con el botón central: un aviso ofrece "Cerrarla".
- A la izquierda, el botón del explorador abre un cajón superpuesto. Nunca empuja el lienzo.
- El manual (`ManualPanel`) flota sin bloquear: no toma el foco al abrirlo con el puntero, se aparta arrastrando su cabecera y deja libre la barra de herramientas.
- El Índice es el único lateral de un cuaderno. Una nota suelta no tiene lateral.

## Tipografía

| Familia | Dónde |
| --- | --- |
| Poppins 400, 500, 600 | Toda la interfaz y las notas "Sans" |
| Literata | Solo dentro de notas "Serif" y la comilla de las citas destacadas |
| Shantell Sans | Solo dentro de notas "A mano" |
| Consolas o la mono del sistema | Notas "Mono" y código |

- Título de página: 34 a 54 px, peso 600, interletrado -0,045 em. Es el único texto grande de la pantalla.
- Interfaz: 13 px. Ayuda y metadatos: 12 px. Mínimo: 11 px, y 10 px solo en contadores.
- Los tamaños se escriben en `rem`: el ajuste "Tamaño del texto" cambia la raíz a 112,5 % o 125 %, y el tablero recalcula sus alturas.
- Sin mayúsculas sostenidas. Los rótulos van en minúscula normal.

## Papel

Una nota es un `NoteStyle` (`src/core/note.ts`). `paperProps()` lo convierte en clases y variables CSS, y lo usan por igual la miniatura, el bloc, la hoja y las muestras.

| Propiedad | Opciones |
| --- | --- |
| Paleta | `--paper`, `--paper-accent`, `--paper-text`; 10 combinaciones en `src/core/palette.ts` |
| Letra | sans, serif, hand, mono |
| Papel | solid, lines, grid, dots, aged |
| Encabezado | band, label, margin, none |
| Acabado | plain, fold, tape, clip, holes |
| Adaptar al tema | Ajusta el papel en OKLCH conservando el tono: de noche baja su luz, de día acerca al hueso los papeles oscuros |

- Las tintas y resaltados se guardan como `var(--ink-*)` y `var(--mark-*)`, nunca como hexadecimal. Así siguen siendo legibles al cambiar de tema.
- `--behind` es el color que se ve a través de dobleces y perforaciones. Cada contenedor nuevo debe fijarlo.
- La trama va más tenue en la miniatura que en la hoja.

Para añadir una opción de papel: el tipo en `note.ts`, la validación en `normalize.ts`, el mando en `StyleControls.tsx` y el CSS en `paper.css`, `board.css` y `editor.css`.

## Capas de una nota

- El texto es una capa más. Trazos y pegatinas van por encima o por debajo; el papel, siempre al fondo.
- Lápiz: línea opaca. Pincel: tinta translúcida con dos pasadas desplazadas y vetas de cerdas (`BRISTLES`). Borrador: quita trazos enteros y nunca toca el texto ni las pegatinas.
- Las pegatinas son SVG propios con borde de papel (`StickerArt.tsx`). Se añaden en `LAYER_STICKERS`, con su categoría. Los sellos son tinta sin borde: en el selector llevan papel debajo.
- El lienzo mide 864 unidades de ancho y se ajusta a la hoja: en pantallas estrechas el dibujo encoge, pero el texto cambia de renglón, así que un trazo pegado a una palabra puede separarse de ella.
- El panel y la barra de la capa elegida nombran seis acciones: Traer al frente, Enviar al fondo, Subir capa, Bajar capa, Encima del texto y Debajo del texto. Salen de `LAYER_MOVES`.

## Grupos

- **Cuaderno:** una página a la vista y el borde de las siguientes detrás. Flechas para pasar página.
- **Pizarra:** notas que se mueven y se conectan con trazos discontinuos. De atrás hacia delante: marcos, conexiones, textos y notas. Todo se puede hacer con el teclado.
- **Mapa:** resumen de una pizarra en SVG, con papeles, conexiones, marcos y textos como bloques. Sin texto legible ni eventos propios, salvo ir a un punto.
- **Solo lectura:** una nota o un grupo con candado muestra una franja con "Permitir cambios". Los controles que no se pueden usar se desactivan o se ocultan; nunca fallan en silencio.
- En el tablero, un grupo se reconoce por los papeles que asoman por arriba y por su contenido: el Índice numerado de un cuaderno o el Mapa de una pizarra.

## Exportar

- La captura es la hoja tal como se ve, sin marco ni controles de la app, al doble de resolución. En un cuaderno es la página visible; en una pizarra, el lienzo completo. Pesa 15 MB como mucho.
- El pliego usa A4 y corta entre bloques. La trama y las perforaciones continúan de una página a otra.
- El de un cuaderno lleva portada con índice, y el de una pizarra empieza por el lienzo. Las páginas van numeradas y con marcadores.

## Densidad de las miniaturas

- **Estudio:** blocs de plantillas, adornos y tramas a la vista.
- **Limpio:** miniaturas compactas sin adornos ni tramas, para listas largas. El estilo de cada nota no se modifica.
- Los adornos se anclan al borde o al centro del papel con medidas propias, nunca en porcentaje de la ventana. Las perforaciones usan `background-repeat: round` para no cortarse.

## Movimiento

| Momento | Qué ocurre | Duración |
| --- | --- | --- |
| Arrancar | Los papelitos caen en cascada, aparece el cristal con el rótulo y todo se disuelve. Un clic o una tecla la omiten | 5 s (4,3 s y 700 ms de disolución), o lo que tarde la carga si es más |
| Marcar una tarea | El tachado se traza de izquierda a derecha y avanza la barra | 300 ms |
| Abrir el explorador | El cajón entra desde la izquierda | 240 ms |
| Abrir o cerrar nota | La miniatura se convierte en la hoja (View Transitions) | 380 ms |
| Entrar en una sección | Las primeras 16 miniaturas entran con 32 ms de diferencia | 420 ms |
| Archivar, tirar, restaurar | La miniatura viaja hasta su separador, que responde | 340 ms |
| Fijar, filtrar, ordenar | Las miniaturas se deslizan a su nuevo sitio | 360 ms |
| Pasar el puntero | La nota se eleva 2 px y se despega apenas | 280 ms |
| Pulsar | Compresión al 99 % | 90 ms |
| Fijar, duplicar, copiar | Un pulso único al 101,8 % | 300 ms |
| Abrir un menú | Escala desde el 96 %, con origen en su botón | 150 ms |
| Cerrar un menú o diálogo | Se desvanece una copia inerte | 130 ms |
| Guardar | El círculo gira y el visto se dibuja | 320 ms |

- Solo se animan `transform` y `opacity`, salvo sombra y radio en la miniatura bajo el puntero y el trazo del tachado.
- El movimiento responde a una acción. No hay animaciones en bucle, excepto el indicador mientras se guarda.
- Con `prefers-reduced-motion` todo es inmediato. En JavaScript se comprueba con `prefersReducedMotion()`.
- La entrada escalonada no se repite al volver del editor.

## Accesibilidad

- Contraste mínimo WCAG AA (4,5:1). Medido en ambos temas sobre las 10 paletas: texto 8,1 o más, tintas y resaltados 4,66 o más, y 4,76 o más en la interfaz. El acento del papel llega a 3,6: vale para iconos y líneas, no para texto.
- Una tarea hecha se atenúa al 80 %: con menos, no llega a 4,5:1 en algunas paletas.
- Un estilo propio con poco contraste muestra un aviso y el botón "Corregir". El taller lo mide en claro y en oscuro.
- Todo control de solo icono lleva `aria-label` y `data-tip`. El atajo va entre paréntesis: `"Negrita (Ctrl+B)"`.
- El foco es un doble anillo (`--focus`), igual en toda la app. En una miniatura rodea la nota completa.
- Una pegatina elegida se mueve con las flechas, cambia de tamaño con más y menos, gira con coma y punto, y cambia de capa con RePág y AvPág.
- El tablero es una sola parada de Tab. Las flechas, Inicio y Fin mueven entre miniaturas; Intro abre.
- La tira de pestañas es otra parada: flechas para recorrerla y Supr para cerrar.
- Un menú abierto con el teclado recibe el foco; Esc lo cierra y lo devuelve a su botón.
- Los diálogos usan `<dialog>`, que se cierra con Esc, y `trapFocus` para que Tab dé la vuelta dentro. El campo inicial se marca con `data-focus`.
- `announce()` comunica a lectores de pantalla el filtrado, el guardado y el fijado, sin mover el foco.
- El nombre accesible de un control con texto debe incluir ese texto.

## Textos

- Español, de tú, frases cortas. El botón dice lo que pasa y el aviso lo confirma con la misma palabra: "Archivar", "Nota archivada".
- Lo reversible no pide confirmación: ofrece "Deshacer". Solo se confirma lo que no tiene vuelta atrás.
- Un error dice qué pasó y qué hacer.
