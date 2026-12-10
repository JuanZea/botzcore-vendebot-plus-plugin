Copiada de la app de botzcore (`botzcore/app/src/ui/providers`, app 0.58.0): la sección de cuentas de «Proveedores»
(`BodiesSection`). Lo único cambiado es de dónde toma sus tipos (`../../kit.ts`) y a quién le pide lo de una cuenta
(`provided.ts`, `Asked`: a Vendebot, por su kit, que ya da en palabras por qué no se hizo algo). Como las de `../bots`,
se borra de aquí cuando esté en `@botzcore/ui`.

Lo que hace: añadir una cuenta de Claude Code, Codex o Copilot, iniciar sesión en ella desde esta página (el motor
arranca el inicio y dice en qué página se entra, con su código o dónde pegarlo; o una clave de API, que guarda el
programa y no Vendebot), cambiarla, cerrar su sesión y eliminarla.

Lo que la de botzcore tiene y aquí falta: «Modelos» (cuáles de cada cuenta salen en el selector del chat) y la
sección «Consumo» con sus gráficos.
