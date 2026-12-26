import { gzipSync } from 'node:zlib';
import { minifySync, type Plugin } from 'vite';

// Lo que hace que la app llegue antes. botzcore la manda entera cada vez que se abre, sin comprimir y en letras (un tercio más de lo
// que pesa), así que lo que se nota al abrirla es su peso. La misma pieza vale para las tres apps: no sabe nada de ninguna.

/** Los que saben leer código de programar, que la librería trae todos y aquí nadie escribe: sin ellos se ve igual, sin colores. */
const codes = /^@codemirror\/(lang-(html|css|javascript|php|python|sql|yaml)|legacy-modes\/mode\/\w+)$/;
const none = '\0sin-lenguaje:';
export const withoutCode: Plugin = {
	name: 'ligero-sin-lenguajes',
	enforce: 'pre',
	resolveId: (id, by = '') => (codes.test(id) ? `${none}${by.includes('lang-markdown') ? 'dentro:' : ''}${id}` : undefined),
	load(id) {
		if (!id.startsWith(none)) return;
		// `lang-markdown` pide el de HTML al empezar, para el que haya entre lo escrito: con uno que no lee nada, lo deja como texto.
		const of = id.includes('dentro:') ? `() => ({ language: {}, support: [] })` : `() => ({})`;
		return `const of = ${of}; export { of as html, of as css, of as javascript, of as php, of as python, of as sql, of as yaml }; export const yamlFrontmatter = ({ content }) => content, htmlCompletionSource = () => null, shell = undefined, powerShell = undefined;`;
	}
};

/**
 * Bytes escritos con las 91 letras que no hay que marcar entre comillas, 13 bits cada dos: un 23 % más largo que ellos, y no el 33 % de
 * base64. Con un módulo de un mega son casi cien kilos menos por la línea.
 */
export function written(bytes: Uint8Array): string {
	const letter = (n: number) => String.fromCharCode(n + (n > 56 ? 36 : 35));
	let [out, held, bits] = ['', 0, 0];
	const pair = (n: number) => (out += letter(n % 91) + letter(Math.floor(n / 91)));
	for (const byte of bytes) {
		held |= byte << bits;
		if ((bits += 8) < 13) continue;
		pair(held & 8191);
		held >>= 13;
		bits -= 13;
	}
	if (bits) pair(held);
	return out;
}

/** Cómo se leen: va tal cual dentro del módulo comprimido. */
export const reader = `(text, size) => {
	const bytes = new Uint8Array(size), at = (i) => { const c = text.charCodeAt(i); return c - (c > 92 ? 36 : 35); };
	for (let i = 0, n = 0, held = 0, bits = 0; n < size; ) {
		if (bits < 8) { held |= (at(i++) + at(i++) * 91) << bits; bits += 13; }
		bytes[n++] = held; held >>= 8; bits -= 8;
	}
	return bytes;
}`;

/**
 * El módulo entero, comprimido dentro de otro que solo lo abre. Entrega las mismas partes (`parts`), que se dibujan en cuanto está
 * abierto; si para entonces ya no hacen falta, no se dibujan.
 */
export const packed = (parts: string[]): Plugin => ({
	name: 'ligero-comprimido',
	enforce: 'post',
	generateBundle: {
		order: 'post',
		handler(_, bundle) {
			for (const one of Object.values(bundle)) {
				if (one.type !== 'chunk' || !one.isEntry) continue;
				// Un módulo hecho como librería llega con sus espacios y sus nombres largos: aquí se le quitan antes de comprimirlo.
				const small = minifySync(one.fileName, one.code, { module: true, compress: { target: 'es2023' }, mangle: { toplevel: true }, codegen: { removeWhitespace: true, legalComments: 'none' } });
				if (small.errors.length) throw new Error(small.errors[0]!.message);
				const inside = gzipSync(small.code, { level: 9 });
				one.code = `let all;
const read = ${reader};
const open = () => (all ??= (async () => {
	const bytes = read(${JSON.stringify(written(inside))}, ${inside.length});
	const code = await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).blob();
	const at = URL.createObjectURL(new Blob([code], { type: 'text/javascript' }));
	try { return (await import(/* @vite-ignore */ at)).default; } finally { URL.revokeObjectURL(at); }
})());
const part = (name) => (into, kit, path) => {
	let gone = false, undo;
	open().then((parts) => { if (!gone) undo = parts[name](into, kit, path); }).catch((wrong) => {
		all = undefined;
		console.error(wrong);
		if (gone) return;
		const said = document.createElement('p');
		said.textContent = 'No se pudo abrir. Vuelve a cargar la página.';
		said.style.cssText = 'padding:3rem 1rem;text-align:center;font-size:.875rem';
		into.append(said);
		undo = () => said.remove();
	});
	return () => { gone = true; undo?.(); };
};
export default { ${parts.map((name) => `${name}: part(${JSON.stringify(name)})`).join(', ')} };
`;
			}
		}
	}
});
