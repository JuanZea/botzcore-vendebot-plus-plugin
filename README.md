# botzcore-vendebot-plus-plugin

Vendebot Plus: la interfaz de Vendebot (inicio, conversaciones, bots, catálogo, ajustes y el resto de secciones) como
plugin de [Vendebot](https://github.com/JuanZea/botzcore-vendebot). Vendebot lo carga y le da su página entera. Es
provisional: cuando haya tiempo, esto pasa a Vendebot oficial.

Se hace y se publica como cualquier plugin de botzcore, con su CLI (`@botzcore/cli`) y el mismo workflow que
[botzcore-cloudflare-plugin](https://github.com/JuanZea/botzcore-cloudflare-plugin). Su enlace es
`https://github.com/JuanZea/botzcore-vendebot-plus-plugin/releases/latest/download`.

## Cómo funciona

- **Lo publicado** es una carpeta plana, como la de cualquier plugin de botzcore: `plugin.json` (qué es, para qué app
  y el SHA-256 de cada parte), `ui.js` (su parte de página) e `icon.svg`.
- **Su parte de página está escrita con Svelte y Tailwind**, que el CLI de botzcore no compila. La compila Vite
  (`src/ui.ts` → `built/ui.js`, un solo módulo con sus estilos dentro) y el `ui.ts` de la raíz, que es lo que el CLI
  empaqueta, solo entrega lo ya compilado.
- **Vendebot lo busca donde le dice `VITE_PLUGINS`** (la dirección de la carpeta publicada): lee su `plugin.json` e
  importa `ui.js` por su huella. El módulo exporta `{ page }`, que es lo que pide el contrato de Vendebot
  (`src/kit.ts`, copia de `src/plugins/kit.ts` de Vendebot), y `speaks`, la versión de ese contrato para la que está
  escrito. El `speaks` de `plugin.json` es el de botzcore con sus plugins, que pone el CLI.
  - `page(into, kit, path)` pinta Vendebot Plus en la caja `into`. `path` es la sección que dice la dirección (`''`,
    `bots`, `ajustes`…).
  - `kit.href` y `kit.open` llevan a otra sección: Vendebot cambia la dirección sin volver a montarlo.
  - `kit.theme` es el tema de botzcore, el mismo en botzcore y en sus apps.
- **Se pinta en una raíz en sombra propia**, así que su Tailwind no toca a Vendebot. Los colores y el tema sí vienen
  de la página (`@botzcore/ui`): las variables de CSS cruzan la sombra. Se diseñó con letra base de 14px, y la página
  usa 16px, así que `src/ui.ts` reescribe cada `rem` de su hoja como `--plus-rem`.
- **No se enciende por cuenta**: quien compila Vendebot decide qué interfaz carga. Nada va firmado.

## Órdenes

| Orden | Qué hace |
|---|---|
| `bun run dev` | Lo compila en cada cambio y lo sirve como se publica en `http://localhost:47220` (con `PORT=` se cambia el puerto). Vendebot en este equipo lo carga de ahí (`bun run local` allí); tras cada cambio basta recargarlo |
| `bun run check` | Los tipos, su `plugin.json` y que se construye |
| `bun run pack` | Lo deja en `dist/` como se publica |

## Publicar

Subir `version` en `plugin.json` y empujar el tag `v<versión>`. El workflow (`.github/workflows/release.yml`, el del CLI
de botzcore con un paso más: compilarlo con Vite antes de empaquetar) lo deja todo en el release de ese tag.

Un release solo se puede leer desde fuera si el repositorio es público.
