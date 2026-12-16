import { sized } from './lib/size.ts';
import { mount, unmount } from 'svelte';
import plus from './plus.css?inline';
import App from './App.svelte';
import Vistazo from './Vistazo.svelte';
import { made } from './shell/go.svelte.ts';
import type { BotzcoreKit } from './shell/plugin.ts';
import { route } from './shell/route.svelte.ts';

// Vendebot Plus es un plugin de botzcore para la app Vendebot, como cualquier otro: su parte de página (`page`) recibe
// una caja, lo que botzcore le da a todo plugin (su kit) y qué enseñar de sí (`path`). Con eso basta: todo lo demás
// lo trae él (src/shell): hablar con los motores de la persona, sus bots y conversaciones, sus negocios, sus otros
// plugins. Se pinta en una raíz en sombra propia, para que sus estilos no toquen los de la página ni los de la página
// los suyos. Los colores y el tema sí llegan de la página, los de botzcore (@botzcore/ui), porque las variables de
// CSS cruzan la sombra.

/**
 * Cada `rem` de la hoja, en el tamaño base con que se diseñó Vendebot Plus (--plus-rem, 14px), y no en el de la
 * página (16px). Menos en las condiciones de @media y @container, que miden la ventana y donde `var()` no vale.
 */
const measured = (css: string) =>
	css.replace(/(@(?:media|container)[^{]*)|(-?(?:\d+\.?\d*|\.\d+))rem\b/g, (_, condition: string | undefined, size: string) =>
		condition ?? `calc(${size} * var(--plus-rem, 14px))`
	);

let sheet: CSSStyleSheet | undefined;
function styles(): CSSStyleSheet {
	if (sheet) return sheet;
	const css = measured(plus);
	// Las propiedades registradas (@property) no valen dentro de una sombra: se registran en la página, una vez.
	const registered = css.match(/@property\s+[^{]+\{[^}]*\}/g) ?? [];
	if (registered.length && !document.getElementById('vendebot-plus-properties')) {
		const style = document.createElement('style');
		style.id = 'vendebot-plus-properties';
		style.textContent = registered.join('\n');
		document.head.append(style);
	}
	sheet = new CSSStyleSheet();
	sheet.replaceSync(css);
	return sheet;
}

const parts: { page(into: HTMLElement, kit: BotzcoreKit, path: string): () => void } = {
	page(into, kit, path) {
		// Dónde está: lo lleva él mismo desde aquí (route.svelte.ts). Lo demás vive con la página, no con cada pintada.
		route.begin(kit, path);
		// La sombra va en un elemento propio dentro de la caja que da Vendebot, que es suya.
		const host = document.createElement('div');
		const root = host.attachShadow({ mode: 'open' });
		root.adoptedStyleSheets = [styles()];
		const target = document.createElement('div');
		// Encima de todo lo demás, dentro de la sombra: donde las piezas de botzcore abren sus menús y visores (vite.config.ts).
		const atop = document.createElement('div');
		atop.className = 'plus plus-atop';
		root.append(target, atop);
		into.append(host);
		sized(host);
		(globalThis as { __vendebotPlusAtop?: HTMLElement }).__vendebotPlusAtop = atop;
		// Con dirección propia, entero; en una caja de quien lo muestra (sus ajustes), un vistazo y por dónde abrirlo entero.
		const go = made(kit);
		const app = route.own ? mount(App, { target, props: { go, path: route.path, root } }) : mount(Vistazo, { target, props: { go, whole: (to?: string) => route.whole(to) } });
		return () => {
			void unmount(app);
			host.remove();
			delete (globalThis as { __vendebotPlusAtop?: HTMLElement }).__vendebotPlusAtop;
		};
	}
};

export default parts;
