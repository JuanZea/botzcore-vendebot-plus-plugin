import { existsSync, readFileSync, writeFileSync } from 'node:fs';

// Las medidas, los tintes y los colores de @botzcore/ui, sacados de ella cada vez que se compila: copiados a mano se quedan atrás, y a sus
// piezas nuevas les falta entonces en qué apoyarse. La misma pieza vale para las tres apps: no sabe nada de ninguna.

/** Lo que es de la página entera y ya llega de ella por herencia: dicho otra vez, taparía lo que la persona haya elegido. */
const ofPage = new Set(['--dark', '--bar', '--under', '--radius']);
/** Las que dependen de la tinta: se vuelven a hacer donde un trozo de la app la cambia, que si no seguirían con la de fuera. */
const tinted = /var\(--color-/;

const bare = (css: string) => css.replace(/\/\*[\s\S]*?\*\//g, '');
/** Lo que hay entre las llaves de la primera regla que empieza así. */
function inside(css: string, start: string) {
	const from = css.indexOf('{', css.indexOf(`\n${start} {`)) + 1;
	if (!from) throw new Error(`@botzcore/ui ya no trae «${start}» en sus medidas: hay que mirar qué cambió.`);
	return css.slice(from, css.indexOf('\n}', from));
}
const said = (block: string) => [...block.matchAll(/(--[\w-]+):\s*([^;]+);/g)].map(([, name, value]) => [name!, value!.replace(/\s+/g, ' ').trim()] as const);
const rule = (on: string, all: (readonly [string, string])[]) => `${on} {\n${all.map(([name, value]) => `\t${name}: ${value};`).join('\n')}\n}\n`;

/** Escribe en `to` lo que se hereda. En una raíz en sombra (`host`) va todo; en la página, que ya lo trae, solo lo que hay que volver a hacer. */
export function inherit({ look, to, host, retint }: { look: string; to: string; host: boolean; retint: string }) {
	const css = `\n${bare(readFileSync(`${look}/look/tokens.css`, 'utf8'))}`;
	const own = said(inside(css, ':root')).filter(([name]) => !ofPage.has(name));
	let out = '/* Lo escribe scripts/hereda.ts al compilar, a partir de @botzcore/ui: no se cambia a mano. */\n';
	if (host) {
		out += rule('@theme', said(inside(css, '@theme')).filter(([name]) => name !== '--font-sans'));
		// La página puede no decir cuánto se abre la conversación.
		out += rule(':host', own.map(([name, value]) => [name, value.replace('var(--spread)', 'var(--spread, 0)')] as const));
	}
	// Lo que una temática pinta a su manera (la superficie, la luz) lo dice ella: aquí, solo los tintes.
	out += rule(retint, own.filter(([name, value]) => tinted.test(value) && name !== '--surface'));
	if (!existsSync(to) || readFileSync(to, 'utf8').replace(/\r\n/g, '\n') !== out) writeFileSync(to, out);
	return out;
}
