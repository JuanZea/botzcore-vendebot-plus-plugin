import { tick } from 'svelte';
import type { BotzcoreKit } from './plugin.ts';

// Dónde está Vendebot Plus. Vive bajo la dirección que botzcore da a cada plugin (`/plugin/plus/…`), y dentro lleva la suya:
// cada pantalla se abre en otra pestaña, y atrás y adelante funcionan. Las pantallas la leen como si estuvieran solas
// (`/bots?bot=…`) por los módulos `$app/state` y `$app/navigation` de aquí al lado.
//
// La mueve él mismo y no `kit.open`: quien lo muestra lo volvería a pintar entero en cada paso. A cada paso se le deja lo
// que quien lo muestra tenía apuntado en el historial, para que al volver desde otra página suya sepa que era esta.

type Url = URL;
type Kind = 'enter' | 'link' | 'goto' | 'popstate';
export type Move = { from: { url: Url } | null; to: { url: Url }; type: Kind; complete: Promise<void> };

const trim = (path: string) => path.replace(/\/+$/, '');

class Route {
	/** Dónde está, por dentro: `/conversaciones?con=…`. */
	url = $state.raw(new URL('/', location.origin));
	#base = '/plugin/plus';
	/** Cómo se llama el plugin para botzcore. */
	plugin = 'plus';
	/** Si se le dio la página entera, y no un hueco entre otras cosas. */
	own = false;
	readonly before = new Set<(move: Move) => void | Promise<void>>();
	readonly after = new Set<(move: Move) => void>();

	get base(): string {
		return this.#base;
	}

	/** Lo que hay en la barra del navegador, por dentro. */
	inner(to: Url = new URL(location.href)): Url {
		const path = trim(decodeURI(to.pathname));
		const within = path === this.#base || path.startsWith(`${this.#base}/`) ? path.slice(this.#base.length) : path;
		return new URL(`${within || '/'}${to.search}`, location.origin);
	}

	begin(kit: BotzcoreKit): void {
		const here = trim(decodeURI(location.pathname));
		// Por la dirección, y no por la ruta que se le da: quien lo muestra lo vuelve a pintar cuando algo suyo cambia, y esa ruta es la de
		// cuando se entró. Los pasos de aquí dentro no los sabe.
		this.plugin = kit.plugin.id;
		const base = `/plugin/${kit.plugin.id}`;
		const from = `${here}/`.indexOf(`${base}/`);
		this.own = from >= 0;
		this.#base = this.own ? here.slice(0, from) + base : base;
		if (this.own) this.url = this.inner();
	}

	/** Oye los enlaces y el historial mientras está a la vista. Deja de hacerlo con lo que devuelve. */
	listen(): () => void {
		const clicked = (event: MouseEvent) => {
			if (event.defaultPrevented || event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
			const link = (event.target as Element | null)?.closest?.('a');
			if (!link?.href || link.hasAttribute('download') || (link.target && link.target !== '_self')) return;
			const to = new URL(link.href);
			const path = trim(to.pathname);
			if (to.origin !== location.origin || !(path === this.#base || path.startsWith(`${this.#base}/`))) return;
			event.preventDefault();
			void this.#move(this.inner(to), 'link');
		};
		const moved = () => {
			const path = trim(decodeURI(location.pathname));
			if (path === this.#base || path.startsWith(`${this.#base}/`)) void this.#move(this.inner(), 'popstate');
		};
		// En el cuerpo: antes de que el enlace llegue a quien muestra la página, y también lo que se abre encima de todo.
		document.body.addEventListener('click', clicked);
		addEventListener('popstate', moved);
		return () => (document.body.removeEventListener('click', clicked), removeEventListener('popstate', moved));
	}

	go(to: string | Url): Promise<void> {
		return this.#move(new URL(to, this.url), 'goto');
	}

	async #move(to: Url, type: Kind): Promise<void> {
		const from = this.url;
		if (to.href === from.href) return;
		let done = () => {};
		const move: Move = { from: { url: from }, to: { url: to }, type, complete: new Promise((resolve) => (done = resolve)) };
		for (const hears of this.before) await hears(move);
		if (type !== 'popstate') history.pushState({ ...history.state }, '', this.real(to));
		this.url = to;
		await tick();
		done();
		for (const hears of this.after) hears(move);
	}

	/** La dirección de verdad de una de dentro. */
	real = (to: Url): string => `${this.#base}${to.pathname === '/' ? '' : to.pathname}${to.search}`;
}

/** Una, para toda la página. */
export const route = new Route();

/** La dirección de una pantalla, para un enlace. Lo que no es de aquí se queda como está. */
export const at = (to: string): string => (to.startsWith('/') ? route.real(new URL(to, location.origin)) : to);
