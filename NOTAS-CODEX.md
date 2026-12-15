# Caminos directos en Vendebot Plus

Ajustes → Máquinas muestra **Directo** cuando el motor de ese equipo responde por una conexión local o por un camino privado, **Por la nube** cuando responde por la línea de botzcore y **Sin conexión** mientras no responde. El rótulo sigue la conexión de cada motor, aunque tenga un camino privado registrado que en ese momento no conteste.

## Lo que encontré en el código

- `2a70d4c` añadió los caminos directos en la app 0.73.0 y el motor 0.55.0. El plugin abre una puerta en el motor con `kit.routes.door(machine)` y registra su dirección con `kit.routes.settle(machine, url)`. La puerta escucha solo en `127.0.0.1`, en un puerto distinto al habitual del motor. El motor comunica la dirección a la nube con su pase. La nube la devuelve como `route` en `/door/engines` y la incluye en los pases de los otros motores del dueño.
- `app/src/client/engines.ts` crea las conexiones remotas con `routed` cuando la nube lista esos motores en línea. El cliente pide `GET /door/proof?engine=<id>` al sitio que sirve la página. Con la prueba firmada abre un WebSocket a la raíz HTTPS anunciada, usando `wss://…/?proof=…`. Da hasta seis segundos para que el motor salude. Si el directo falla, vuelve a `/door/line/<id>` y espera al menos cinco minutos antes de volver a probar el camino directo en una reconexión, salvo que cambie la dirección. Recargar abre conexiones nuevas. La nube sigue dando la sesión, la lista de motores y la prueba de acceso.
- El transporte se elige para el WebSocket entero. Las peticiones `Engine.ask`, incluyendo `plugin.tell`, y las respuestas y avisos del motor comparten ese WebSocket. `heart.svelte.ts` carga el cliente que sirve botzcore y usa su clase `Engines`. `placing.svelte.ts` pasa intacto el `tell` del `kitOf` de ese cliente. El Navegador publicado pide así sus imágenes `frame`, y WhatsApp usa el mismo transporte a través de `reached`. El motor también puede usar el camino directo para hablar con otro motor del dueño vía `/between`, con la línea de nube como respaldo.
- `a3e1743` añadió el rótulo en la app 0.76.0. La vista propia de botzcore 0.76.1 comprueba `data === engines.own`, por lo que su rótulo distingue el motor local del remoto, incluso si el remoto abrió por un camino privado. El cliente local no exporta ese estado en `Engine` ni en `app/static/client.d.ts`. Plus lee `where.direct` del objeto de conexión que el propio cliente le pasa al crear cada motor remoto y consulta el valor solo cuando la conexión está abierta. El cliente anterior, que solo alcanza motores remotos por la nube, sigue mostrando ese estado.

## Encender el camino del Windows al Linux

La secuencia sale del contrato `kit.routes` y del código del motor. Para el comando consulté también `tailscale serve --help` de la instalación local. El checkout de botzcore menciona el plugin **Tailscale** en `2a70d4c`, pero no trae su código ni su enlace de publicación. No pude confirmar su presencia en el catálogo, los nombres de sus controles ni si su versión publicada configura Serve por sí sola.

1. Con el motor del Linux en línea, entra como dueño en **botzcore → Ajustes → Plugins**. Busca **Tailscale** en **Oficiales** o **Sugeridos**. Si aparece, descárgalo con **+** y enciéndelo. Si no aparece, consigue el enlace de publicación del autor y pégalo en **Enlace de un plugin → Añadir**, en la misma sección. Abre el plugin desde ahí. La ruta es del motor y se configura una vez por máquina, aunque el plugin se encienda por entorno.
2. Comprueba que Windows y Linux estén conectados a la misma red privada de Tailscale. En la consola de administración de esa red, habilita **MagicDNS** y **HTTPS Certificates** en **DNS** si hacen falta. Si la red usa reglas de acceso propias, deben permitir que Windows llegue al Linux por el puerto HTTPS de Serve, normalmente `443`.
3. En el plugin, selecciona el **Linux** y abre la puerta directa del motor. El contrato es `kit.routes.door(idDelLinux)` y devuelve el `port` local que debe usar Tailscale. Si el plugin configura Tailscale Serve, comprueba que use ese puerto. Si pide configurarlo a mano, ejecuta en **Linux** lo siguiente, reemplazando `PUERTO` por el número devuelto por el plugin.

   ```sh
   sudo tailscale serve --bg --https=443 http://127.0.0.1:PUERTO
   sudo tailscale serve status
   ```

   Usa **Serve** dentro de la red privada. Publica la puerta autenticada del paso 3, en la raíz `/`, y mantén privado el puerto habitual del motor. Tailscale Funnel daría entrada desde Internet y queda fuera de esta configuración.
