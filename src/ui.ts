import { sure } from './crm/vault';
import { mount, unmount } from 'svelte';
import App from './App.svelte';
import { holdWith } from './crm/files';
import type { BotzcoreKit } from './shell/plugin.ts';
import { route } from './shell/route.svelte.ts';
import { wearing } from './ui/looks.svelte.ts';
import Vistazo from './Vistazo.svelte';

// Vendebot Plus es un plugin de botzcore para la app Vendebot: su parte de página (`page`) recibe una caja, lo que botzcore le da a
// todo plugin (su kit). También le dice qué enseñar de sí, pero eso lo lee de la dirección (route.svelte.ts). Ocupa la página entera, con su propia barra, y mientras está pone su hoja de
// estilos y su temática en la página; al irse lo quita todo y la deja como estaba.

/** Su hoja de estilos: al compilar, aquí va escrita (vite.config.ts). */
const styles = '__ESTILOS_DE_PLUS__';

function dress(whole: boolean): () => void {
	const sheet = document.createElement('style');
	sheet.dataset.plus = 'estilos';
	sheet.textContent = styles;
	document.head.append(sheet);
	const bare = whole ? wearing.dress() : () => {};
	return () => {
		bare();
		sheet.remove();
	};
}

export default {
	page(into: HTMLElement, kit: BotzcoreKit): () => void {
		route.begin(kit);
		holdWith(sure(kit.kept));
		const undress = dress(route.own);
		const target = document.createElement('div');
		target.dataset.plus = route.own ? 'entero' : 'vistazo';
		into.append(target);
		let app: Record<string, unknown>;
		try {
			app = route.own ? mount(App, { target, props: { kit } }) : mount(Vistazo, { target, props: { kit } });
		} catch (wrong) {
			// Sin Plus, la página vuelve a ser como era, con la barra de quien lo muestra: si no, no habría por dónde salir.
			target.remove();
			undress();
			throw wrong;
		}
		return () => {
			void unmount(app);
			target.remove();
			undress();
		};
	}
};
