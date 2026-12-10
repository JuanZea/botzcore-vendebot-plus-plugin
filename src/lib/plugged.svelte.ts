import { getContext, setContext } from 'svelte';
import type { Place, Plugged } from '../kit.ts';
import type { Go } from './go.ts';

// Los plugins de la persona para Vendebot, como Vendebot los cuenta (kit.plugins.watch): los que añadió y encendió en
// botzcore. Una vez para todo Plus: el menú, la página de cada uno, su pestaña en el panel de un bot e Integraciones.

export class Plugging {
	list = $state<Plugged[]>([]);

	constructor(go: Go) {
		$effect(() => go.plugins.watch((now) => (this.list = now)));
	}

	/** Los encendidos que tienen algo que pintar ahí. */
	at(place: Place): Plugged[] {
		return this.list.filter((one) => one.on && one.places.includes(place));
	}

	/** El que tiene su página en esa dirección: la que es su nombre. */
	paged(section: string): Plugged | undefined {
		return this.at('page').find((one) => one.id === section);
	}
}

const key = Symbol('plugged');
export const setPlugging = (plugging: Plugging) => setContext(key, plugging);
export const getPlugging = () => getContext<Plugging>(key);
