import { mount, unmount } from 'svelte';
import plus from './plus.css?inline';
import App from './App.svelte';
import type { Parts } from './kit.ts';

// Lo que Vendebot Plus le da a Vendebot (kit.ts): su página entera. Se pinta en una raíz en sombra propia, para que
// sus estilos no toquen los de Vendebot ni los de Vendebot los suyos. Los colores y el tema sí llegan de la página,
// los de botzcore (@botzcore/ui), porque las variables de CSS cruzan la sombra.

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

const parts: Parts = {
	page(into, kit, path) {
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
		(globalThis as { __vendebotPlusAtop?: HTMLElement }).__vendebotPlusAtop = atop;
		const app = mount(App, { target, props: { go: kit, path, root } });
		return () => {
			void unmount(app);
			host.remove();
			delete (globalThis as { __vendebotPlusAtop?: HTMLElement }).__vendebotPlusAtop;
		};
	}
};

export default parts;

/** Para qué versión del contrato de Vendebot está escrito (kit.ts): Vendebot deja fuera al que habla uno posterior al suyo. */
export { speaks } from './kit.ts';
