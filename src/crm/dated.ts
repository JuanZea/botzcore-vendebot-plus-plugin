import { dayNamed, hour } from './said';

// «¿La agendo para mañana, lunes 28?» deja de ser verdad al día siguiente: mañana ya es hoy, y al otro ya pasó. Aquí se sabe de qué día habla
// un texto según cuándo se dijo, se vuelve a decir como se diría ahora, y se le aclara al bot cuando se le contesta otro día: si no, un «Sí»
// a «mañana» le haría agendar el día que no es.

const dayMs = 86_400_000;
const startOf = (at: number) => new Date(at).setHours(0, 0, 0, 0);
const plus = (day: number, many: number) => new Date(day).setDate(new Date(day).getDate() + many);
const between = (from: number, to: number) => Math.round((startOf(to) - startOf(from)) / dayMs);

const weekdays = ['domingo', 'lunes', 'martes', 'miercoles', 'jueves', 'viernes', 'sabado'];
const months = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const flat = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
const wd = '(?:domingo|lunes|martes|mi[eé]rcoles|jueves|viernes|s[aá]bado)';
const mo = `(?:${months.join('|')}|setiembre)`;
/** Un día con su número: «lunes 28», «28 lunes», «28 de diciembre», «lunes, 28 de diciembre». */
const exact = `(?:${wd},?\\s+(?:el\\s+)?\\d{1,2}(?:\\s+de\\s+${mo})?|\\d{1,2}\\s+de\\s+${mo}|\\d{1,2},?\\s+${wd})(?![\\d:.,]*\\d)(?!\\s*(?:a|p)\\.?\\s?m\\b)`;
/** Un día dicho desde el que se habla, y lo que lo acompañe: «mañana», «mañana, lunes 28», «hoy (28 lunes)», «mañana lunes». */
const near = `(?<![\\p{L}\\d])(?<lead>(?:de|a|del|al)\\s+)?(?<word>pasado\\s+mañana|antes\\s+de\\s+ayer|anteayer|antier|mañana|hoy|ayer)(?![\\p{L}\\d])(?:(?<sep>\\s*,?\\s*\\(?\\s*(?:el\\s+)?)(?<named>${exact}|${wd}(?!\\p{L}))(?<close>\\s*\\))?)?(?<same>\\s+mism[oa])?`;
const relative = new RegExp(near, 'giu');
/** «por la mañana», «esta mañana», «de la mañana»: no es el día siguiente. */
const morning = /(?:\b(?:la|las|esta|una|cada|toda|media|aquella)|\bpor|\bbuena)\s+$/iu;
const named = new RegExp(`(?<![\\p{L}\\d])${exact}`, 'giu');
/** «el lunes», sin decir cuál: es el que venía. */
const loose = new RegExp(`(?<![\\p{L}\\d])(?<art>(?:el|este|del|al)\\s+(?:pr[oó]ximo\\s+)?)(?<day>${wd})(?![\\p{L}])(?!,?\\s+(?:el\\s+)?\\d)`, 'giu');
const offsets: Record<string, number> = { 'antes de ayer': -2, anteayer: -2, antier: -2, ayer: -1, hoy: 0, mañana: 1, 'pasado mañana': 2 };
const offsetOf = (word: string) => offsets[word.toLowerCase().replace(/\s+/g, ' ')]!;

