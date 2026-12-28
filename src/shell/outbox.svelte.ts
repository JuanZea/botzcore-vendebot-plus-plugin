import { untrack } from 'svelte';
import { SvelteSet } from 'svelte/reactivity';
import { heart, words, type Attached, type Chat } from './heart.svelte';
import { answered, loose, same, there, type Extra, type Sent } from './sent';

// Lo que la persona le dice a un bot, desde que lo envía hasta que se ve en su conversación de botzcore. Mientras tanto está aquí, a la
// vista y guardado en el equipo: no se pierde si el bot está ocupado, si cae la conexión ni si se cierra la página. Nada se dice dos veces
// solo: lo que no se sabe si llegó lo vuelve a enviar la persona.

const kept = 'vendebot-plus:enviando:';
/** Lo que esperaba conexión de hace más no se envía solo: puede haber dejado de venir a cuento. */
const fresh = 10 * 60_000;
const old = 3 * 86_400_000;
/** Lo que no dice si llegó o no. */
const unsure = ['away', 'broken', 'unreached'];
const rest = (ms: number) => new Promise<void>((done) => setTimeout(done, ms));
class Outbox {
	#all = $state<Sent[]>([]);
	/** En cada conversación, una cosa detrás de otra: así llegan en orden. */
	readonly #lines = new Map<string, Promise<void>>();
	/** Donde la persona mandó callar al bot: la cola espera a que ella diga. */
	readonly #hushed = new Set<string>();
	/** Las colas que se están poniendo en marcha solas. */
	readonly #waking = new SvelteSet<string>();
	readonly #page = crypto.randomUUID();
	#begun = false;
	/** Qué bots se alcanzan ahora, en una palabra que solo cambia si cambia eso. */
	readonly #near = $derived(heart.chats ? heart.bots.map(({ id }) => id).join() : '');

	/** Lo que aún no se ve en una conversación. Lo que está en la cola lo enseña la propia cola. */
	of = (session: string): Sent[] => this.#all.filter((one) => one.session === session && one.state !== 'queued');
	/** Lo que se quedó sin salir y pide que la persona haga algo, en cualquiera. */
	readonly stuck: Sent[] = $derived(this.#all.filter((one) => one.state !== 'queued' && one.state !== 'sending'));

	/** Lo envía. No hay que esperarlo: queda a la vista en su conversación, y ahí dice cómo va. */
	say(bot: string, session: string, text: string, extra: Extra = {}): void {
		const id = crypto.randomUUID();
		this.#hushed.delete(session);
		this.#all.push({ ...extra, id, bot, session, text, files: extra.files ?? [], at: Date.now(), state: 'sending' });
		this.#keep();
		this.#line(id);
	}
	/** Otra vez, porque lo pide la persona. */
	again(id: string): void {
		const one = this.#one(id);
		if (!one || one.state === 'sending') return;
		this.#put(id, { state: 'sending', why: undefined });
		this.#line(id);
	}
	drop(id: string): void {
		this.#all = this.#all.filter((one) => one.id !== id);
		this.#keep();
	}
	/** Saca de la cola lo que aún no salió, lo pusiera quien lo pusiera. Dice qué se estaba contestando, si era eso. */
	unqueue(bot: string, session: string, message: string): string | undefined {
		const one = this.#all.find((it) => it.place === message);
		if (one) this.drop(one.id);
		void heart.queue(bot, session, { message });
		return one?.pend;
	}
	/** Hace callar al bot. Lo que tuviera en cola no sale hasta que la persona lo diga. */
	hush(bot: string, session: string): void {
		this.#hushed.add(session);
		void heart.quiet(bot, session);
	}
	/** Pone en marcha una cola parada. */
	async resume(bot: string, session: string): Promise<void> {
		this.#hushed.delete(session);
		let why = await heart.queue(bot, session, { paused: false });
		if (why === 'stale') {
			await heart.visit(bot, session).catch(() => undefined);
			why = await heart.queue(bot, session, { paused: false });
		}
		if (why) throw new Error(words(why === 'closed' ? 'away' : why));
	}

	#one = (id: string) => this.#all.find((one) => one.id === id);
	#put(id: string, change: Partial<Sent>): void {
		const one = this.#one(id);
		if (one) Object.assign(one, change);
		this.#keep();
	}
	#line(id: string): void {
		const { session } = this.#one(id)!;
		const turn = (this.#lines.get(session) ?? Promise.resolve()).then(() => this.#deliver(id)).catch(() => this.#put(id, { state: 'doubt' }));
		this.#lines.set(session, turn);
	}

