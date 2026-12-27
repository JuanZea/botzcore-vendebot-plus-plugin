import { SvelteMap } from 'svelte/reactivity';

// Una cara quieta es la misma en todas partes: la de botzcore se dibuja una vez, con sus 144 piezas, se le hace un retrato, y donde no se
// mueve se pone el retrato. Es su mismo dibujo con sus mismos estilos, así que se ve igual a cualquier tamaño; pero cuesta como una foto.

const kept = new SvelteMap<string, string>();
const taking = new Set<string>();

/** Con qué colores se ve la página: con otros, el retrato es otro. */
let ink = $state('');
let probe: HTMLElement | undefined;
function colorOf(value: string): string {
	probe!.style.color = '';
	probe!.style.color = value;
	return probe!.style.color ? getComputedStyle(probe!).color : '';
}
function look() {
	if (!probe) {
		probe = document.createElement('i');
		probe.hidden = true;
	}
	const home = document.querySelector('.plus') ?? document.body;
	if (probe.parentElement !== home) home.append(probe);
	ink = `${colorOf('var(--color-ink)')} ${colorOf('var(--color-page)')}`;
}
/** Está al tanto de si cambian. */
export function watchInk(): () => void {
	look();
	const soon = () => requestAnimationFrame(look);
	const dark = matchMedia('(prefers-color-scheme: dark)');
	dark.addEventListener('change', soon);
	const seen = new MutationObserver(soon);
	seen.observe(document.documentElement, { attributes: true });
	return () => (dark.removeEventListener('change', soon), seen.disconnect(), probe?.remove());
}

/** El retrato de una cara a ese tamaño, si ya se hizo. A partir de 48 píxeles se le ven más detalles. */
export const portraitKey = (look: object, size: number) => `${ink}|${size >= 48}|${JSON.stringify(look)}`;
export const portraitOf = (key: string): string | undefined => (ink ? kept.get(key) : undefined);

let styles: { scope: string; css: string; names: string[] } | undefined;
/** Las reglas de estilo de esa cara, y los valores de fuera que usan. */
function rulesFor(scope: string) {
	if (styles?.scope === scope) return styles;
	const out: string[] = [];
	for (const sheet of [...document.styleSheets, ...document.adoptedStyleSheets]) {
		let rules: CSSRuleList;
		try {
			rules = sheet.cssRules;
		} catch {
			continue;
		}
		for (const rule of rules) if (rule instanceof CSSStyleRule && rule.selectorText.includes(scope) && !rule.selectorText.includes(':not(.still)')) out.push(rule.cssText);
	}
	const css = out.join('\n');
	return (styles = { scope, css, names: [...new Set([...css.matchAll(/var\((--[\w-]+)/g)].map((one) => one[1]!))] });
}

/** Le hace el retrato a la que está dibujada ahí. Si algo no sale, se sigue viendo la de siempre. */
export async function take(host: Element, key: string): Promise<void> {
	if (kept.has(key) || taking.has(key)) return;
	taking.add(key);
	try {
		const avatar = host.querySelector<HTMLElement>('.avatar.still');
		const drawing = avatar?.querySelector('svg');
		const scope = avatar && [...avatar.classList].find((one) => one.startsWith('svelte-'));
		if (!avatar || !drawing || !scope) return;
		const { css, names } = rulesFor(scope);
		if (!css) return;
		const seen = getComputedStyle(avatar);
		const inline = [...avatar.style].filter((one) => one.startsWith('--'));
		const values = [...new Set([...names, ...inline])].flatMap((name) => {
			const value = seen.getPropertyValue(name).trim();
			if (!value) return [];
			// Los colores que dependen de si es claro u oscuro se dejan ya decididos: dentro de una imagen no se sabría.
			return [`${name}:${/light-dark|var\(|color-mix/.test(value) ? colorOf(value) || value : value}`];
		});
		const inner = drawing.cloneNode(true) as SVGElement;
		inner.setAttribute('width', '48');
		inner.setAttribute('height', '48');
		inner.querySelectorAll('.extra').forEach((one) => getComputedStyle(drawing.querySelector(`.${[...one.classList].filter((name) => /^[a-z]+$/.test(name)).join('.')}`) ?? one).opacity === '0' && one.remove());
		const body = new XMLSerializer().serializeToString(inner).replace(/<!--.*?-->/g, '');
		const box = drawing.getAttribute('viewBox') ?? '0 0 48 48';
		const text = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${box}" width="192" height="192" overflow="visible"><style>${css.replace(/&/g, '&amp;').replace(/</g, '&lt;')}</style><g class="${avatar.getAttribute('class')}" data-mood="${avatar.dataset.mood}" data-pastime="${avatar.dataset.pastime}" style="${values.join(';').replace(/"/g, '&quot;')};color:${seen.color}">${body}</g></svg>`;
		const url = URL.createObjectURL(new Blob([text], { type: 'image/svg+xml' }));
		const image = new Image();
		image.src = url;
		await image.decode();
		kept.set(key, url);
	} catch {
		// Se queda la dibujada.
	} finally {
		taking.delete(key);
	}
}
