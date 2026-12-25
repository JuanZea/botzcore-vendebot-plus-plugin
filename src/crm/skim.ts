import { plain } from '../ui/plain';
import { seenAt, type Heard } from './protocol';
import type { Reads, Skipped } from './types';

// Lo que el modo rápido decide sin preguntarle a nadie: qué chats de la lista de WhatsApp toca abrir, y qué dice cada mensaje leído.
// Abrir un chat lo marca como leído, y la cuenta puede ser la personal: ante la duda, se queda cerrado y se le enseña a la persona.

/** Un chat, como sale en la lista. */
export type Row = { name: string; unread: number; muted?: boolean; time: string };
/** Un mensaje, como lo da el programa. */
export type Raw = { id: string; out: boolean; text: string; at: string; kind?: string };
/** Cómo estaba cada chat la última vez, por una seña de su nombre: así no se guardan los nombres de quien no es cliente. */
export type Seen = Record<string, string>;

export function keyOf(name: string): string {
	let [a, b] = [0xdeadbeef, 0x41c6ce57];
	for (const letter of plain(name)) {
		const code = letter.codePointAt(0)!;
		a = Math.imul(a ^ code, 2654435761);
		b = Math.imul(b ^ code, 1597334677);
	}
	return (a >>> 0).toString(36) + (b >>> 0).toString(36);
}
const signOf = (row: Row) => `${row.unread}|${row.time}`;
const digits = (text: string) => text.replace(/\D/g, '');
/** Un número sin guardar sale como número: quien escribe así es un posible cliente. */
export const isNumber = (name: string) => /^[+\d\s().\-\u2010-\u2015\u200e\u200f\u202a-\u202e\u2060-\u2069]+$/.test(name) && digits(name).length >= 7;
export const same = (name: string, who: { name: string; phone: string }) => plain(name) === plain(who.name) || (isNumber(name) && digits(who.phone).length > 6 && digits(name).slice(-10) === digits(who.phone).slice(-10));

/** «16:20, 25/12/2026», que es como WhatsApp Web pone cuándo se escribió cada mensaje. */
export function clock(text: string): number | undefined {
	const [, h, m, half] = /(\d{1,2}):(\d{2})(?::\d{2})?\s*([ap])?/i.exec(text) ?? [];
	const [, day, month, year] = /(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})/.exec(text) ?? [];
	if (!h || !day) return;
	const hour = half ? (+h % 12) + (half.toLowerCase() === 'p' ? 12 : 0) : +h;
	const [d, mo] = +month > 12 ? [+month, +day] : [+day, +month];
	return new Date(+year, mo - 1, d, hour, +m).getTime();
}
const days = ['domingo', 'lunes', 'martes', 'miercoles', 'jueves', 'viernes', 'sabado'];
/** Cuándo fue lo último de un chat, según la lista: «16:20», «ayer», «lunes» o una fecha. De un día sin hora, su principio o su `end`. */
export function dayOf(text: string, now: number, end: boolean): number | undefined {
	const exact = seenAt(text, now);
	if (exact !== undefined) return exact;
	const day = new Date(now);
	const said = plain(text);
	const [, d, m, y] = /(\d{1,2})[/.-](\d{1,2})[/.-](\d{2,4})/.exec(said) ?? [];
	if (d) day.setFullYear(+y < 100 ? 2000 + +y : +y, +m - 1, +d);
	else if (said === 'ayer') day.setDate(day.getDate() - 1);
	else if (days.includes(said)) day.setDate(day.getDate() - ((day.getDay() - days.indexOf(said) + 7) % 7 || 7));
	else return;
	return end ? day.setHours(23, 59, 59, 0) : day.setHours(0, 0, 0, 0);
}
const kindOf: Record<string, string> = { audio: 'audio', photo: 'foto', other: 'otro' };
/** Lo que no trae hora (un audio, una foto) va justo después de lo anterior. */
export function heardIn(raw: Raw[], now = Date.now()): Heard[] {
	let last = 0;
	return raw.map((one) => {
		const told = clock(one.at);
		last = Math.min(now, Math.max(told ?? (last || now), last + 1));
		const kind = kindOf[one.kind ?? ''];
		return { id: one.id, from: one.out ? 'negocio' : 'cliente', text: one.text, at: last, ...(told !== undefined && { timed: true }), ...(kind && { kind }) };
	});
}

/**
 * De lo que se ve en la lista, qué se abre y qué se deja cerrado. `seen`, cómo estaba la última vez; sin él, solo cuenta lo que llegó
 * después de elegir por dónde empezar.
 */
export function sorting(what: { rows: Row[]; reads: Reads; seen?: Seen; /** Si ese chat ya está registrado. */ knows: (name: string) => boolean; ignored?: string[]; now?: number }): { open: string[]; skipped: Skipped[] } {
	const now = what.now ?? Date.now();
	const [chosen, ignored] = [what.reads.chats.map(plain), (what.ignored ?? []).map(plain)];
	const out: { open: string[]; skipped: Skipped[] } = { open: [], skipped: [] };
	for (const row of what.rows) {
		const name = plain(row.name);
		const known = what.knows(row.name);
		if (chosen.includes(name)) {
			// Los que se eligieron se traen aunque ya estén leídos.
			if (!known || what.seen?.[keyOf(row.name)] !== signOf(row)) out.open.push(row.name);
			continue;
		}
		if (what.reads.what === 'elegidos' || row.muted || ignored.includes(name)) continue;
		// Con la lista ya vista antes, un «ayer» que ha cambiado llegó con Plus cerrado. La primera vez, en la duda, es de antes.
		const at = dayOf(row.time, now, !!what.seen);
		const late = at !== undefined && at >= what.reads.since - 60_000;
		if (what.seen ? what.seen[keyOf(row.name)] === signOf(row) : !row.unread) continue;
		if (!late) continue;
		if (known) out.open.push(row.name);
		else if (!row.unread) continue;
		else if (isNumber(row.name)) out.open.push(row.name);
		else out.skipped.push({ name: row.name, at, why: 'Lo tienes guardado: puede ser alguien tuyo o un grupo' });
	}
	return out;
}
/** Cómo queda la lista, menos lo que faltó por leer: eso se vuelve a mirar. */
export const seenIn = (rows: Row[], left: string[], was: Seen = {}): Seen => {
	const now = rows.filter((row) => !left.includes(row.name)).map((row) => [keyOf(row.name), signOf(row)] as const);
	const before = Object.entries(was).filter(([key]) => !rows.some((row) => keyOf(row.name) === key)).slice(-80);
	return Object.fromEntries([...before, ...now]);
};
/** Lo que se acaba de leer ya no está sin leer. */
export const asRead = (rows: Row[], names: string[]): Row[] => rows.map((row) => (names.includes(row.name) ? { ...row, unread: 0 } : row));
