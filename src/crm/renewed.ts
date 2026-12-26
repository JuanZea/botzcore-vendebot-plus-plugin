import { plain } from '../ui/plain';
import type { Data } from './types';

/** Lo guardado por una versión de antes, al día: los canales que iban por la pantalla de cada bot piden entrar otra vez, en la cuenta del negocio. */
export function renewed(data: Data): Data {
	for (const bot of data.bots) for (const link of bot.links ?? []) {
		delete (link as { hold?: boolean }).hold;
		if (link.inside && !link.quick?.on) Object.assign(link, { inside: false, trouble: undefined, pending: undefined, skipped: undefined });
	}
	// A prueba contestaba a los de una lista, llevara quien llevara el chat. Ahora manda quién lo lleva: los que no contestaba, son de la persona.
	for (const bot of data.bots) for (const link of bot.links ?? []) {
		if (link.owned) continue;
		link.owned = true;
		for (const talk of data.talks ?? []) {
			const who = talk.who === bot.id && data.contacts?.find((one) => one.id === talk.contact && one.channel === link.channel);
			if (who && (!link.on || (link.test && !link.only?.some((name) => plain(name) === plain(who.name))))) talk.who = 'yo';
		}
	}
	// La 0.8.4 daba por leído lo que solo había llegado: el dibujo es el mismo. Lo que se leyó de verdad vuelve a decirlo su marca.
	for (const bot of data.bots) for (const link of bot.links ?? []) {
		if (link.marks || link.channel !== 'WhatsApp') continue;
		link.marks = true;
		for (const talk of data.talks ?? []) if (data.contacts?.some((one) => one.id === talk.contact && one.channel === link.channel)) for (const one of talk.said ?? []) if (one.got === 'leido') one.got = 'entregado';
	}
	if (data.chores) data.chores = data.chores.filter((one) => (one.does as string) !== 'entrar');
	return data;
}
