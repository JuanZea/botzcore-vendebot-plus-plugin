import { route } from '../route.svelte.ts';

/** Lo de `$app/state` que usan las pantallas: dónde se está. */
export const page = {
	get url(): URL {
		return route.url;
	}
};
