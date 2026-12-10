# botzcore-vendebot-plus-plugin

Vendebot Plus: la interfaz de Vendebot (inicio, conversaciones, bots, catálogo, ajustes y el resto de secciones). Es
un plugin de botzcore para la app [Vendebot](https://github.com/JuanZea/botzcore-vendebot) (`apps: ["vendebot"]`), como
cualquier otro: se añade por su enlace, se enciende, y Vendebot le da dónde pintarse. Es provisional: cuando haya
tiempo, esto pasa a Vendebot oficial.

Se hace y se publica con el CLI de botzcore (`@botzcore/cli`) y el mismo workflow que
[botzcore-cloudflare-plugin](https://github.com/JuanZea/botzcore-cloudflare-plugin). Su enlace es
`https://github.com/JuanZea/botzcore-vendebot-plus-plugin/releases/latest/download`.

## Cómo funciona

- **De quien lo muestra solo recibe lo que botzcore le da a todo plugin** (su kit: `kept`, `machines`, `tell`,
  `open`…), una caja y qué enseñar de sí. Con eso arranca en cualquier vista que Vendebot le dé.
- **Con dirección propia (`/plugin/plus/…`) se ve entero** (`src/App.svelte`): su lateral, su barra y sus secciones.
  **Dentro de una caja** (Ajustes → «Plugins») no cabe ni se trabaja ahí, así que enseña un vistazo
  (`src/Vistazo.svelte`): el negocio en que se está, cuántos bots y conversaciones tiene, y el botón «Abrir», que
  lleva a su página entera; debajo, sus secciones, cada una con su enlace directo.
- **Todo lo demás lo trae él** (`src/shell`, que antes era de Vendebot):
  - `heart.svelte.ts` habla con los motores de la persona con lo que botzcore da a sus apps (`/door/client.js`): sus
    bots y conversaciones, sus máquinas y cuentas, sus negocios (`/door/environments`) y sus plugins.
  - `route.svelte.ts` lleva dónde está. Con dirección propia la sigue (cada sección tiene la suya, y atrás y adelante
    funcionan); dentro de una caja no hay secciones, y sabe la dirección de su página entera (`whole`).
  - `placing.svelte.ts` coloca los demás plugins de la persona (Catálogo, Navegador, WhatsApp…) y les da, además del
    kit de botzcore, lo que es solo de Vendebot (`plugin.ts`: sus bots, enseñarles algo, sus conversaciones).
  - `inbox.svelte.ts` y `selling.ts` atienden las conversaciones que un plugin trae de un canal, con la guía de venta.
  - `data.svelte.ts` dice dónde están sus datos y sus copias.
  - `go.svelte.ts` junta todo eso en lo que usan las piezas de Plus (`src/kit.ts`).
- **Lo publicado** es una carpeta plana, como la de cualquier plugin de botzcore: `plugin.json`, `ui.js` e `icon.svg`.
- **Su parte de página está escrita con Svelte y Tailwind**, que el CLI de botzcore no compila. La compila Vite
  (`src/ui.ts` → `built/ui.js`, un solo módulo con sus estilos dentro) y el `ui.ts` de la raíz, que es lo que el CLI
  empaqueta, solo entrega lo ya compilado.
- **Se pinta en una raíz en sombra propia**, así que su Tailwind no toca a la página. Los colores y el tema sí vienen
  de ella (`@botzcore/ui`): las variables de CSS cruzan la sombra. Se diseñó con letra base de 14px, y la página usa
  16px, así que `src/ui.ts` reescribe cada `rem` de su hoja como `--plus-rem`.
- **Lo que Vendebot tiene que pasar a botzcore** para que todo funcione (su worker): `/door/client.js`, `/door/engines`,
  `/door/line/…`, `/door/plugins…`, `/plugins/…` y, para los negocios, `/door/environments` y `/door/in`. Sin estos dos
  últimos, Plus funciona con el entorno personal y no enseña el cambio de negocio.

## Órdenes

| Orden | Qué hace |
|---|---|
| `bun run dev` | Lo compila en cada cambio y lo sirve como se publica en `http://localhost:47220` (con `PORT=` se cambia el puerto). Ese enlace se añade una vez en Vendebot (Ajustes → «Plugins») y se enciende; botzcore lo vuelve a leer cada medio minuto |
| `bun run check` | Los tipos, su `plugin.json` y que se construye |
| `bun run pack` | Lo deja en `dist/` como se publica |

## Publicar

Subir `version` en `plugin.json` y empujar el tag `v<versión>`. El workflow (`.github/workflows/release.yml`, el del CLI
de botzcore con un paso más: compilarlo con Vite antes de empaquetar) lo deja todo en el release de ese tag.

Un release solo se puede leer desde fuera si el repositorio es público.
