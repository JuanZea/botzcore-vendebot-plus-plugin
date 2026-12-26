import { aboutClient, brief } from './brief';
import { room } from './plans';
import type { Data } from './types';

/** Cómo va el negocio, para que lo sepa al hacer lo programado con Plus cerrado. Sin la hora, para saber si cambió. */
export function noteOf(data: Data, bot: string): string {
	const clients = [...new Set((data.jobs ?? []).filter((one) => one.bot === bot && !one.done && one.contact).map((one) => one.contact!))].slice(0, 4);
	const each = clients.length ? Math.min(900, Math.floor(1800 / clients.length)) : 0;
	const told = clients.flatMap((id) => {
		const who = data.contacts.find((one) => one.id === id);
		return who ? [aboutClient(data, { contact: id, name: who.name, said: [] }).slice(0, each)] : [];
	});
	// La primera línea del resumen es la hora de ahora.
	const lines = brief(data, bot).split('\n').slice(1).join('\n');
	const tail = told.length ? `\n\nDe quienes tratan tus trabajos:\n${told.join('\n\n')}` : '';
	return lines.slice(0, room - 260 - tail.length) + tail;
}
