import { plainOf } from './asking';

// Lo que hace falta para decidir sin abrir el chat. Una pregunta de tres palabras no dice qué pidió el cliente ni qué se habló, pero el bot ya lo
// contó: en el mismo mensaje, o en los de antes. Aquí se busca lo que dijo de ese cliente, y nada de los demás.

/** El caso, contado por el bot en pocas palabras. */
export type Brief = {
	/** Qué pasa: quién es, qué pidió, cuánto, para cuándo y qué falta. */
	pasa?: string;
	/** Lo último que dijo el cliente, tal cual. */
	dijo?: string;
	/** Qué haría el bot, y por qué. */
	propone?: string;
	/** Qué hará con un Sí y con un No. */
	si?: string;
	no?: string;
};
export type Mention = { at: number; by: 'person' | 'bot'; text: string };
type Said = { id: string; at: number; by: 'person' | 'bot'; text: string; who?: string; sender?: unknown };
export type Subject = { names: string[]; words: Set<string> };

const flat = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
const empty = new Set('para como esta este esto esos esas ellos ella cuando donde cual cuales quieres puedo tengo tiene hago hace haga sobre entre desde hasta todo toda todos todas algo otra otro otros otras solo tambien quiere confirmo confirmar agendo agendar pedido cliente clientes entrega manana lunes martes miercoles jueves viernes sabado domingo'.split(' '));
/** Lleva mayúscula y no es de nadie. */
const things = new Set('whatsapp instagram facebook messenger marketplace nequi daviplata bancolombia plus vendebot botzcore home google meta tiktok lunes martes miercoles jueves viernes sabado domingo enero febrero marzo abril mayo junio julio agosto septiembre octubre noviembre diciembre'.split(' '));
const wordsOf = (text: string) => new Set((flat(text).match(/[\p{L}\p{N}]+/gu) ?? []).filter((one) => (one.length > 3 || /^\d{3,}$/.test(one)) && !empty.has(one)));
const properIn = (text: string) => (text.match(/(?<=[\p{L}\p{N},;] )\p{Lu}\p{L}{2,}/gu) ?? []).map(flat).filter((one) => !things.has(one));

/** De quién va una pregunta: los nombres que da, o si no los da, sus palabras. */
export function subjectOf({ title = '', ask, hint = '' }: { title?: string; ask: string; hint?: string }): Subject {
	const first = title.split(' ')[0]!;
	const its = /^\p{Lu}\p{L}+ \p{Lu}/u.test(title) && !things.has(flat(first)) ? [flat(first)] : [];
	const asked = properIn(ask);
	return { names: [...new Set([...its, ...(asked.length || its.length ? asked : properIn(` ${hint}`))])], words: wordsOf(`${title} ${ask}`) };
}
const whole = (text: string, name: string) => new RegExp(`(?<![\\p{L}\\p{N}])${name}(?![\\p{L}\\p{N}])`, 'u').test(text);
function isAbout(text: string, { names, words }: Subject): boolean {
	const its = flat(text);
	if (names.length) return names.some((name) => whole(its, name));
	const has = wordsOf(text);
	const both = [...words].filter((one) => has.has(one)).length;
	return both >= 2 && both / words.size >= 0.4;
}

/** Hasta donde quepa, por frases enteras. */
export function clipped(text: string, most: number): string {
	if (text.length <= most) return text;
	const cut = text.slice(0, most);
	const end = Math.max(cut.lastIndexOf('. '), cut.lastIndexOf('? '), cut.lastIndexOf('! '), cut.lastIndexOf('\n'));
	return end > most * 0.5 ? cut.slice(0, end + 1).trim() : `${cut.replace(/\s+\S*$/, '')}…`;
}
/** Lo que un mensaje dice de eso: el bloque que lo nombra al empezar, entero; de los demás, solo las líneas que lo nombran. */
export function partsAbout(text: string, subject: Subject, most = 420): string {
	const out: string[] = [];
	for (const block of plainOf(text.split('<!--botz:')[0]!).split(/\n{2,}/)) {
		const lines = block.split('\n').map((one) => one.trim()).filter(Boolean);
		const its = lines[0] && isAbout(lines[0], subject) && (lines.length < 2 || lines[0].length < 60) ? lines : lines.filter((one) => isAbout(one, subject));
		// Lo que se pregunta ya se lee en la tarjeta.
		out.push(...its.filter((one) => !/^¿[^?]*\?$/.test(one) && one.length > 12));
	}
	return clipped(out.join('\n'), most);
}
/** Lo que se había dicho antes de lo mismo, de lo más nuevo a lo más viejo. */
export function mentionsOf(said: Said[], subject: Subject, before: number, known: string, most = 3): Mention[] {
	const out: Mention[] = [];
	const seen = [flat(known)];
	for (const one of said.toReversed()) {
		if (one.at >= before || one.who === 'botzcore:desktop' || one.sender) continue;
		const text = partsAbout(one.text.replace(/^Sobre «([^»]*)»: /, '$1 → '), subject, 260);
		const key = flat(text);
		if (!text || seen.some((it) => it.includes(key) || (it.length > 24 && key.includes(it)))) continue;
		seen.push(key);
		out.push({ at: one.at, by: one.by, text });
		if (out.length === most) break;
	}
	return out;
}

const line = (value: unknown, most: number) => (typeof value === 'string' ? clipped(plainOf(value).replace(/\s+/g, ' ').trim(), most) : '');
/** Lo que contó un bot de un caso, si contó algo. */
export function briefIn(value: unknown): Brief | undefined {
	if (typeof value !== 'object' || !value) return;
	const { pasa, dijo, propone, si, no } = value as Record<string, unknown>;
	const out: Brief = {};
	for (const [key, text] of [['pasa', line(pasa, 420)], ['dijo', line(dijo, 240).replace(/^[«"“]+|[»"”]+$/g, '')], ['propone', line(propone, 240)], ['si', line(si, 160)], ['no', line(no, 160)]] as const) if (text) out[key] = text;
	return Object.keys(out).length ? out : undefined;
}