/** Qué día es uno con número, el más cercano a cuando se dijo. Nada, si no cuadra con ninguno. */
function exactDay(text: string, at: number): number | undefined {
	const words = flat(text);
	const number = Number(/\d{1,2}/.exec(words)?.[0]);
	const month = months.indexOf((new RegExp(mo).exec(words)?.[0] ?? '').replace('setiembre', 'septiembre'));
	const weekday = weekdays.findIndex((one) => words.includes(one));
	const today = startOf(at);
	const from = new Date(today);
	const all = (month >= 0 ? [-1, 0, 1].map((year) => new Date(from.getFullYear() + year, month, number)) : [-1, 0, 1, 2].map((more) => new Date(from.getFullYear(), from.getMonth() + more, number)))
		.filter((day) => day.getDate() === number && (month < 0 || day.getMonth() === month) && (weekday < 0 || day.getDay() === weekday))
		.map(Number);
	// Entre dos igual de cerca, el que viene.
	return all.sort((a, b) => Math.abs(a - today) - Math.abs(b - today) || b - a)[0];
}
/** El próximo que se llame así. */
const nextOf = (weekday: string, at: number) => plus(startOf(at), (weekdays.indexOf(flat(weekday)) - new Date(at).getDay() + 7) % 7 || 7);

type Named = { index: number; length: number; day: number; groups: Record<string, string | undefined>; raw: string };
/** Los días dichos desde el que se hablaba. Si además dice cuál, vale ese: es lo que no engaña. */
function relativesIn(text: string, at: number): Named[] {
	return [...text.matchAll(relative)].flatMap((one) => {
		const groups = one.groups!;
		const word = groups.word!;
		if (/^mañana$/i.test(word) && morning.test(text.slice(0, one.index + (groups.lead?.length ?? 0)))) return [];
		const said = plus(startOf(at), offsetOf(word));
		const exactly = groups.named && /\d/.test(groups.named) ? exactDay(groups.named, at) : undefined;
		// No cuadran ni de lejos: no se sabe cuál quiso decir, y se deja como está.
		if (exactly !== undefined && Math.abs(between(said, exactly)) > 1) return [];
		const day = exactly ?? said;
		return [{ index: one.index, length: one[0].length, day, groups, raw: one[0] }];
	});
}

/** Un día, sin artículo: «lunes 28», y con el mes si no es de estos días. */
const plain = (day: number, now: number) => (Math.abs(between(now, day)) < 21 ? `${weekdayOf(day)} ${new Date(day).getDate()}` : dayNamed(day));
const weekdayOf = (day: number) => new Intl.DateTimeFormat('es-CO', { weekday: 'long' }).format(day);
/** Cómo se llama ahora ese día, si está cerca. */
const wordOf = (day: number, now: number): string | undefined => ({ '-1': 'ayer', '0': 'hoy', '1': 'mañana', '2': 'pasado mañana' })[String(between(now, day))];

/**
 * Lo mismo, dicho hoy. «mañana, lunes 28» pasa a «hoy, lunes 28» y, cuando ya pasó, a «el lunes 28». `asks`, si pregunta por algo por hacer: ahí
 * «el lunes» es el que venía, y un día que ya pasó se dice con su nombre, que «¿la agendo para ayer?» no se entiende.
 */
export function redated(text: string, at: number, now: number, asks = false): string {
	if (between(at, now) <= 0) return text;
	let out = '';
	let done = 0;
	for (const { index, length, day, groups, raw } of relativesIn(text, at)) {
		const word = wordOf(day, now);
		const past = between(now, day) < 0;
		const keeps = word && !(past && (asks || offsetOf(groups.word!) > 0)) ? word : undefined;
		const lead = groups.lead ?? '';
		const which = groups.named ? `${groups.sep?.includes('(') ? ' (' : ', '}${new RegExp(mo, 'i').test(groups.named) ? groups.named : plain(day, now)}${groups.close ?? ''}` : '';
		let said = keeps ? `${lead}${keeps}${which}${groups.same && keeps === 'hoy' ? ' mismo' : ''}` : `${/^de\s/i.test(lead) ? 'del ' : /^a\s/i.test(lead) ? 'al ' : `${lead}el `}${plain(day, now)}`;
		if (/^\p{Lu}/u.test(raw)) said = said.replace(/^\p{Ll}/u, (letter) => letter.toUpperCase());
		out += text.slice(done, index) + said;
		done = index + length;
	}
	out += text.slice(done);
	return !asks ? out : out.replace(loose, (all, ...rest) => {
		const { art, day: name } = rest.at(-1) as { art: string; day: string };
		const day = nextOf(name, at);
		return between(now, day) > 0 ? all : `${art.replace(/\s+pr[oó]ximo/i, '').replace(/^este/i, 'el')}${name} ${new Date(day).getDate()}`;
	});
}

