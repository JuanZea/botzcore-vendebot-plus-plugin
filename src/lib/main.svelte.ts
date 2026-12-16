import { getContext, setContext } from 'svelte';
import type { Go } from '#lib/go.ts';
import type { Bot } from '../kit.ts';

// El bot principal: el que está a cargo de las ventas, y el que Inicio abre. botzcore no distingue a un bot de otro,
// así que cuál es lo guarda Plus entre lo suyo de la persona (lo que botzcore le guarda a cada plugin), y es el mismo
// en cada navegador y cada equipo. Sin ninguno dicho, o si el dicho ya no está, es el más antiguo: el primero que se
// creó, y no el último que se visitó.
export class Main {
	/** El que la persona dijo, si dijo alguno. */
	id = $state<string>();
	/** Si ya se sabe cuál dijo: hasta entonces no se enseña ninguno como principal. */
	known = $state(false);
	#go: Go;

	constructor(go: Go) {
		this.#go = go;
		go.main
			.get()
			.then((id) => (this.id = id || undefined))
			.catch(() => undefined)
			.finally(() => (this.known = true));
	}

	/** Cuál es, de los que hay. */
	of(bots: Bot[]): Bot | undefined {
		return bots.find((bot) => bot.id === this.id) ?? bots.reduce<Bot | undefined>((first, bot) => (!first || bot.created < first.created ? bot : first), undefined);
	}

	/** Lo pone a cargo. Rechaza con por qué, si no se pudo guardar; aquí queda dicho igual. */
	set(bot: string): Promise<void> {
		this.id = bot;
		return this.#go.main.put(bot);
	}
}

const key = Symbol('main');
export const setMain = (main: Main) => setContext(key, main);
export const getMain = () => getContext<Main>(key);