4. Si el plugin pide la dirección, guarda la URL HTTPS que devuelve Serve, con la forma `https://nombre-del-linux.nombre-de-la-red.ts.net`. Es la operación `kit.routes.settle(idDelLinux, url)`. Pon el dominio completo que muestre Tailscale, sin ruta ni parámetros. El proxy debe aceptar WebSockets y conservar el `Origin` del navegador y la consulta de la conexión.
5. Una vez resuelto el paso del worker y de la prueba firmada descrito abajo, recarga Vendebot desde Windows con Tailscale conectado. En **Ajustes → Máquinas**, comprueba que el **Linux** diga **Directo**. Ese es el equipo que debe usar el Navegador para aprovechar este camino. Puedes verificar el respaldo desde Windows desconectando Tailscale y recargando. Si el motor sigue en línea con botzcore, el rótulo tras reconectar debe ser **Por la nube**.

Para apagar el camino, usa la opción equivalente a `kit.routes.unsettle(idDelLinux)` en el plugin. El motor cierra esa puerta y comunica a la nube que retire la dirección. Quita también el proxy de Serve que apunta a ese puerto si lo configuraste a mano.

## Pendiente fuera de Plus

1. **Worker de Vendebot.** En `C:/laragon/www/botzcore-vendebot/worker.ts`, después del control de sesión y antes de la respuesta `404` de `/door/`, falta reenviar **`GET /door/proof?engine=<id>`** al mismo `/door/proof` de botzcore mediante `env.BOTZCORE.fetch(passed(...))`. Hay que conservar el parámetro `engine`, la sesión, el contexto del entorno y la respuesta de botzcore. `/door/client.js`, `/door/engines` y `/door/line/…` ya están en la lista. El WebSocket de Tailscale sale del navegador hacia la URL registrada.
2. **Origen de la prueba en botzcore.** Reenviar esa petición con el `passed` actual basta para que llegue al endpoint, pero no para abrir el directo. `passed` cambia la URL al dominio de botzcore. `cloud/worker.ts` firma `Proof.page` con `new URL(request.url).origin`, que así resulta `https://botzcore.com`. La puerta del motor compara ese valor con el `Origin` real del WebSocket, `https://vendebot.botzcore.com`, y lo rechaza si difiere (`engine/src/server/routing.rs` y `engine/src/pass/mod.rs`). El endpoint debe emitir una prueba para el origen autorizado de Vendebot. Una forma es que el worker fije `app=vendebot` en la llamada interna y que botzcore valide `app` contra su lista de apps y resuelva el origen con `at(app, origin, env)` de `cloud/apps.ts` antes de firmar. Un GET del navegador de mismo origen puede venir sin cabecera `Origin`. Hay que conservar las verificaciones de sesión, motor y entorno, y firmar únicamente orígenes de apps autorizadas.

## Archivos y verificación

- `src/shell/heart.svelte.ts` conserva el estado de cada conexión que ya crea el cliente y lo expone por `machines()`.
- `src/kit.ts` incluye el dato en `Device`. `src/pages/Ajustes.svelte` muestra el rótulo en cada tarjeta.
- `NOTAS-CODEX.md` documenta la configuración y los cambios pendientes fuera de Plus.
- Pasaron `bunx svelte-check --tsconfig ./tsconfig.json` con 0 errores y 0 avisos, y `bunx vite build --bypass-lock`. No hubo cambios de Rust.
- Quedó sin probar de extremo a extremo la instalación del plugin, la ruta Tailscale Windows → Linux, el cambio a la nube al caer la ruta, el rótulo en un navegador y el efecto sobre la velocidad de las imágenes. Tampoco se comprobaron los cambios pendientes de los workers. No se añadieron selectores ni adaptadores de sitios reales que queden sin calibrar.
