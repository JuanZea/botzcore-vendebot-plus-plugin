import type { Attached, Chat, Word } from './heart.svelte';

// Algo que la persona le dijo a un bot, mientras no se ve en su conversación; y cómo se sabe si llegó.

/**
 * Cómo va: sin conexión (`waiting`, sale solo al volver), de camino (`sending`), en la cola de botzcore hasta que el bot acabe (`queued`),
 * no se sabe si llegó (`doubt`) o no lo aceptó (`failed`).
 */
type State = 'waiting' | 'sending' | 'queued' | 'doubt' | 'failed';
export type Extra = {
	files?: Attached[];
	/** La pregunta que contesta: si mientras tanto el bot dijo algo más, se le cita. */
	ask?: string;
	/** Tras qué mensaje vale tal cual, sin citarla; o a qué pregunta de las que hace a mitad de lo suyo. */
	after?: string;
	guide?: { turn: string; question: string };
	/** No sale del campo del chat: lo que haya a medias en él se queda. */
	spare?: boolean;
	/** El pendiente que resuelve. */
	pend?: string;
};
export type Sent = Extra & {
	id: string;
	bot: string;
	session: string;
	text: string;
	files: Attached[];
	at: number;
	state: State;
	why?: string;
	/** Lo último que se había dicho al enviarlo: si llegó, está después. */
	tip?: string;
	/** Si llegó a salir de aquí. */
	left?: boolean;
	/** Con qué nombre está en la cola. */
	place?: string;
};

const names = (files: { id: string }[] = []) => files.map((one) => one.id).join();
export const same = (one: Sent, it: Pick<Word, 'text' | 'files'>) => it.text.trim() === one.text.trim() && names(it.files) === names(one.files);
/** Solo las letras: una cita puede llegar con otras comas. */
export const bare = (text: string) => text.normalize('NFD').replace(/[^\p{L}\p{N}]/gu, '').toLowerCase();
/** Si un mensaje de los que Plus manda sobre sus pendientes habla de esa pregunta. Nada, si no es de esos. */
export const about = (text: string, ask: string): boolean | undefined => (/^Sobre (?:«|lo que tenías pendiente:)/.test(text) ? bare(text).includes(bare(ask)) : undefined);
/** Sin a qué contestaba: citándolo, se entiende diga lo que diga el bot entre medias. */
export const loose = (one: Sent): Partial<Sent> => ({ after: undefined, guide: undefined, ask: undefined, text: one.ask ? `Sobre «${one.ask}»: ${one.text}` : one.text });

/** Si ya se ve en la conversación, o en su cola. */
export function there(one: Sent, chat?: Chat): boolean {
	if (!chat || one.tip === undefined) return false;
	if (chat.queued?.some((it) => same(one, it))) return true;
	const from = chat.spoken.findIndex((it) => it.id === one.tip);
	return chat.spoken.slice(from + 1).some((it) => it.by === 'person' && it.at > one.at - 60_000 && same(one, it));
}
/** Si la persona ya le contestó algo después de esa pregunta, desde otro sitio. */
export function answered(one: Sent, chat?: Chat): boolean {
	const at = chat?.spoken.findIndex((it) => it.id === one.after) ?? -1;
	return at >= 0 && chat!.spoken.slice(at + 1).some((it) => it.by === 'person' && it.who !== 'botzcore:desktop' && !it.sender && (!one.ask || about(it.text, one.ask) !== false));
}
