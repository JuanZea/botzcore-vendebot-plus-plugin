# Vendebot Plus

El CRM de [Vendebot](https://github.com/JuanZea/botzcore), hecho plugin: los clientes de un negocio, sus chats, las ventas, los pedidos,
el catálogo y el marketing, atendidos con los bots de botzcore.

Se añade en Vendebot, en Ajustes, Plugins, con este enlace:

    https://github.com/JuanZea/botzcore-vendebot-plus-plugin/releases/latest/download

## Cómo funciona

- **Cada negocio es un entorno de botzcore**, y sus bots son los de ese entorno. Lo que se cambie de un bot aquí cambia allí.
- **Los canales** (WhatsApp Web, Messenger, Instagram, Marketplace) y los administradores de anuncios se abren en el navegador de cada
  bot. La persona entra con su cuenta en la pantalla del bot, que ve y maneja desde Plus; Plus nunca ve la contraseña.
- **Leer y escribir es trabajo de un bot.** Plus le pide en su chat «Clientes» que lea lo nuevo cada cierto tiempo, y registra lo que
  cuenta. Un canal nuevo empieza a prueba: no contesta a nadie hasta que se elija a quién, y lo que contesta espera el visto bueno.
- **En modo rápido, WhatsApp no espera al bot.** Un programa (`engine/`) maneja un Chrome o Edge aparte, en la máquina de la persona, con
  órdenes fijas: lee y envía en un par de segundos. Se entra una vez, con el código, y esa sesión vale para todos los bots del
  negocio. El bot solo piensa qué contestar; si el programa no puede con algo y no salió nada, lo intenta el bot en su navegador. Viene
  del [plugin Navegador](https://github.com/AndresZea2003/botzcore-vendebot-navegador-plugin), 0.3.0.
- **Nada se envía dos veces.** Si se corta a mitad de un envío, el mensaje queda como «No se sabe si salió» y lo decide la persona.
- **Solo trabaja con Plus abierto**, en una pestaña de un equipo a la vez. Lo programado también.
- **Los datos** quedan en el motor de botzcore del negocio, dentro del sitio que da a cada plugin (unos 280 000 caracteres, comprimidos).
  Al llenarse avisa. Las fotos y los audios enviados en un chat se quedan en el navegador desde el que salieron.

WhatsApp no permite automatizar WhatsApp Web y puede suspender el número.

## Por dentro

| Dónde | Qué |
| --- | --- |
| `src/ui.ts` | Lo que botzcore monta: la página entera, o un vistazo |
| `src/shell/` | Lo que toca a botzcore: la cuenta, los entornos, el motor y las rutas |
| `src/crm/crm.svelte.ts` | Los datos y lo que se puede hacer con ellos |
| `src/crm/work.svelte.ts` | Lo que hacen los bots, por turnos |
| `src/crm/protocol.ts` | Lo que se le pide a un bot y cómo se lee lo que contesta |
| `src/crm/quick.svelte.ts`, `skim.ts` | El modo rápido: cómo se le habla al programa, y qué chats abre |
| `src/crm/vault.ts`, `merge.ts` | Guardar a trozos, y juntar lo cambiado en dos sitios |
| `src/pages/`, `src/ui/` | Las pantallas |

    bun install
    bun run dev     # lo sirve en http://localhost:47230, para añadirlo en Vendebot mientras se cambia
    bun run check   # tipos, pruebas, compilación y lo que pide botzcore
    bun run pack    # lo que se publica, en dist/

Para publicar: la versión en `plugin.json` y `package.json`, y un tag `v<versión>`.
