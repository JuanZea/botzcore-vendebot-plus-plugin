import type { Talk, Said } from '../kit.ts';
import { pieces, teamed } from './said.ts';

export type Pending = {
	id: string;
	talk: Talk;
	text: string;
	at: number;
	customer?: string;
	answer?: string;
	draft?: Said;
	closed?: number;
	manual?: boolean;
};

// El mensaje del motor tiene un UUID. Una respuesta puede traer varios encargos, incluso de distinto tipo.
export function requests(talk: Talk, closed: Record<string, number>): Pending[] {
	if (!talk.via || ['Prueba', 'Prueba del bot (sin envío)'].includes(talk.via.name)) return [];
	const lines = new Map(talk.via.thread.filter((line) => line.from === 'customer').map((line) => [line.id, line.text]));
	const all: Pending[] = [];
	const open = new Map<string, Pending>();
	let customer: string | undefined;
	for (const [i, said] of talk.spoken.entries()) {
		if (said.by === 'bot') {
			if (!/@equipo\s*:/i.test(said.text)) continue;
			const notes = pieces(said.text).filter((piece) => piece.kind === 'note');
			for (const [index, note] of notes.entries()) {
				const text = note.text;
				const previous = open.get(text);
				if (previous && (!previous.closed || previous.closed >= said.at)) continue;
				const id = `${said.id}.${index}`;
				const entry: Pending = { id, talk, text, at: said.at, customer };
				if (closed[id]) {
					entry.closed = closed[id];
					entry.manual = true;
				}
				open.set(text, entry);
				all.push(entry);
			}
			continue;
		}

		const line = lines.get(said.id);
		if (!line) continue;
		const team = teamed(line);
		if (!team) {
			customer = line;
			continue;
		}
		// WhatsApp cita la pregunta. Desde Plus también llega el identificador exacto del pendiente.
		const item = open.get(team.asked);
		if (!item || (team.id && item.id !== team.id)) continue;
		item.answer = team.answer;
		const next = talk.spoken[i + 1];
		if (next?.by !== 'bot') continue; // Sin respuesta del motor, se puede reintentar.
		if (!item.manual) {
			if (next.id === talk.via.suggested?.id) item.draft = next;
			else if (!team.id || talk.via.delivered?.includes(next.id)) item.closed = next.at;
		}
		if (item.closed) open.delete(item.text);
	}
	return all;
}

export function guidance(item: Pending, answer: string) {
	return `[Pendiente ${item.id}]\n[Tu equipo responde a lo que le preguntaste («${item.text}»): «${answer.trim()}». Con eso, redacta solo la respuesta para el cliente. No incluyas instrucciones internas ni el identificador del pendiente. No uses tus manos ni hagas nada en la máquina.]`;
}

/** El borrador editable no incluye las notas internas, aunque el canal también las separe. */
export function forCustomer(text: string) {
	return text.split(/\r?\n/).filter((line) => !/^\s*@equipo\s*:/i.test(line)).join('\n').trim();
}

export type PendingRules = { silent: boolean; high: number; urgent: number; multiple: number };
export const defaults: PendingRules = { silent: false, high: 50, urgent: 80, multiple: 3 };

export function validRules(value: PendingRules) {
	return typeof value?.silent === 'boolean' && [value.high, value.urgent, value.multiple].every(Number.isInteger)
		&& value.high >= 1 && value.high < value.urgent && value.urgent <= 100 && value.multiple >= 2 && value.multiple <= 99;
}

// Los nombres pueden repetirse. Solo reunimos chats distintos con un identificador del mismo canal.
export function customerKey(talk: Talk) {
	const via = talk.via!;
	const handle = via.handle?.trim().toLowerCase();
	return JSON.stringify(handle ? [via.plugin, via.label, handle] : [talk.bot, talk.session]);
}

export function byCustomer(items: Pending[], rules: PendingRules, now: number) {
	const groups = new Map<string, Pending[]>();
	for (const item of items) {
		const key = customerKey(item.talk);
		const group = groups.get(key);
		if (group) group.push(item);
		else groups.set(key, [item]);
	}
	return Array.from(groups, ([key, cases]) => {
		cases.sort((a, b) => a.closed && b.closed ? b.closed - a.closed : a.at - b.at);
		const first = cases[0];
		const minutes = Math.max(0, Math.floor((now - first.at) / 60_000));
		const score = Math.min(100, 20 * cases.length + 5 * Math.floor(minutes / 15));
		return { key, cases, first, minutes, score, multiple: cases.length >= rules.multiple };
	}).sort((a, b) => a.first.closed && b.first.closed
		? b.first.closed - a.first.closed : b.score - a.score || a.first.at - b.first.at);
}

// Las notas siguen llegando al equipo por los canales que las reenvían. Ningún texto, foto
// o separador para el cliente sale del plugin en una respuesta retenida.
export function channelReply(reply: string, silent: boolean, waiting: boolean) {
	if (!silent) return reply;
	const notes = pieces(reply).filter((piece) => piece.kind === 'note');
	if (!waiting && !notes.length) return reply;
	return notes.map((note) => `@equipo: ${note.text}`).join('\n');
}