const clock = /\b(\d{1,2})(?::(\d{2}))?\s*(a|p)\.?\s?m\b/iu;
/**
 * Cuándo vence aquello por lo que pregunta: el último día que nombra, hasta su hora si la dice. Nada, si no habla de un día que estaba por venir.
 * `asks`, si es la pregunta: en lo que solo cuenta, «hoy pidió» y «el lunes escribió» no son para cuándo.
 */
export function limitOf(text: string, at: number, asks = true): number | undefined {
	const rest = text.replace(relative, (all) => ' '.repeat(all.length));
	const all = [
		...relativesIn(text, at).map((one) => ({ day: one.day, end: one.index + one.length })),
		...[...rest.matchAll(named)].flatMap((one) => ({ day: exactDay(one[0], at), end: one.index + one[0].length })),
		...(asks ? [...rest.matchAll(loose)] : []).map((one) => ({ day: nextOf(one.groups!.day!, at), end: one.index + one[0].length }))
	].filter((one): one is { day: number; end: number } => one.day !== undefined && between(at, one.day) >= (asks ? 0 : 1) && between(at, one.day) < 60);
	const last = all.sort((a, b) => b.day - a.day || b.end - a.end)[0];
	if (!last) return;
	const time = clock.exec(text.slice(last.end, last.end + 40));
	return time ? new Date(last.day).setHours((Number(time[1]) % 12) + (time[3]!.toLowerCase() === 'p' ? 12 : 0), Number(time[2] ?? 0)) : plus(last.day, 1) - 1;
}

/** Cómo va de tiempo lo que se pregunta: es para hoy, o ya pasó. */
export type Timing = { limit: number; state: 'hoy' | 'tarde' };
export const timingOf = (limit: number | undefined, now: number): Timing | undefined => (limit === undefined ? undefined : limit < now ? { limit, state: 'tarde' } : between(now, limit) === 0 ? { limit, state: 'hoy' } : undefined);

/**
 * Lo que se añade a una respuesta cuando ya es otro día: de cuándo era la pregunta, y qué día era ese «mañana». `yes`, si le da permiso: si la fecha
 * ya pasó, antes de hacerlo tiene que proponer otra.
 */
export function clarified(ask: string, at: number, now: number, limit: number | undefined, yes: boolean): string {
	const late = limit !== undefined && limit < now;
	const moved = between(at, now) > 0;
	const words = moved ? relativesIn(ask, at) : [];
	if (!late && !words.length) return '';
	const one = words[0];
	const asked = moved ? `Me lo preguntaste el ${plain(at, now)}` : `Me lo preguntaste a las ${hour(at)}`;
	const meant = one ? `: «${one.groups.word!.toLowerCase()}» era el ${plain(one.day, now)}` : '';
	const today = one && !late && between(now, one.day) === 0 ? ', que es hoy' : '';
	return `(${asked}${meant}${today}${late ? `${one ? ', y' : ' y'} esa fecha ya pasó${yes ? '. No lo hagas con la fecha vieja: dime primero cuál propones' : ''}` : ''}.)`;
}
/** Si un texto que va a salir tal cual habla de un día contado desde otro: «mañana te lo llevamos», escrito ayer. */
export const isStale = (text: string, at: number, now: number): boolean => between(at, now) > 0 && relativesIn(text, at).length > 0;
/** Hoy, dicho entero: lo que necesita un bot para no equivocarse de día. */
export const todayIs = (now: number): string => `${new Intl.DateTimeFormat('es-CO', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(now).replace(',', '')}, ${hour(now)}`;
