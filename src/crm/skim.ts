import { plain } from '../ui/plain';
import { seenAt, type Heard } from './protocol';
import type { Reads, Skipped } from './types';

// Lo que se decide sin preguntarle a nadie: qué chats de la lista de un canal toca abrir, y qué dice cada mensaje leído.
// Abrir un chat lo marca como leído, y la cuenta puede ser la personal: ante la duda, se queda cerrado y se le enseña a la persona.

/** Un chat, como sale en la lista. */
export type Row = { name: string; unread: number; muted?: boolean; time: string; /** Si tiene foto de perfil. */ photo?: boolean; /** La carpeta en que está, si no es la de siempre. */ folder?: string; /** Una huella de lo último que dice su fila. */ tail?: string; /** Y lo que dice, donde hace falta enseñarlo. */ said?: string; /** Si ahora mismo están escribiendo: su fila dice eso y no lo último. */ typing?: boolean };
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
/** «5 min», «2 h», «hace 3 días»: cambia sola con el tiempo, aunque no llegue nada. */
const agoes = /^(?:hace\s+)?(\d+)\s*(segundos?|seg|s|minutos?|min|m|horas?|h|dias?|d|semanas?|sem|w|hours?|days?|weeks?)\.?(?:\s+ago)?$/;
const spans: Record<string, number> = { s: 1000, m: 60_000, h: 3_600_000, d: 86_400_000, w: 604_800_000 };
const relative = (text: string) => /^(?:ahora|now|hace un momento|justo ahora)$/.test(plain(text)) || agoes.test(plain(text));
const signOf = (row: Row) => [row.unread, row.tail, relative(row.time) ? '' : row.time].filter((one) => one !== undefined && one !== '').join('|');
/** Si está como la última vez. La seña de la 0.8.0 no llevaba la hora y la huella a la vez: también vale, para no volver a abrirlo todo. */
const asBefore = (row: Row, had?: string) => had !== undefined && (row.typing || had === signOf(row) || (row.tail !== undefined && (had === signOf({ ...row, tail: undefined }) || had === signOf({ ...row, time: '' }))));
const digits = (text: string) => text.replace(/\D/g, '');
/** Un número sin guardar sale como número: quien escribe así es un posible cliente. */
export const isNumber = (name: string) => /^[+\d\s().\-\u2010-\u2015\u200e\u200f\u202a-\u202e\u2060-\u2069]+$/.test(name) && digits(name).length >= 7;
export const same = (name: string, who: { name: string; phone: string }) => plain(name) === plain(who.name) || (isNumber(name) && digits(who.phone).length > 6 && digits(name).slice(-10) === digits(who.phone).slice(-10));

const months = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
const weekdays = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
const english = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
/** Cuándo se escribió un mensaje: «16:20, 25/12/2026» en WhatsApp Web, «27 de mayo de 2026, 11:58 pm» en Messenger, o una fecha exacta. */
export function clock(text: string, now = Date.now()): number | undefined {
	if (/^\d{4}-\d\d-\d\dT/.test(text)) return Date.parse(text) || undefined;
	const said = clocked(text);
	if (said !== undefined) return said;
	const [, h, m, half] = /(\d{1,2}):(\d{2})\s*([ap])?/i.exec(text) ?? [];
	if (!h) return;
	const hour = half ? (+h % 12) + (half.toLowerCase() === 'p' ? 12 : 0) : +h;
	const words = plain(text);
	const [, d, name, y] = /(\d{1,2})\s+(?:de\s+)?([a-z]{3})[a-z]*\.?(?:,?\s+(?:de\s+)?(\d{4}))?/.exec(words) ?? [];
	const [, alias, e, z] = /([a-z]{3})[a-z]*\s+(\d{1,2})(?:,\s*(\d{4}))?/.exec(words) ?? [];
	const month = Math.max(months.indexOf(name), english.indexOf(name));
	const other = Math.max(months.indexOf(alias), english.indexOf(alias));
	const day = new Date(now);
	if (d && month >= 0) day.setFullYear(y ? +y : day.getFullYear(), month, +d);
	else if (e && other >= 0) day.setFullYear(z ? +z : day.getFullYear(), other, +e);
	else if (/\b(?:ayer|yesterday)\b/.test(words)) day.setDate(day.getDate() - 1);
	else {
		const nth = days.findIndex((one, at) => new RegExp(`\\b(?:${one.slice(0, 3)}|${weekdays[at]})`).test(words));
		if (nth >= 0) day.setDate(day.getDate() - ((day.getDay() - nth + 7) % 7 || 7));
	}
	const at = day.setHours(hour, +m, 0, 0);
	// Sin decir el día, una hora que aún no llega es de ayer.
	return at > now + 120_000 ? at - 86_400_000 : at;
}
function clocked(text: string): number | undefined {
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
	if (/^\d{4}-\d\d-\d\dt/.test(said)) return Date.parse(text) || undefined;
	if (relative(text)) {
		// «2 h» es entre dos y tres horas: en la duda, lo que se pida.
		const [, many, unit] = agoes.exec(said) ?? [];
		if (!many) return end ? now : now - 60_000;
		const span = spans[unit[0] === 'w' || unit.startsWith('sem') ? 'w' : unit[0]];
		return now - (+many + (end ? 0 : 1)) * span;
	}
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
		const told = clock(one.at, now);
		last = Math.min(now, Math.max(told ?? (last || now), last + 1));
		const kind = kindOf[one.kind ?? ''];
		// Donde la página no dice cuál es cada mensaje, el programa le pone una seña que cambia de un día a otro: no sirve para reconocerlo.
		return { ...(!one.id.startsWith('visible:') && { id: one.id }), from: one.out ? 'negocio' : 'cliente', text: one.text, at: last, ...(told !== undefined && { timed: true }), ...(kind && { kind }) };
	});
}

