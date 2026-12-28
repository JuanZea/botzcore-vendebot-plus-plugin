import type { Kind } from './kinds';
import { type Data, type Order, type Owner, type Said } from './types';

// Qué le deja el CRM al negocio. Todo sale de lo que hay guardado, venta por venta: aquí no se calcula nada que no se pueda abrir
// y mirar. Lo único que pone la persona es cuánto vendía antes y lo que paga.

const hour = 3_600_000;
const day = 24 * hour;

/** Qué hizo el CRM en una venta. Puede haber hecho varias cosas, o ninguna. */
export const whys = ['bot', 'campana', 'insistir', 'noche'] as const;
export type Why = (typeof whys)[number];
/** Algo vendido: un pedido que no se canceló, o una venta ganada de la que no hay pedido. */
export type Sale = { id: string; at: number; amount: number; contact: string; by: Owner; deal?: string; order?: string; why: Why[] };
export type Month = { at: number; much: number; now: boolean };

/** De noche o en fin de semana: antes de las ocho, desde las seis de la tarde, sábado o domingo. */
const offHours = (at: number) => {
	const when = new Date(at);
	return when.getHours() < 8 || when.getHours() >= 18 || when.getDay() === 0 || when.getDay() === 6;
};
/** Los mensajes de un cliente que un bot contestó en menos de una hora estando cerrado. */
const covered = (said: Said[]) => said.filter((one, at) => one.by === 'cliente' && said[at + 1]?.by !== 'cliente' && said[at + 1]?.by !== 'yo' && offHours(one.at) && said[at + 1]?.at - one.at < hour);
/** Si un bot volvió a escribir tras dos días de silencio y el cliente contestó. */
const revived = (said: Said[]) => said.some((one, at) => at > 0 && one.by !== 'cliente' && one.by !== 'yo' && said[at - 1].by !== 'cliente' && one.at - said[at - 1].at >= 2 * day && said[at + 1]?.by === 'cliente');

/** Si algo ya es una venta: ni lo cancelado, ni una cita sin atender, ni una prueba, ni una mesa sin nada pedido. */
const counts = (one: Order, kind?: Kind) => one.step !== 'cancelado' && one.items.length > 0 && !(kind === 'citas' && one.step !== 'entregado' && !one.paid) && !(kind === 'suscripcion' && one.step === 'nuevo');

/** Para sumar lo vendido basta con los pedidos y las ventas. Solo en Resultados se lee lo hablado para explicar cada una. */
function salesIn(data: Data): Sale[] {
	const kind = data.business?.kind;
	const orders = data.orders ?? [];
	const told = new Set(orders.flatMap((one) => one.deal ?? []));
	const changed = new Map<string, number>();
	for (const event of data.events) {
		if (event.kind === 'etapa' && event.at > (changed.get(event.deal) ?? -Infinity)) changed.set(event.deal, event.at);
	}
	return [
		...orders.filter((one) => counts(one, kind)).flatMap((one) =>
			// Una cita vale el día en que se atiende; una suscripción, cada vez que se renueva.
			[kind === 'citas' && one.due ? Math.min(one.due, Date.now()) : one.at, ...(one.renewed ?? [])].map((at, nth) => ({ id: nth ? `${one.id}-${nth}` : one.id, at, amount: one.items.reduce((sum, item) => sum + item.price * item.many, 0), contact: one.contact, by: one.by, deal: one.deal, order: one.id, why: [] as Why[] }))
		),
		...data.deals
			.filter((one) => one.stage === 'ganado' && !told.has(one.id))
			.map((one) => ({ id: one.id, at: Math.max(one.since, changed.get(one.id) ?? one.since), amount: one.amount, contact: one.contact, by: one.owner, deal: one.id, why: [] }))
	];
}

