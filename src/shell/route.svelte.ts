import type { BotzcoreKit } from './plugin.ts';

// Dónde está Vendebot Plus: qué sección se ve (`path`: «», «bots», «ajustes/datos», «catalogo/…»). Lo lleva él
// mismo, porque lo que botzcore le da a un plugin (su kit) solo deja pedir ir a un sitio suyo (`open`), y no avisa
// de cuándo cambia la dirección.
//
// Donde quien lo muestra le da una dirección propia (su página, `/plugin/plus/…`), la sigue: cada sección tiene la
// suya, se puede abrir en otra pestaña, y atrás y adelante funcionan. Donde no (dentro de una caja, sin dirección),
// no se ve entero sino de un vistazo (Vistazo.svelte), y de aquí sale la dirección de su página entera (`whole`).

const clean = (path = '') => path.replace(/^\/+|\/+$/g, '');

class Route {
	/** La sección que se ve. */
	path = $state('');
	/** La dirección de su primera página, donde la tiene: `/plus`. */
	#base?: string;
	#kit?: BotzcoreKit;
	#heard = false;

	/** Empieza donde quien lo muestra dijo, cada vez que lo pinta. */
	begin(kit: BotzcoreKit, path: string): void {
		this.#kit = kit;
		this.path = clean(path);
		// Tiene dirección propia si la de la página acaba en su nombre y lo que se le dijo que enseñara.
		const at = decodeURI(location.pathname).replace(/\/+$/, '');
		const tail = this.path ? `/${this.path}` : '';
		this.#base = at.endsWith(`/${kit.plugin.id}${tail}`) ? at.slice(0, at.length - tail.length) : undefined;
		if (this.#heard) return;
		this.#heard = true;
		// Atrás y adelante: la dirección ya cambió, y quien lo muestra puede no volver a pintarlo.
		addEventListener('popstate', () => {
			const base = this.#base;
			if (base === undefined) return;
			const now = decodeURI(location.pathname).replace(/\/+$/, '');
			if (now === base || now.startsWith(`${base}/`)) this.path = clean(now.slice(base.length));
		});
	}

	/** Si tiene dirección propia: si no, está en una caja dentro de otra cosa (los ajustes de quien lo muestra). */
	get own(): boolean {
		return this.#base !== undefined;
	}

	/**
	 * La dirección de una sección en su página entera, esté donde esté ahora: la que botzcore y sus apps le dan a cada
	 * plugin, `/plugin/<id>/…`. Para salir de la caja hacia ella.
	 */
	whole(to = ''): string {
		const path = clean(to);
		const first = this.#base ?? `/plugin/${this.#kit?.plugin.id ?? ''}`;
		return path ? `${first}/${path}` : first;
	}

	/** La dirección de su primera página: a donde se vuelve al cargar la página de nuevo. */
	get root(): string {
		return this.#base ?? location.pathname;
	}

	/** La dirección de una sección, para un enlace: la de verdad, donde la hay. */
	href(to = ''): string {
		const path = clean(to);
		if (this.#base === undefined) return '#';
		return path ? `${this.#base}/${path}` : this.#base || '/';
	}

	/** Va a una sección. Con dirección propia, se le pide a quien lo muestra que la cambie; sin ella, cambia aquí. */
	open(to = ''): void {
		const path = clean(to);
		if (path === this.path) return;
		this.path = path;
		if (this.#base !== undefined) this.#kit?.open(path);
	}
}

/** Una, para toda la página. */
export const route = new Route();