/**
 * De lo que se ve en la lista, qué se abre y qué se deja cerrado. `seen`, cómo estaba la última vez; sin él, solo cuenta lo que llegó
 * después de elegir por dónde empezar.
 */
export function sorting(what: { rows: Row[]; reads: Reads; seen?: Seen; /** Si ese chat ya está registrado. */ knows: (name: string) => boolean; /** Si también se abre a quien sale con su nombre: donde no se distingue a un cliente de alguien de la persona. */ all?: boolean; ignored?: string[]; now?: number }): { open: string[]; skipped: Skipped[] } {
	const now = what.now ?? Date.now();
	const [chosen, ignored] = [what.reads.chats.map(plain), (what.ignored ?? []).map(plain)];
	const out: { open: string[]; skipped: Skipped[] } = { open: [], skipped: [] };
	for (const row of what.rows) {
		const name = plain(row.name);
		const known = what.knows(row.name);
		if (chosen.includes(name)) {
			// Los que se eligieron se traen aunque ya estén leídos.
			if (!asBefore(row, what.seen?.[keyOf(row.name)])) out.open.push(row.name);
			continue;
		}
		if (what.reads.what === 'elegidos' || row.muted || ignored.includes(name)) continue;
		// Con la lista ya vista antes, un «ayer» que ha cambiado llegó con Plus cerrado. La primera vez, en la duda, es de antes.
		const at = dayOf(row.time, now, !!what.seen);
		// Donde la lista no dice la hora, lo que cambió desde la última vez que se miró llegó después.
		const late = at !== undefined ? at >= what.reads.since - 60_000 : !!what.all && !!what.seen;
		if (what.seen ? asBefore(row, what.seen[keyOf(row.name)]) : !row.unread) continue;
		if (!late) continue;
		if (known) out.open.push(row.name);
		else if (!row.unread) continue;
		else if (what.all || isNumber(row.name)) out.open.push(row.name);
		else out.skipped.push({ name: row.name, at, from: at, said: row.said, unread: row.unread });
	}
	return out;
}
/** Cómo queda la lista, menos lo que faltó por leer: eso se vuelve a mirar. */
export const seenIn = (rows: Row[], left: string[], was: Seen = {}): Seen => {
	const now = rows.filter((row) => !left.includes(row.name)).map((row) => [keyOf(row.name), row.typing ? (was[keyOf(row.name)] ?? signOf(row)) : signOf(row)] as const);
	const before = Object.entries(was).filter(([key]) => !rows.some((row) => keyOf(row.name) === key)).slice(-80);
	return Object.fromEntries([...before, ...now]);
};
/** Lo que se acaba de leer ya no está sin leer. */
export const asRead = (rows: Row[], names: string[]): Row[] => rows.map((row) => (names.includes(row.name) ? { ...row, unread: 0 } : row));
/** Los que se enseñan sin abrir, al día con lo que dice la lista. `read`, los que ya se abrieron; `groups`, los que resultaron ser un grupo; `lost`, los que no se pudo. */
export function unopened(what: { had: Skipped[]; fresh: Skipped[]; rows: Row[]; read: string[]; groups: string[]; lost: Map<string, string>; now?: number }): Skipped[] {
	const now = what.now ?? Date.now();
	const has = (names: string[], name: string) => names.some((one) => plain(one) === plain(name));
	const kept = what.had
		.filter((one) => !has(what.read, one.name) || has(what.groups, one.name))
		.map((one): Skipped => {
			const row = what.rows.find((it) => plain(it.name) === plain(one.name));
			const more = !!row && !row.typing && (row.said !== one.said || row.unread > (one.unread ?? 0));
			const why = what.lost.get(one.name);
			const { wanted, ...rest } = one;
			return {
				...rest,
				...(row && { unread: row.unread }),
				...(more && { said: row.said, at: dayOf(row.time, now, true) ?? one.at }),
				...(has(what.groups, one.name) ? { group: true } : why ? { why } : wanted && { wanted })
			};
		});
	return [...kept, ...what.fresh.filter((one) => !has(kept.map((it) => it.name), one.name) && !has(what.read, one.name))].sort((a, b) => (b.at ?? 0) - (a.at ?? 0)).slice(0, 40);
}
/** De un chat que se lee por primera vez, solo lo nuevo: lo que llegó desde `from`, y lo que estaba sin leer. Lo de antes se trae si se pide. */
export function late(heard: Heard[], from: number, unread = 0): Heard[] {
	const first = heard.findIndex((one) => one.timed && one.at >= Math.floor(from / 60_000) * 60_000);
	let nth = heard.length;
	for (let left = unread; left > 0 && nth > 0; ) if (heard[--nth].from === 'cliente') left--;
	return heard.slice(Math.max(0, Math.min(first < 0 ? heard.length : first, nth, heard.length - 1)));
}
