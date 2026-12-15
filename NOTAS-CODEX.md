# Clientes en Vendebot Plus

## Qué se hizo

- Activé Clientes en la ruta existente `contactos`. La lista usa las conversaciones de canal que ya reconoce la bandeja. Muestra la foto o las iniciales, la marca del canal, el nombre, el dato de contacto si llegó, el último mensaje del cliente, su fecha, los bots que lo atienden y las propuestas por aprobar.
- La búsqueda admite nombres, datos de contacto, canales y bots, con o sin tildes. Los filtros se pueden combinar. «Esperando respuesta» usa el último mensaje del cliente y las salidas registradas en esa sesión. «Por aprobar» incluye al cliente si hay una propuesta en cualquiera de sus conversaciones.
- La ficha reúne el primer y el último mensaje del cliente, los recuentos disponibles, sus bots y sus conversaciones. Cada enlace identifica el bot y la sesión exacta en la bandeja. En pantalla estrecha se alternan la lista y la ficha, con un botón para volver.
- Distinguí la carga de sesiones de una lista vacía. La bandeja espera el registro de salidas antes de presentar una propuesta como pendiente. Clientes usa las lecturas existentes y sus únicas acciones llevan a otras pantallas.

## Archivos

- Nuevos: `src/pages/Clientes.svelte`, `src/lib/components/CustomerDetails.svelte`, `src/lib/customers.ts`, `src/lib/talk-path.ts` y `NOTAS-CODEX.md`.
- Modificados: `src/App.svelte`, `src/lib/nav.ts`, `src/pages/Conversaciones.svelte` y `src/lib/components/Talks.svelte` para registrar la página y abrir la sesión indicada.
- Modificados: `src/kit.ts`, `src/shell/go.svelte.ts`, `src/shell/heart.svelte.ts` y `src/shell/inbox.svelte.ts` para exponer el estado de las lecturas existentes. La compilación generó la salida ignorada de `built/`.

## Verificado

- `bunx svelte-check --tsconfig ./tsconfig.json` pasó con 0 errores y 0 avisos.
- `bunx vite build --bypass-lock` pasó.
- Con datos ficticios comprobé la agrupación por canal y contacto, los nombres iguales en canales distintos, los contactos explícitos distintos, la búsqueda con y sin tildes, el último mensaje, la exclusión de mensajes internos del equipo, ambos estados y la ruta por bot y sesión.
- Con una lectura ficticia de `kept` comprobé que la bandeja espera a que lleguen las salidas y distingue una respuesta enviada de una propuesta pendiente. El análisis estático de diseño tampoco señaló incidencias en los dos componentes nuevos.

## Pendiente de verificar y límites

- Falta comprobar el renderizado y la navegación de extremo a extremo en Vendebot, incluida la pantalla estrecha y el enlace desde la ficha con un motor conectado. Las comprobaciones de esta tarea fueron locales y se hicieron sin navegador, servidor ni sitios reales. Cargo queda fuera del alcance porque los cambios son de TypeScript y Svelte.
- Sin calibrar: no aplica a esta pantalla. Usa el contrato existente de la bandeja y del canal, sin selectores ni adaptadores de sitios externos.
- Las sesiones se agrupan por canal y dato de contacto si el canal lo dio, o por canal y nombre exacto del chat cuando falta ese dato. WhatsApp identifica sus chats por nombre en el contrato actual, de modo que dos chats homónimos sin identificador no se pueden distinguir aquí. Los canales apagados o retirados pueden quedar fuera si la bandeja ya no aporta su ficha de canal.
- Las fechas, las salidas y los mensajes reflejan lo que Vendebot tiene registrado. El registro de salidas conserva una parte del historial y no cubre envíos hechos fuera de Vendebot. Esto limita los recuentos y el filtro «Esperando respuesta».
- Quedan fuera las notas y etiquetas de clientes. Vendebot aún no tiene un lugar para guardarlas.