	async #deliver(id: string): Promise<void> {
		let why = 'busy';
		for (let nth = 0; nth < 8; nth++) {
			const one = this.#one(id);
			if (one?.state !== 'sending') return;
			const { bot, session } = one;
			if (!heart.chats) return this.#put(id, { state: 'waiting' });
			if (!heart.chat(bot, session)) await heart.visit(bot, session).catch(() => undefined);
			// Lo que quedó a medias pudo haber llegado: antes de insistir se mira.
			if (one.left && there(one, heart.chat(bot, session))) return this.drop(id);
			const now = heart.chat(bot, session);
			const had = new Set(now?.queued?.map((it) => it.id));
			this.#put(id, { tip: now?.spoken.at(-1)?.id ?? '', left: false });
			const how = await heart.hand(bot, session, one.text, $state.snapshot(one.files) as Attached[], { after: one.after, guide: one.guide, spare: one.spare, line: nth > 3, leaves: () => this.#put(id, { left: true }) });
			if (!how.why) {
				const its = how.queued ? heart.chat(bot, session)?.queued?.find((it) => !had.has(it.id) && same(one, it)) : undefined;
				return its ? this.#put(id, { state: 'queued', place: its.id }) : this.drop(id);
			}
			why = how.why;
			if (why === 'closed') return this.#put(id, { state: 'waiting' });
			if (unsure.includes(why)) return this.#put(id, { state: 'doubt' });
			if (why !== 'stale' && why !== 'busy') return this.#put(id, { state: 'failed', why: words(why) });
			// El bot empezó o acabó de contestar justo ahora: se mira cómo está y se vuelve a intentar.
			if (nth) await rest(nth * 250);
			await heart.visit(bot, session).catch(() => undefined);
			if (one.guide || one.after !== undefined) {
				const late = answered(one, heart.chat(bot, session));
				this.#put(id, loose(one));
				if (late) return this.#put(id, { state: 'failed', why: 'Ya le contestaste algo después de esa pregunta.' });
			}
		}
		this.#put(id, { state: 'failed', why: words(why) });
	}

	/** botzcore deja parada la cola si nadie la atendía cuando llegó el mensaje, y así no sale nunca: se pone en marcha en cuanto se puede. */
	async #wake(bot: string, session: string): Promise<void> {
		if (this.#waking.has(session)) return;
		this.#waking.add(session);
		for (let nth = 0; nth < 7; nth++) {
			await rest(300 * 2 ** nth);
			if (this.#hushed.has(session) || !this.#asleep(heart.chat(bot, session))) break;
			if ((await heart.queue(bot, session, { paused: false })) === 'stale') await heart.visit(bot, session).catch(() => undefined);
		}
		this.#waking.delete(session);
	}
	/** Si una cola está parada y no va a salir sola. */
	parked = (session: string, chat?: Chat): boolean => this.#asleep(chat) && !this.#waking.has(session);
	#asleep = (chat?: Chat) => !!chat?.queuePaused && chat.replying === undefined && !!chat.queued?.length;

	/** Mira la conexión, lo que va llegando y las colas, mientras se esté aquí. */
	begin(): () => void {
		this.#adopt();
		return $effect.root(() => {
			// Al volver la conexión sale lo que la esperaba, y de lo dudoso se mira si llegó.
			$effect(() => {
				const near = this.#near;
				if (near) untrack(() => this.#look(near));
			});
			// Lo que ya se ve en la conversación deja de estar aquí.
			$effect(() => {
				const seen = this.#all.filter((one) => {
					const chat = heart.chat(one.bot, one.session);
					return (one.state === 'doubt' || one.state === 'queued') && there(one, chat) && !chat?.queued?.some((it) => it.id === one.place);
				});
				if (seen.length) untrack(() => seen.forEach((one) => this.drop(one.id)));
			});
			// La cola vive en el equipo que atiende al bot: si se reinicia, lo que hubiera se pierde. Lo que salió de ella y no llega se dice.
			$effect(() => {
				const lost = this.#all.filter((one) => one.state === 'queued' && this.#missing(one));
				if (!lost.length) return;
				const wait = setTimeout(() => lost.forEach((one) => this.#one(one.id)?.state === 'queued' && this.#missing(one) && this.#put(one.id, { state: 'doubt' })), 5000);
				return () => clearTimeout(wait);
			});
			$effect(() => {
				const still = this.#all.filter((one) => one.state === 'queued' && this.#asleep(heart.chat(one.bot, one.session)));
				untrack(() => still.forEach((one) => void this.#wake(one.bot, one.session)));
			});
		});
	}
	#missing(one: Sent): boolean {
		const chat = heart.chat(one.bot, one.session);
		return heart.chats && !!chat && !chat.queued?.some((it) => it.id === one.place) && !there(one, chat);
	}
	#look(near = this.#near): void {
		for (const one of [...this.#all]) {
			if (!near.includes(one.bot)) continue;
			if (one.state === 'waiting') this.again(one.id);
			else if (one.state !== 'failed' && one.state !== 'sending') void heart.visit(one.bot, one.session).catch(() => undefined);
		}
	}

	// Cada página guarda lo suyo, y mientras está abierta lo tiene tomado: otra que se abra recoge solo lo de las que ya se cerraron.
	#keep(): void {
		try {
			if (this.#all.length) localStorage.setItem(kept + this.#page, JSON.stringify(this.#all));
			else localStorage.removeItem(kept + this.#page);
		} catch {
			// No cabe: queda a la vista, aunque no sobreviva a cerrar la página.
		}
	}
	#adopt(): void {
		if (this.#begun || !navigator.locks) return;
		this.#begun = true;
		void navigator.locks.request(kept + this.#page, () => new Promise(() => {}));
		for (const name of Object.keys(localStorage)) {
			if (!name.startsWith(kept) || name === kept + this.#page) continue;
			void navigator.locks.request(name, { ifAvailable: true }, (free) => {
				const text = free && localStorage.getItem(name);
				if (!text) return;
				let left: Sent[] = [];
				try {
					left = JSON.parse(text) as Sent[];
				} catch {
					// No se entiende: no hay nada que recuperar.
				}
				const now = Date.now();
				for (const one of left) {
					if (now - one.at > old) continue;
					if (one.state === 'sending') one.state = one.left ? 'doubt' : 'waiting';
					if (one.state === 'waiting' && now - one.at > fresh) [one.state, one.why] = ['failed', 'No había conexión.'];
					this.#all.push(one);
				}
				this.#keep();
				localStorage.removeItem(name);
				this.#look();
			});
		}
	}
}
export const outbox = new Outbox();
