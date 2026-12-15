# Velocidad de Vendebot Plus

## Tamaño de compilación

Medición local con Bun 1.4.5 y Vite 8.4.2 mediante `bunx vite build --bypass-lock`. Los bytes son del archivo en disco antes de comprimir, salvo donde se indica gzip.

| Salida | Antes | Después | Diferencia |
| --- | ---: | ---: | ---: |
| `built/ui.js` | 2.594.728 B | 2.595.980 B | +1.252 B (+0,05 %) |
| `built/ui.js` en gzip, según Vite | 738,63 kB | 739,04 kB | +0,41 kB |
| `built/botzcore-vendebot-plus-plugin.css` | 7.468 B | 7.468 B | 0 B |
| CSS principal incluido en `ui.js` | 61.989 B | 61.989 B | 0 B |

La mejora medida es de trabajo en ejecución. El JavaScript de Vite aumentó ligeramente. El CSS principal se incluye en `ui.js` para la raíz en sombra. La hoja CSS separada de Vite no entra en el paquete del CLI. Al recompilar en memoria con los archivos originales, coincidieron los SHA-256 de ambas hojas con los de la salida actual.

## Cambios y archivos

1. **Abrir Ajustes bajo demanda** (`src/App.svelte`, `src/pages/Ajustes.svelte`). La ventana se monta en la primera apertura y se conserva para mantener su estado y su animación de cierre. La lista de máquinas se sigue mientras la ventana está abierta. La primera consulta de indicadores espera esa lista para evitar pedirlos dos veces al montar. Ajustes consulta los proveedores al visitar su pestaña y vuelve a consultarlos si el motor se reconecta durante esa apertura. La barra sigue consultándolos al conectar.
2. **Actualizar las respuestas parciales sin volver a copiar el historial** (`src/shell/heart.svelte.ts`, `src/shell/go.svelte.ts`, `src/lib/seen.svelte.ts`). El orden de las conversaciones se conserva mientras solo cambia el texto parcial. Las listas de bots, los mensajes ya recibidos y los historiales de canal se calculan aparte de las respuestas parciales. Cada observador conserva sus propias copias. `Seeing` conserva la identidad de las filas que siguen iguales y los consumidores de `open` reaccionan al estado de la conexión.
3. **Serializar el registro de salidas con menos trabajo** (`src/shell/inbox.svelte.ts`). Se serializa la lista una vez cuando cabe. Si hay que recortar, se cuentan las entradas desde la más reciente, incluidas comas y corchetes, para conservar el mismo sufijo de registros. Se mantienen los límites existentes y la excepción de conservar la última entrada sola cuando supera 15.000 unidades UTF-16.

Este archivo, `NOTAS-CODEX.md`, es el único archivo nuevo de entrega. `built/` y `dist/` son salidas locales ignoradas por Git.

## Verificación local

- Se ejecutaron `bunx svelte-check --tsconfig ./tsconfig.json` y `bunx vite build --bypass-lock` después de cada mejora. La verificación final de Svelte revisó 2.043 archivos con cero errores y cero advertencias. No hubo cambios en Rust.
- Con 100 conversaciones y 25 actualizaciones parciales simuladas, las reconstrucciones de historial de canal pasaron de 2.500 a 0, las lecturas de la lista de bots de 25 a 0 y las consultas de proveedores de 25 a 0 durante esas actualizaciones. La comparación usó el código original de Git y el editado con el mismo simulador. También se comprobó la llegada del texto parcial y del mensaje final, el orden al llegar un mensaje, una sesión eliminada, la reconexión y la desuscripción.
- Con datos simulados, las consultas de Ajustes se difirieron hasta que llegó la lista de máquinas o se visitó Proveedores, según el caso. También se comprobó la primera visita, el cambio de pestaña, la reapertura y la reconexión. La prueba ejercitó los efectos de Svelte con un kit simulado.
- Con almacenamiento simulado, el registro conservó exactamente el JSON anterior para casos con escapes, Unicode, datos antiguos, el límite exacto y una última entrada de más de 15.000 unidades. En un caso que exigió recorte, las llamadas a `JSON.stringify` pasaron de 59 a 5. En el caso corto pasaron de 2 a 1.
- `bunx botzcore plugin pack` funcionó sin red y dejó `plugin.json`, `icon.svg` y un solo `ui.js` de 2.064.025 bytes en `dist/`. Se comprobó que el SHA-256 de `ui.js` coincide con el manifiesto, que conserva la hoja interna y que el módulo tiene una sola exportación por defecto y ninguna referencia a trozos generados.

## Revisión del arranque y mejoras pendientes

- `src/ui.ts` ya transforma los `rem` y construye la hoja de la raíz en sombra una sola vez. Aplazar la hoja podría mostrar contenido con un estilo incorrecto durante el montaje.
- `src/shell/heart.svelte.ts` valida la cuenta antes de importar el cliente de botzcore. Solapar esas operaciones podría descargar y evaluar el cliente en sesiones rechazadas. La lista de negocios ya se pide desde un observador independiente. Las listas de sesiones, los historiales por sesión y las partes de plugins habilitados ya se piden en paralelo dentro de cada grupo. Cargar historiales solo al abrir una conversación requeriría preservar cómo funcionan la búsqueda, los indicadores de Inicio y los canales.
- `src/shell/placing.svelte.ts` arranca los observadores de plugins habilitados como parte de su contrato. Aplazarlos hasta abrir una página cambiaría cuándo atienden. El `JSON.stringify` de `hand` se usa para entregar datos entre plugins mediante `sessionStorage` cuando cambia la ruta.
- El diálogo de Ajustes ya difiere el montaje de las pestañas de Datos y Proveedores. El editor del avatar también se monta al abrir su pestaña de Aspecto. Sus módulos siguen dentro de `ui.js`. Cargar su código en archivos aparte requeriría cambiar y verificar el contrato de empaquetado del CLI, que entrega solo el `ui.js` compilado.

## Alcance de las pruebas

Quedaron pendientes la comparación visual, la navegación real por Ajustes y el foco del diálogo, además de medir el tiempo de primera pintura y respuesta en un navegador. Las pruebas fueron locales, sin servidor ni conexiones externas. No se enviaron mensajes y no se modificaron los flujos de aprobación o de envío.

**Sin calibrar**. Los selectores y textos de WhatsApp, Messenger, Instagram, Facebook, Meta Ads y Dropi quedan fuera de la calibración de esta tarea. Los cambios no incorporan selectores ni lógica dependiente de esos sitios.
