import { wordsOf } from './gist';
import type { Contact, Order, Owner, Talk, Task } from './types';

// Cuánta paciencia le queda a un cliente, de 0 (contento) a 100 (enfadado), y con eso, qué corre más prisa. Lo que dijo lo lee
// quien lleva su chat cada vez que escribe; lo que lleva esperando crece solo. Mientras no haya un botzcore detrás, la lectura sale
// de las palabras que usa: entiende lo justo para probarlo.

/** Lo que alguien leyó en un cliente. */
export type Reading = { level: number; why: string; by: Owner; at: number };
export type Mood = Reading & { name: string };

export const moods = [
	{ from: 0, name: 'Contento' },
	{ from: 20, name: 'Tranquilo' },
	{ from: 45, name: 'Inquieto' },
	{ from: 65, name: 'Molesto' },
	{ from: 85, name: 'Enfadado' }
] as const;
export const moodName = (level: number) => moods.findLast((one) => level >= one.from)!.name;
const clamp = (level: number) => Math.round(Math.min(100, Math.max(0, level)));

const signs: [RegExp, number, string][] = [
	[/reclam|queja|p[eé]sim|inaceptable|mal servicio|estafa|devu[eé]lv|denunci/i, 55, 'Se está quejando'],
	[/molest|enojad|enfadad|cansad[oa] de|harto|harta|otra vez lo mismo/i, 45, 'Dice que está molesto'],
	[/sigo esperando|nadie (me )?(responde|contesta)|(tercera|segunda) vez|todav[ií]a nada|a[uú]n nada|\?{2,}|!{2,}/i, 35, 'Ya había preguntado y no obtuvo respuesta'],
	[/cancel|me voy con|otra cotizaci|otro proveedor/i, 35, 'Habla de irse con otro'],
	[/urgente|cuanto antes|para hoy|ya mismo|se demor|muy tarde|alcanzan? a llegar/i, 18, 'Le corre prisa'],
	[/descuento|muy caro|car[ií]simo/i, 8, 'Duda por el precio'],
	[/gracias|perfecto|excelente|genial|me encant|nos gusta|buen[ií]sim|qu[eé] bien/i, -14, 'Se le nota a gusto']
];

/** Lo que se lee en lo último que dijo: lo más reciente es lo que más pesa. */
export function read(talk: Talk | undefined, by: Owner): Reading {
	const said = talk?.said ?? [];
	const words = [];
	for (let at = said.length - 1; at >= 0 && words.length < 4; at--) {
		const one = said[at];
		if (one.by === 'cliente') words.push(one);
	}
	let level = 25;
	let why = 'Habla con normalidad';
	let most = 0;
	words.forEach((one, back) => {
		const text = wordsOf(one);
		for (const [sign, much, said] of signs) {
			if (!sign.test(text)) continue;
			const now = much * 0.65 ** back;
			level += now;
			if (Math.abs(now) > most) [most, why] = [Math.abs(now), said];
		}
	});
	return { level: clamp(level), why, by, at: words[0]?.at ?? Date.now() };
}

const hour = 3_600_000;
const lapse = (ms: number) => (ms < hour ? `${Math.max(1, Math.round(ms / 60_000))} min` : ms < 48 * hour ? `${Math.round(ms / hour)} h` : `${Math.round(ms / hour / 24)} días`);
/** Cómo está un cliente ahora: lo que se leyó, más lo que lleva esperando y lo que se le debe. Nada, si aún no se sabe de él. */
export function moodOf(contact: Contact, talk: Talk | undefined, owed: { orders: Order[]; tasks: Task[] }, now: number): Mood | undefined {
	const late = owed.orders.some((one) => one.due && one.due < now - 12 * hour && one.step !== 'entregado' && one.step !== 'cancelado');
	const missed = owed.tasks.some((one) => !one.done && one.due < now - 12 * hour);
	if (!contact.mood && !talk?.said.length && !late && !missed) return;
	const base = contact.mood ?? read(talk, talk?.who ?? 'yo');
	// Espera desde lo primero que dijo y nadie contestó, no desde lo último.
	const said = talk?.said;
	const since = said?.at(-1)?.by === 'cliente' ? said[said.findLastIndex((one) => one.by !== 'cliente') + 1].at : undefined;
	// Una charla que se apagó hace más de una semana ya no es alguien esperando.
	const waited = since && now - since < 7 * 24 * hour ? now - since : 0;
	const level = clamp(base.level + Math.min(35, (waited / hour) * 1.4) + (late ? 18 : 0) + (missed ? 10 : 0));
	const why = [base.why, waited > hour && `lleva ${lapse(waited)} sin respuesta`, late && 'lo suyo va con retraso', missed && 'quedó algo pendiente'].filter(Boolean).join(', ');
	return { ...base, level, why, name: moodName(level) };
}

/** Cuánta prisa corre una tarea, de 0 a 100: por su fecha, por la paciencia del cliente y por si la persona la marcó. */
export function rushOf(task: Task, mood: Mood | undefined, now: number): number {
	const days = Math.round((new Date(task.due).setHours(0, 0, 0, 0) - new Date(now).setHours(0, 0, 0, 0)) / (24 * hour));
	const when = days < 0 ? 52 + Math.min(18, -days * 4) : days === 0 ? 34 : days === 1 ? 22 : Math.max(4, 18 - days * 2);
	return clamp(when + (mood?.level ?? 15) * 0.4 + (task.urgent ? 60 : 0));
}
/** Desde cuándo algo va con lo más urgente. */
export const pressing = 60;
