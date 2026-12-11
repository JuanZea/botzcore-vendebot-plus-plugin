import { getContext, setContext } from 'svelte';
import type { Places } from '../kit.ts';
import type { Go } from './go.ts';

// Los negocios de la persona, como Vendebot los cuenta (kit.places.watch): cada uno, un entorno de botzcore con sus
// bots, sus conversaciones y su gente; y el suyo propio, el personal. Todo lo demás de Plus es del negocio en que está.

export class Placing {
	known = $state<Places>();

	constructor(go: Go) {
		$effect(() => go.places.watch((now) => (this.known = now)));
	}

	/** En cuál está: nada, en el personal. */
	get here() {
		const known = this.known;
		return known?.here ? (known.own.find(({ id }) => id === known.here) ?? known.joined.find(({ id }) => id === known.here)) : undefined;
	}

	/** Si está en el personal, hasta donde se sabe. */
	get home() {
		return !this.known?.here;
	}

	/** Si donde está es suyo: el personal, o un negocio que creó. Lo que es de un negocio lo cambia su dueño. */
	get owned() {
		const known = this.known;
		return !known?.here || known.own.some(({ id }) => id === known.here);
	}

	/** Cómo se llama donde está. */
	get name() {
		return this.here?.name ?? 'Personal';
	}
}

const key = Symbol('places');
export const setPlacing = (placing: Placing) => setContext(key, placing);
export const getPlacing = () => getContext<Placing>(key);
