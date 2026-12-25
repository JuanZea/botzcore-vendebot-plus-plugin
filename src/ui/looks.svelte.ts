// Las temáticas: cada una es un aspecto entero (colores, letra, esquinas, fondo), en claro y en oscuro. La que se lleva va
// en la raíz de la página (`data-look`), que es por lo que se guían los estilos (routes/layout.css y routes/zeller.css), y
// la pone antes de dibujar nada lo que corre src/app.html. Una nueva es una hoja de estilos y una línea aquí.

export type Look = 'botzcore' | 'zeller';
/** `shown` son sus colores, para enseñarla en pequeño lleve la página la que lleve. */
export const looks: { value: Look; label: string; said: string; bar: [light: string, dark: string]; paper: [light: string, dark: string]; shown: Record<'page' | 'bar' | 'side' | 'card' | 'ours' | 'line' | 'accent', string> }[] = [
	{
		value: 'botzcore',
		label: 'botzcore',
		said: 'Papel gris y discreto, como el resto de botzcore.',
		bar: ['#ffffff', '#26262a'],
		paper: ['#e9e9eb', '#2b2b2f'],
		shown: { page: 'light-dark(#e4e4e6, #2b2b2f)', bar: 'light-dark(#ffffff, #232327)', side: 'light-dark(#ffffff, #232327)', card: 'light-dark(#ffffff, #3a3a40)', ours: 'light-dark(#d8f0e2, #1d4737)', line: 'light-dark(#c9c9ce, #55555c)', accent: 'light-dark(#1f1f23, #e7e7ea)' }
	},
	{
		value: 'zeller',
		label: 'Zeller',
		said: 'Verde bosque, crema y lima, como papel plegado.',
		bar: ['#0e2c1c', '#153f28'],
		paper: ['#f2efe2', '#131513'],
		shown: { page: 'light-dark(#f2efe2, #131513)', bar: 'light-dark(#0e2c1c, #153f28)', side: 'light-dark(#0e2c1c, #153f28)', card: 'light-dark(#fbfaf3, #212421)', ours: 'light-dark(#d3e8b6, #1c5836)', line: 'light-dark(#c5cdb4, #474c46)', accent: '#aede5f' }
	}
];

const kept = { look: 'vendebot-plus:tematica', wall: 'vendebot-plus:fondo', glass: 'vendebot-plus:cristal' };
const had = (key: string) => {
	try {
		return localStorage.getItem(key);
	} catch {
		return null;
	}
};
const keep = (key: string, value: string) => {
	try {
		localStorage.setItem(key, value);
	} catch {
		// Sin sitio donde guardarlo, dura lo que dure la página.
	}
};

class Looks {
	#worn = $state<Look>(had(kept.look) === 'zeller' ? 'zeller' : 'botzcore');
	/** Si detrás de los chats hay dibujitos, o el fondo es liso. */
	#drawn = $state(had(kept.wall) !== 'liso');

	/** Si lo que flota en el teléfono es de cristal, o sólido. */
	#clear = $state(had(kept.glass) !== 'solido');

	/** Viste la página mientras Plus está en ella. La deja como estaba con lo que devuelve. */
	dress(): () => void {
		const root = document.documentElement;
		Object.assign(root.dataset, { look: this.#worn, wall: this.#drawn ? 'dibujos' : 'liso', glass: this.#clear ? 'liquido' : 'solido' });
		const metas = [...document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"][data-theme]')].map((meta) => [meta, meta.content] as const);
		return () => {
			for (const name of ['look', 'wall', 'glass', 'aloft']) delete root.dataset[name];
			for (const [meta, content] of metas) meta.content = content;
		};
	}

	get worn() {
		return this.#worn;
	}
	set worn(look: Look) {
		this.#worn = look;
		document.documentElement.dataset.look = look;
		keep(kept.look, look);
	}
	get clear() {
		return this.#clear;
	}
	set clear(clear: boolean) {
		this.#clear = clear;
		document.documentElement.dataset.glass = clear ? 'liquido' : 'solido';
		keep(kept.glass, clear ? 'liquido' : 'solido');
	}
	get drawn() {
		return this.#drawn;
	}
	set drawn(drawn: boolean) {
		this.#drawn = drawn;
		document.documentElement.dataset.wall = drawn ? 'dibujos' : 'liso';
		keep(kept.wall, drawn ? 'dibujos' : 'liso');
	}
}

export const wearing = new Looks();

/** El papel de la temática que se lleva, en claro o en oscuro. */
export const paperNow = (dark: boolean) => looks.find((one) => one.value === wearing.worn)!.paper[dark ? 1 : 0];

/** De qué color tiñe el navegador sus bordes: del de la barra, o del papel en el teléfono, que no la tiene. */
export function tint(phone: boolean) {
	const { bar, paper } = looks.find((one) => one.value === wearing.worn)!;
	for (const meta of document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"][data-theme]')) meta.content = (phone ? paper : bar)[meta.dataset.theme === 'dark' ? 1 : 0];
}