export function salesOf(data: Data): Sale[] {
	const all = salesIn(data).sort((a, b) => a.at - b.at);
	const contacts = new Map(data.contacts.map((one) => [one.id, one]));
	const talks = new Map(data.talks.map((one) => [one.contact, one.said]));
	/** Lo hablado desde la venta anterior a la misma persona: lo de antes ya contó para aquella. */
	const last = new Map<string, number>();
	for (const one of all) {
		const from = last.get(one.contact) ?? 0;
		const said = (talks.get(one.contact) ?? []).filter((words) => words.at > from && words.at <= one.at);
		if (one.by !== 'yo') one.why.push('bot');
		const who = contacts.get(one.contact);
		if (who?.campaign || who?.ad || who?.post) one.why.push('campana');
		if (revived(said)) one.why.push('insistir');
		if (covered(said).length) one.why.push('noche');
		last.set(one.contact, one.at);
	}
	return all.reverse();
}

const total = (sales: Sale[]) => sales.reduce((sum, one) => sum + one.amount, 0);
const monthAt = (at: number, more = 0) => {
	const when = new Date(at);
	return new Date(when.getFullYear(), when.getMonth() + more, 1).getTime();
};

/** Cada mes desde que se usa el CRM, con lo vendido, y lo que se vendería al mes de media. */
export function monthsOf(sales: Sale[], since: number, now = Date.now()): { months: Month[]; usual: number; /** Cuántos meses van. */ span: number } {
	const months: Month[] = [];
	let span = 0;
	for (let from = monthAt(since); from <= now; from = monthAt(from, 1)) {
		const until = monthAt(from, 1);
		months.push({ at: from, much: total(sales.filter((one) => one.at >= from && one.at < until)), now: now < until });
		span += (Math.min(until, now) - Math.max(from, since)) / (until - from);
	}
	return { months, usual: span ? total(sales.filter((one) => one.at >= since)) / span : 0, span };
}

/** Un mes, al lado del anterior. El de ahora se compara con el otro hasta el mismo día: con el mes entero siempre saldría perdiendo. */
export function monthOf(data: Data, sales: Sale[], at: number, now = Date.now()) {
	const [from, until, before] = [monthAt(at), monthAt(at, 1), monthAt(at, -1)];
	const going = now < until;
	const same = going ? Math.min(before + (now - from), from) : from;
	const its = sales.filter((one) => one.at >= from && one.at < until);
	const last = sales.filter((one) => one.at >= before && one.at < same);
	const since = data.results?.since ?? now;
	const mine = its.filter((one) => one.by !== 'yo');
	const top = new Map<string, { name: string; many: number; much: number; product?: string }>();
	for (const sale of its) {
		const order = data.orders?.find((one) => one.id === sale.order);
		for (const item of order?.items ?? []) {
			const had = top.get(item.name) ?? { name: item.name, many: 0, much: 0, product: item.product };
			top.set(item.name, { ...had, many: had.many + item.many, much: had.much + item.many * item.price });
		}
	}
	return {
		at: from, going, sales: its, much: total(its),
		/** El anterior, si ya se usaba el CRM desde que empezó: a medias no se compara. */
		last: since <= before + 2 * day ? { at: before, until: same, much: total(last), many: last.length } : undefined,
		bots: { much: total(mine), many: mine.length, nights: its.filter((one) => one.why.includes('noche')).length, again: its.filter((one) => one.why.includes('insistir')).length },
		top: [...top.values()].sort((a, b) => b.much - a.much)
	};
}

/** De quienes preguntaron en los últimos tres meses, cuántos compraron. */
export function buyersOf(data: Data, sales: Sale[], now = Date.now()) {
	const from = now - 90 * day;
	const asked = data.talks.filter((one) => one.said.some((said) => said.by === 'cliente' && said.at >= from)).map((one) => one.contact);
	const bought = new Set(sales.filter((one) => one.at >= from).map((one) => one.contact));
	return { asked: asked.length, bought: asked.filter((one) => bought.has(one)).length };
}
/** Cuántos de los que han comprado volvieron a hacerlo. */
export function backOf(sales: Sale[]) {
	const times = new Map<string, number>();
	for (const one of sales) times.set(one.contact, (times.get(one.contact) ?? 0) + 1);
	return { all: times.size, back: [...times.values()].filter((one) => one > 1).length };
}
/** Lo vendido en el mes en que se está. */
export function soldNow(data: Data): number {
	const today = new Date();
	const from = new Date(today.getFullYear(), today.getMonth(), 1).getTime();
	return total(salesIn(data).filter((one) => one.at >= from));
}
