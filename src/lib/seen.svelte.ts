import { getContext, setContext } from 'svelte';
import { lookOf, seedOf } from '@botzcore/ui';
import type { Bot, Seen, Talk } from '../kit.ts';
import type { Go } from './go.ts';
import { requests } from './pending.ts';

// Los bots y sus conversaciones, como Vendebot los cuenta (kit.bots.watch): una sola vez para todo Plus, y cada página
// los lee de aquí. Viven en botzcore: lo que se hace con ellos se hace allí, y llega aquí de vuelta.

export class Seeing {
	seen = $state<Seen>({ standing: 'starting', bots: [], talks: [] });
	closed = $state.raw<Record<string, number>>();
	closureError = $state(false);
	requests = $derived(this.closed ? this.seen.talks.flatMap((talk) => requests(talk, this.closed!)) : []);
	pending = $derived(this.requests.filter((item) => !item.closed).sort((a, b) => a.at - b.at));
	#version = 0;
	#closures: Go['talks']['closures'];

	constructor(go: Go) {
		this.#closures = go.talks.closures;
		$effect(() => go.bots.watch((now) => (this.seen = now)));
		const connected = $derived(this.open);
		$effect(() => {
			if (!connected) return;
			const refresh = () => void this.refreshClosures();
			refresh();
			window.addEventListener('focus', refresh);
			return () => window.removeEventListener('focus', refresh);
		});
	}

	async refreshClosures() {
		const version = ++this.#version;
		try {
			const closed = await this.#closures.list();
			if (version !== this.#version) return;
			this.closed = closed;
			this.closureError = false;
		} catch {
			if (version === this.#version) this.closureError = true;
		}
	}

	async mark(id: string, done: boolean) {
		const closed = await this.#closures.mark(id, done);
		this.#version++;
		this.closed = closed;
		this.closureError = false;
	}

	get open() {
		return this.seen.standing === 'open';
	}

	bot(id: string | undefined): Bot | undefined {
		return id ? this.seen.bots.find((one) => one.id === id) : undefined;
	}

	/** Las conversaciones de un bot, o las de todos: la última en que se habló primero. */
	talks(bot?: string): Talk[] {
		return bot ? this.seen.talks.filter((talk) => talk.bot === bot) : this.seen.talks;
	}
}

const key = Symbol('seen');
export const setSeeing = (seeing: Seeing) => setContext(key, seeing);
export const getSeeing = () => getContext<Seeing>(key);

/** Cómo se ve un bot y su número propio, como en botzcore (@botzcore/ui): la misma cara en todas partes. */
export const faceOf = (bot: Pick<Bot, 'id' | 'look'>) => ({ avatar: lookOf(bot), seed: seedOf(bot.id) });

/** Cómo se llama una conversación: por su nombre, o por el día en que empezó. */
const day = new Intl.DateTimeFormat('es-CO', { day: 'numeric', month: 'short' });
const hour = new Intl.DateTimeFormat('es-CO', { hour: 'numeric', minute: '2-digit' });
/** Cómo se llama una conversación: la que un plugin trajo de un canal, como se llama allí; las demás, por su nombre o su día. */
export const titleOf = (talk: Talk) => talk.via?.name ?? talk.name ?? `Conversación del ${day.format(talk.created)}`;

/** Cuándo: la hora, si fue hoy; el día, si no. */
export const when = (at: number) => (new Date(at).toDateString() === new Date().toDateString() ? hour.format(at) : day.format(at));
export const dayOf = (at: number) => day.format(at);

/** Lo último que pasó en una conversación. */
export const lastAt = (talk: Talk) => talk.spoken.at(-1)?.at ?? talk.created;
