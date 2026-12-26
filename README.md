# Vendebot Plus

El CRM de [Vendebot](https://github.com/JuanZea/botzcore), hecho plugin: los clientes de un negocio, sus chats, las ventas, los pedidos,
el catálogo y el marketing, atendidos con los bots de botzcore.

Se añade en Vendebot, en Ajustes, Plugins, con este enlace:

    https://github.com/JuanZea/botzcore-vendebot-plus-plugin/releases/latest/download

## Cómo funciona

- **Cada negocio es un entorno de botzcore**, y sus bots son los de ese entorno. Lo que se cambie de un bot aquí cambia allí.
- **Se entra una vez en cada cuenta** (WhatsApp, Facebook, Instagram), y vale para todos los bots del negocio. Un programa (`engine/`)
  maneja un Chrome o Edge aparte, en la máquina que guarda los datos, con órdenes fijas: lee y envía en unos segundos. WhatsApp se
  vincula con su código; en las demás la persona entra en su propia página, que ve y maneja desde Plus. Plus no guarda la contraseña.
  Messenger y Marketplace van con la cuenta de Facebook. Viene del
  [plugin Navegador](https://github.com/AndresZea2003/botzcore-vendebot-navegador-plugin), 0.3.0.
- **El bot solo piensa** qué contestar. Un canal nuevo empieza a prueba: no contesta a nadie hasta que se elija a quién, y lo que
  contesta espera el visto bueno.
- **Por WhatsApp sale todo**; por Messenger, Instagram y Marketplace, texto y fotos.
- **Los grupos de WhatsApp** entran solo si la persona los trae. En su ficha se dice qué bots pueden preguntar en ellos: cuando a uno le
  falta un dato para contestarle a un cliente, lo pregunta allí, con permiso o sin él, y sigue con lo que le digan.
- **Zeller** (WhatsApp Seller) es otro canal: se entra con su usuario y se le habla por su propia API, desde su página
  (`engine/src/canales/zeller/api.js`). Leer no marca nada como leído; al escribir se toma el chat, y su IA deja de contestar en él.
  Salen textos, audios y documentos.
- **Cada bot tiene además su pantalla**, la de botzcore, para publicar y para los administradores de anuncios.
- **Nada se envía dos veces.** Si se corta a mitad de un envío, el mensaje queda como «No se sabe si salió» y lo decide la persona.
- **Leer y enviar, solo con Plus abierto**, en una pestaña de un equipo a la vez.
- **Lo que botzcore ya tiene no se hace aquí otra vez.** Son suyos los bots, su descripción, sus reglas, lo programado, lo que recuerdan y
  volver a pedir una respuesta. Lo que Plus hace por su cuenta es porque `/client.js` o `@botzcore/ui` aún no lo dan (las llamadas, lanzar a
  los bots, la lista para nombrarlos con @): en cuanto lo den, se cambia.
- **Lo programado es la agenda de botzcore** (`src/crm/agenda.svelte.ts`): lo creado en un sitio se ve en el otro, y se hace a su hora aunque
  Plus esté cerrado. Lo que el bot sabe entonces del negocio está en una memoria suya, que Plus pone al día mientras está abierto. Donde
  botzcore no las acepta, las lleva Plus mientras está abierto, y pasan a la agenda en cuanto se pueda. Hoy es así desde Vendebot: el motor
  solo programa a los bots de la app de botzcore, y a los demás contesta `missing`.
- **Cada negocio, lo suyo.** Lo guardado lleva escrito de qué negocio es. Si el navegador pasa a otro desde otra pestaña, esta deja de
  guardar y se abre de nuevo. Al crear uno se le pone Plus; al pasar a uno que no lo tiene, se pregunta.
- **Lo que pesa se nota.** botzcore manda `ui.js` entero cada vez que se abre, así que va comprimido y sin lo que no se usa
  (`scripts/ligero.ts`). Con `SUELTO=1` se construye sin comprimir, para leerlo.
- **Los datos** quedan en el motor de botzcore del negocio, dentro del sitio que da a cada plugin (unos 280 000 caracteres, comprimidos).
  Al llenarse avisa. Las fotos y los audios enviados en un chat se quedan en el navegador desde el que salieron.

WhatsApp, Facebook e Instagram no permiten automatizar cuentas personales y pueden suspenderlas o limitarlas.

## Por dentro

| Dónde | Qué |
| --- | --- |
| `src/ui.ts` | Lo que botzcore monta: la página entera, o un vistazo |
| `src/shell/` | Lo que toca a botzcore: la cuenta, los entornos, el motor y las rutas |
| `src/crm/crm.svelte.ts` | Los datos y lo que se puede hacer con ellos |
| `src/crm/work.svelte.ts` | Lo que hacen los bots, por turnos |
| `src/crm/protocol.ts` | Lo que se le pide a un bot y cómo se lee lo que contesta |
| `src/crm/quick.svelte.ts`, `skim.ts` | Las cuentas del negocio: cómo se le habla al programa, y qué chats abre |
| `src/crm/faces.svelte.ts` | Las fotos de perfil de los clientes |
| `src/crm/vault.ts`, `merge.ts` | Guardar a trozos, y juntar lo cambiado en dos sitios |
| `src/pages/`, `src/ui/` | Las pantallas |

    bun install
    bun run dev     # lo sirve en http://localhost:47230, para añadirlo en Vendebot mientras se cambia
    bun run check   # tipos, pruebas, compilación y lo que pide botzcore
    bun run pack    # lo que se publica, en dist/

Para publicar: la versión en `plugin.json` y `package.json`, y un tag `v<versión>`.
