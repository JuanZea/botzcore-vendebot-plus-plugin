# Modelos y Consumo en Vendebot Plus

## Qué quedó implementado

- **Ajustes → Proveedores → Modelos** consulta el catálogo de la cuenta seleccionada. Muestra los esfuerzos que admite cada modelo y permite cambiar su visibilidad en los selectores. La preferencia que guarda botzcore se comparte por alias entre las cuentas. Los bots que ya usan un modelo oculto lo conservan.
- **Ajustes del panel del bot** muestra la cuenta y el modelo configurados. El panel y el selector del chat usan los mismos niveles de esfuerzo. Si Codex elige su modelo habitual, se ofrecen los niveles que tienen en común los modelos que los informan. Al cambiar de cuenta, el motor puede restaurar el modelo y el esfuerzo que el bot usó antes con ella.
- **Ajustes → Consumo** muestra los totales registrados por período, el historial diario y el desglose por bot y modelo de los últimos 30 días. Los límites se consultan al abrir cada cuenta y muestran el porcentaje usado, las cantidades y el reinicio cuando el proveedor los informa.
- **Actividad del panel del bot** muestra el costo registrado y el contexto de la conversación abierta, cuando hay datos. El enlace «Ver todo» abre Consumo.

## Referencia y alcance de los datos

- Revisé botzcore app 0.76.1 y motor 0.58.0 en la copia local. El cliente en `app/src/client/engine.ts` expone `models`, `allowance`, `usage`, `cost` y `context`. Las referencias de interfaz fueron `app/src/ui/providers`, `app/src/ui/chat` y `app/src/ui/side`.
- `usage` devuelve el historial del negocio. El desglose devuelve hasta 20 bots y 20 modelos en 30 días. Las filas de bot traen nombres sin IDs y el historial carece del ID de la cuenta que respondió. El costo de cada conversación se pide por ID de bot y de conversación. Por cuenta se muestra el consumo de sus límites. Un total monetario histórico por cuenta requeriría que el motor registrara y devolviera esa atribución.
- Plus tiene instalado `@botzcore/ui` **0.16.0**. Usé sus piezas `Columns`, `Meter`, `ModelEffort`, `Modal` y `Switch`. El `Context` de la app de referencia no está en esta versión. El resumen local usa el total de tokens y la capacidad informada. El selector de la versión instalada recibe una sola lista de esfuerzos y Plus la actualiza al cambiar de modelo.

## Archivos

- Cliente y acceso desde Plus — `src/shell/botzcore.d.ts`, `src/shell/heart.svelte.ts`, `src/shell/go.svelte.ts`, `src/kit.ts`. Copié de `app/static/client.d.ts` las declaraciones necesarias. Las lecturas del mismo tipo se turnan porque el cliente comparte un espacio para su respuesta.
- Modelos — `src/lib/models.svelte.ts`, `src/lib/components/Tuning.svelte`, `src/lib/components/Chat.svelte`, `src/lib/components/ChatModel.svelte` (nuevo), `src/botzcore/providers/BodiesSection.svelte` y `src/botzcore/providers/ModelList.svelte` (nuevo).
- Consumo — `src/pages/Ajustes.svelte`, `src/lib/components/BotPanel.svelte` y los nuevos `src/botzcore/usage/UsageSection.svelte`, `src/botzcore/usage/AccountLimits.svelte`, `src/botzcore/usage/BotUsage.svelte` y `src/botzcore/usage/usage.ts`.
- Esta nota se añadió en la raíz. El build generó `built/`, que Git ignora.

## Verificación y pendientes

- `bunx svelte-check --tsconfig ./tsconfig.json` terminó con 0 errores y 0 avisos.
- `bunx vite build --bypass-lock` terminó correctamente.
- Comprobé con datos sintéticos los catálogos, los esfuerzos por modelo, el esfuerzo común de Codex, los datos parciales o ausentes de contexto y la agrupación diaria.
- Falta verificar la presentación y la interacción en navegador con una sesión conectada a botzcore, incluyendo las respuestas reales de los tres proveedores y el comportamiento en móvil. La lectura de `/context` de Claude Code solo se ejercitó con texto sintético.
- **Sin calibrar.** No hay adaptadores ni selectores de sitios externos en este cambio.
