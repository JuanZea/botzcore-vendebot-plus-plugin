import { untrack } from 'svelte';
import type { Room, Talk } from './types';

type Thread = Talk | Room;
type Saved = { header: string; size: number; last?: string; touched?: number; text: string; original?: Thread['said'] };

/** Los mensajes se añaden por los extremos. Si se modifica uno ya escrito, el chat cambia su marca `touched`. */
export class Histories {
	readonly #saved = new WeakMap<Thread['said'], Saved>();

	/** Al cargar, se lee la copia original sin hacer reactivo cada mensaje. */
	load(current: Thread, original: Thread) {
		const { said, ...header } = original;
		this.#saved.set(current.said, {
			header: JSON.stringify(header), size: said.length, last: said.at(-1)?.id,
			touched: 'touched' in original ? original.touched : undefined, text: JSON.stringify(original), original: said
		});
	}

	write(all: Thread[]): string {
		const lines = all.map((one) => {
			const { said, ...rest } = one;
			const header = JSON.stringify(rest);
			const size = said.length;
			const last = said.at(-1)?.id;
			const touched = 'touched' in rest ? rest.touched : undefined;
			const had = this.#saved.get(said);
			const same = had && had.size === size && had.last === last && had.touched === touched;
			if (same && had.header === header) return had.text;
			// Marcar como leído o favorito solo cambia la cabecera. Aprovecha los mensajes sin pasar por sus proxies.
			const original = same ? had.original : undefined;
			const text = untrack(() => JSON.stringify(original ? { ...one, said: original } : one));
			this.#saved.set(said, { header, size, last, touched, text, original });
			return text;
		});
		return `[${lines.join()}]`;
	}
}
