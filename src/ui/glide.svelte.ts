import { untrack } from 'svelte';

/** Lo que dura y cómo frena: lo mismo que los paneles de botzcore. */
const [ms, easing] = [320, 'cubic-bezier(0.22, 1, 0.36, 1)'];
const calm = matchMedia('(prefers-reduced-motion: reduce)');

/**
 * Cuando algo se abre o se cierra a un lado, la página se coloca una sola vez, ya como va a quedar, y cada parte se desliza desde donde se la
 * veía. Animar el ancho o los márgenes obligaría a recolocar y repintar el chat entero en cada imagen; mover lo ya pintado no cuesta nada.
 * Es como lo hace botzcore (side/arrange.ts). `watch` es lo que cambia, y `parts` lo que se mueve con ello.
 */
export function glide(watch: () => unknown, parts: () => (Element | null | undefined)[]) {
	let before = new Map<Element, number>();
	const moving = new Map<Element, Animation>();
	const here = () => parts().filter((one): one is Element => !!one);
	$effect.pre(() => {
		watch();
		before = untrack(() => new Map(here().map((one) => [one, one.getBoundingClientRect().left])));
	});
	$effect(() => {
		watch();
		untrack(() => {
			const all = here();
			for (const one of all) moving.get(one)?.cancel();
			moving.clear();
			if (calm.matches) return;
			// Primero se mide todo y luego se mueve todo: alternarlo obligaría a colocar la página una vez por parte.
			const ways = all.map((one) => (before.get(one) ?? one.getBoundingClientRect().left) - one.getBoundingClientRect().left);
			all.forEach((one, nth) => {
				if (Math.abs(ways[nth]!) < 0.5) return;
				const it = one.animate([{ transform: `translateX(${ways[nth]}px)` }, { transform: 'none' }], { duration: ms, easing });
				moving.set(one, it);
				it.onfinish = () => moving.get(one) === it && moving.delete(one);
			});
		});
	});
}
