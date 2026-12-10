// Lo que un plugin pide enseñar de un bot: su parte de ese bot, ahora, porque el bot se puso a hacer algo que su
// persona querrá ver ahí (como usar su navegador). Vendebot lo dice a toda la página (su repositorio:
// src/plugins/placing.svelte.ts, `show`); aquí se oye, y lo atiende quien tenga a ese bot a la vista.

/** Lo último que se pidió, y cuándo: lo de hace un rato ya no se atiende. */
export type Asked = { plugin: string; bot: string; n: number; at: number };

class Shown {
	asked = $state.raw<Asked>();

	/** Si eso se acaba de pedir para ese bot: solo entonces se abre nada. */
	fresh(asked: Asked | undefined, bot: string | undefined): asked is Asked {
		return !!asked && !!bot && asked.bot === bot && Date.now() - asked.at < 4000;
	}
}

export const shown = new Shown();

let n = 0;
if (typeof window !== 'undefined')
	window.addEventListener('vendebot-show', (event) => {
		const { plugin, bot } = ((event as CustomEvent).detail ?? {}) as { plugin?: unknown; bot?: unknown };
		if (typeof plugin === 'string' && typeof bot === 'string') shown.asked = { plugin, bot, n: ++n, at: Date.now() };
	});
