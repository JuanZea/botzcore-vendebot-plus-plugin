import { stepsIn } from '../shell/asked';
import type { Word } from '../shell/heart.svelte';
import { about, bare } from '../shell/sent';
import { hintOf, plainOf, questionIn, sideOf, tight } from './asking';
import { partsAbout, subjectOf, type Brief } from './context';
import { nameOf, remembers } from './listing';

// Lo que un bot preguntó y dejó atrás para seguir con lo suyo. botzcore solo enseña la pregunta con que acaba su último mensaje: en cuanto
// atiende a otro cliente ya no es lo último, y nadie se la recuerda a la persona. Aquí se sacan de lo que dijo, y se sabe cuáles se contestaron.

export type Due = {
	id: string;
	bot: string;
	at: number;
	/** De qué va, si se preguntó junto a otras. */
	title?: string;
	ask: string;
	hint: string;
	/** Lo que dijo antes, para entenderla. */
	lead?: string;
	options: string[];
	urgent: boolean;
	/** No basta un Sí o un No, y no da a elegir. */
	open?: boolean;
	/** Hasta cuándo sirve contestarla, si el bot lo dijo. */
	limit?: number;
	/** El caso, contado por el bot. */
	brief?: Brief;
	/** Lo que dijo de cada opción, y cuál recomienda. */
	details?: Record<string, string>;
	best?: string;
	/** De qué mensaje sale, y en qué conversación. */
	from?: { session: string; message: string };
};

/** Lo dijo la persona, y no un aviso de su escritorio ni otro bot. */
const isPerson = (one: Word) => one.by === 'person' && one.who !== 'botzcore:desktop' && !one.sender;

/** Las de un mensaje que trae varias: con un Sí para todas no se sabría a cuál va. */
export function stepsOf(bot: string, text: string) {
	return stepsIn(text)?.map(({ title, text: own, choices: { options, multiple, recommended } }) => {
		const plain = plainOf(own);
		const ask = /^.*?\?(?=\s|$)/s.exec(plain)?.[0] ?? plain;
		// Lo que contó de ese cliente antes de preguntar, y lo que añadió a la pregunta.
		const lead = [partsAbout(text, subjectOf({ title, ask, text }), 900), plain.slice(ask.length).trim()].filter(Boolean).join('\n');
		const details = Object.fromEntries(options.flatMap((one) => (one.detail ? [[one.label, plainOf(one.detail)]] : [])));
		return { id: nameOf(bot, `${title} ${ask}`), title, ask: tight(ask), lead, options: options.map((one) => one.label), multiple, ...(Object.keys(details).length && { details }), ...(options[recommended] && { best: options[recommended].label }) };
	});
}
/** Si dos opciones son un Sí y un No, cuál es cuál. */
export function sidesOf(options: string[]): { yes: string; no: string } | undefined {
	if (options.length !== 2) return;
	const [yes, no] = (['yes', 'no'] as const).map((side) => options.filter((one) => sideOf(one) === side));
	return yes!.length === 1 && no!.length === 1 ? { yes: yes![0]!, no: no![0]! } : undefined;
}

/** Lo ya leído de cada mensaje: no cambia, y se vuelve a mirar cada vez que el bot dice algo. */
const read = new Map<string, Due[]>();
/** Lo que pregunta un mensaje. Lo que solo ofrece, lo que propone recordar y la petición de su escritorio no se guardan: eso ya se ve aparte. */
export function duesIn(bot: string, session: string, { id, at, text }: Pick<Word, 'id' | 'at' | 'text'>): Due[] {
	const had = read.get(id);
	if (had) return had;
	const base = { bot, at, urgent: false, from: { session, message: id } };
	const steps = stepsOf(bot, text);
	const got = steps || text.includes('<!--botz:desktop') ? undefined : questionIn(text);
	const out: Due[] = steps
		? steps.map(({ id, title, ask, lead, options, details, best }) => ({ ...base, id, title, ask, hint: title, ...(lead && { lead }), options, ...(details && { details }), ...(best && { best }) }))
		: !got || got.offer || remembers(got.ask)
			? []
			: [{ ...base, id: `m:${id}`, ask: tight(got.ask), hint: hintOf(got.lead, got.ask), ...(got.lead && { lead: got.lead }), options: got.options, ...(got.kind === 'abierta' && { open: true }) }];
	if (read.size > 600) read.clear();
	read.set(id, out);
	return out;
}

