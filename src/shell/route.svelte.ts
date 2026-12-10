import type { BotzcoreKit } from './plugin.ts';

// Dónde está Vendebot Plus: qué sección se ve (`path`: «», «bots», «ajustes/datos», «catalogo/…»). Lo lleva él
// mismo, porque lo que botzcore le da a un plugin (su kit) solo deja pedir ir a un sitio suyo (`open`), y no avisa
// de cuándo cambia la dirección.
//
// Donde quien lo muestra le da una dirección propia (su vista, `/plus/…`), la sigue: cada sección tiene la suya, se
// puede abrir en otra pestaña, y atrás y adelante funcionan. Donde no (dentro de una caja, sin dirección), la
// sección cambia aquí dentro y nada más.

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
