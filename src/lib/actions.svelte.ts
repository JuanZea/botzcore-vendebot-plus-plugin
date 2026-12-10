import type { Bots } from '../botzcore/bots/bots.ts';
import type { Binned } from '../kit.ts';
import type { Go } from './go.ts';

// Lo que las piezas de botzcore traídas a Plus (su selector y la ventana de ajustes de un bot) hacen con un bot, desde
// el kit de Vendebot: lo mismo que en botzcore, guardado allí.
export class Actions implements Bots {
	/** Lo que cada bot tiene en la papelera, por su id: lo último que se preguntó. */
	#bins = $state<Record<string, Binned[]>>({});
	#go: Go;

	constructor(go: Go) {
		this.#go = go;
	}

	rename = (bot: string, name: string) => this.#go.bots.rename(bot, name);
	remove = (bot: string) => this.#go.bots.remove(bot);
	look = (bot: string, look: string) => this.#go.bots.look(bot, look);
	rule = (bot: string, rules: string) => this.#go.bots.rules(bot, rules);

	binned = (bot: string) => this.#bins[bot];
	bin = async (bot: string) => {
		this.#bins[bot] = await this.#go.talks.binned(bot);
	};
	restore = async (bot: string, session: string) => {
		await this.#go.talks.restore(bot, session);
		await this.bin(bot);
	};
	purge = async (bot: string, session: string) => {
		await this.#go.talks.purge(bot, session);
		await this.bin(bot);
	};
}