/** Cómo se cita al contestarla: con su nombre o, si es corta y no dice de quién, con lo que dijo antes. */
export const citeOf = ({ title, ask, hint }: { title?: string; ask: string; hint?: string }): string => (title ? `${title} — ${ask}` : hint && ask.length < 36 && !namesIn(ask).length ? `${hint}. ${ask}` : ask);
/** Si un mensaje la contesta citándola, como se cita ahora o como se citaba antes: solo la pregunta. */
const cites = (text: string, one: Due): boolean =>
	!!about(text, citeOf(one)) ||
	(!one.title && about(text, one.ask) === true && (bare(/«([^»]*)»/.exec(text.split('\n')[0]!)?.[1] ?? '') === bare(one.ask) || text.split('\n').some((line) => line.startsWith('- ') && bare(line).startsWith(bare(one.ask)))));

const empty = new Set('para como esta este esto esos esas ellos ella cuando donde cual cuales quieres puedo tengo tiene hago hace haga sobre entre desde hasta todo toda todos todas algo otra otro otros otras solo tambien'.split(' '));
const flat = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '');
const wordsIn = (text: string) => new Set((flat(text).toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? []).filter((one) => (one.length > 3 || /\d/.test(one)) && !empty.has(one)));
/** Los nombres propios: lo que lleva mayúscula sin empezar frase. */
const namesIn = (text: string) => (flat(text).match(/(?<=[\p{L}\p{N},;] )\p{Lu}\p{L}+/gu) ?? []).map((one) => one.toLowerCase());
/** Si una pregunta nueva es la de antes dicha de otra forma: habla de lo mismo, y de todos los que nombraba la otra. */
export function alike(old: Due, fresh: Due): boolean {
	if (old.title && fresh.title && !bare(old.title).includes(bare(fresh.title)) && !bare(fresh.title).includes(bare(old.title))) return false;
	const whole = flat(`${fresh.title ?? ''} ${fresh.hint} ${fresh.ask}`).toLowerCase();
	if (namesIn(`${old.hint}. ${old.ask}`).some((name) => !whole.includes(name))) return false;
	if (bare(old.ask) === bare(fresh.ask)) return true;
	const [a, b] = [old, fresh].map((one) => wordsIn(one.ask));
	const both = [...a!].filter((one) => b!.has(one)).length;
	return both > 1 && both / Math.min(a!.size, b!.size) >= 0.6;
}

/** Lo que se dijo de una en la respuesta de botzcore a varias, «Título — respuesta»: nada, si no la nombra. */
const saidOf = (text: string, title?: string) => (title ? text.split(/\n\n+/).find((one) => one.startsWith(`${title} — `))?.slice(title.length + 3).trim() : undefined);
/**
 * Si ya se contestó. Lo primero que dice la persona después de un mensaje contesta a lo que preguntaba, salvo que hable de otra pregunta o
 * deje alguna sin responder; lo que diga más tarde, solo si la nombra.
 */
export function settled(one: Due, spoken: Word[]): boolean {
	if (!one.from) return false;
	const at = spoken.findIndex((it) => it.id === one.from!.message);
	const later = at < 0 ? spoken.filter((it) => it.at > one.at) : spoken.slice(at + 1);
	if (later.some((it) => isPerson(it) && cites(it.text, one))) return true;
	const next = at < 0 ? undefined : later[0];
	if (!next || !isPerson(next) || about(next.text, '-') !== undefined) return false;
	const its = duesIn(one.bot, one.from.session, spoken[at]!);
	const said = saidOf(next.text, one.title);
	return said === undefined ? !its.some((other) => saidOf(next.text, other.title) !== undefined) : said !== 'Sin responder';
}
/** Lo que se preguntó desde entonces, no es lo último que se dijo y sigue sin respuesta. `going`, lo que ya va de camino. */
export function passedIn(bot: string, session: string, spoken: Word[], since: number, going: Word[] = []): Due[] {
	const all = [...spoken, ...going];
	const tip = spoken.at(-1)?.id;
	return latestIn(bot, session, spoken, since).filter((one) => one.from!.message !== tip && !settled(one, all));
}
/** Todo lo que preguntó desde entonces. Si preguntó lo mismo dos veces, aunque fuera con otras palabras, vale la última. */
export function latestIn(bot: string, session: string, spoken: Word[], since: number): Due[] {
	let all: Due[] = [];
	for (const it of spoken) {
		if (it.by !== 'bot' || it.at <= since || it.sender) continue;
		const its = duesIn(bot, session, it);
		if (its.length) all = [...all.filter((old) => !its.some((one) => one.id === old.id || alike(old, one))), ...its];
	}
	return all;
}
