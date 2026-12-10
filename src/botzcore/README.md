# Piezas de botzcore

Copiadas tal cual de la app de botzcore (`botzcore/app/src/ui/bots` y `ui/settings`): el selector de bots (`Dock`)
y la ventana de ajustes de un bot (`BotSettings`), con sus apartados. Están aquí para que los bots de Vendebot sean
los mismos que los de botzcore mientras esas piezas no estén en `@botzcore/ui`; cuando lo estén, se borran y se
usan de allí.

Lo único cambiado: de dónde toman sus tipos (`../../kit.ts`), qué se hace con un bot (`bots/bots.ts`, desde el kit
de Vendebot), el sitio del selector (dentro del espacio del bot y no contra la ventana) y la papelera (en Vendebot un
bot tiene varias conversaciones, y no una sola que limpiar).
