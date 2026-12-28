import type { DraftPlace } from '@botzcore/ui';
import { alone, pendingIn, saidIn, trailOf, type Report, type Trail } from './asked';
import { pause } from '../crm/pace';
import { looksOwed, type AccountPasskey, type AccountSession } from '@botzcore/ui';
import { untrack } from 'svelte';
import { SvelteMap } from 'svelte/reactivity';

// Lo que Plus le pide a botzcore, con lo que él da a sus apps (`/client.js`): los motores de la persona, los bots del negocio y
// lo que se habla con ellos, sus negocios y su cuenta. Son los mismos bots y los mismos chats que enseña Vendebot. Nada de aquí
// sabe de ventas: eso es de crm/.

export type BotTold = { id: string; name: string; created: number; rules: string; look?: string | null; /** En qué máquina contesta, si se le dio una. */ machine?: string | null };
export type Attached = { id: string; name: string; kind: string; size: number; /** Su imagen pequeña, si la tiene. */ preview?: string };
type Spoken = { id: string; by: 'person' | 'bot'; text: string; at: number };
type Session = { id: string; bot: string; name: string | null; created: number; /** La máquina en que se contesta: la de la primera vez. */ machine?: string | null };
/** Lo que cuenta un motor, en lo que se lee aquí (botzcore: engine/protocol/Told.ts). */
type Told =
	| { tell: 'sessions'; bot: string; sessions: Session[] }
	| { tell: 'begun'; session: Session }
	| { tell: 'chat'; bot: string; session: string; spoken: Spoken[]; replying: string | null; activities?: Record<string, Report>; live_activity?: Report | null }
	| { tell: 'mind.report'; bot: string; session: string; report: Report }
	| { tell: 'said'; bot: string; session: string; spoken: Spoken }
	| { tell: 'replying'; bot: string; session: string; text: string }
	| { tell: 'replied'; bot: string; session: string; why: string | null };

type Where = object;
export type Which = 'browser' | 'computer';
export type Channel = { send(message: string): void; close(): void };
interface Engine {
	readonly link: 'reaching' | 'open' | 'away';
	/** Por qué no está abierta la línea, si se sabe. */
	readonly why?: string;
	/** Si ahí cada bot tiene dos sitios, su navegador y un mini PC, y hay que decir de cuál se habla. */
	readonly both?: boolean;
	/** Cómo va la instalación de lo que les da pantalla. */
	readonly desktopSetup?: string;
	readonly bots: BotTold[];
	readonly listed: boolean;
	connect(): Promise<string | undefined>;
	/** Pide algo: nada si se hizo, o por qué no. */
	ask(ask: { ask: string; [more: string]: unknown }): Promise<string | undefined>;
	put(bot: string, file: File, held: (bytes: number) => void): Promise<Attached>;
	/** Los plugins del negocio; con `now`, volviendo a leer cada uno de su enlace. */
	/** Lo programado de un bot, y lo que recuerda. */
	agenda?(bot: string, change: { kind: string }): Promise<{ said: unknown } | { refused: string }>;
	onAgenda?(heard: (bot: string) => void): () => void;
	mind?(bot: string, change: { kind: string }): Promise<{ said: unknown } | { refused: string }>;
	plugins?(now?: boolean): Promise<Plugged>;
	/** Pone uno por su enlace, apagado; y lo enciende. */
	addPlugin?(link: string): Promise<Plugged>;
	turnPlugin?(id: string, on: boolean): Promise<Plugged>;
	/** Lo que se ve en el navegador de un bot, en directo. No todas las versiones de botzcore lo dan. */
	watchDesktop?(bot: string, preview: boolean, receive: (data: string | Blob | Uint8Array) => void | Promise<void>, closed: (why?: string) => void, which?: Which): Channel;
	desktopCommand?(bot: string, action: 'status' | 'open' | 'browser', which?: Which): Promise<{ said: { assigned: boolean; running: boolean } } | { refused: string }>;
	/** Lo hablado en cada conversación que se abrió, como lo lleva botzcore: la de siempre de un bot, su Home, va por el id del bot. */
	readonly talks?: Record<string, Chat>;
	readonly sessions?: Record<string, Place[]>;
	/** Trae lo último de una conversación, y lo de antes de lo que ya se ve. */
	recent?(bot: string, session?: string): Promise<string | undefined>;
	earlier?(bot: string, session?: string): Promise<string | undefined>;
	/** `after` es lo último que se veía al escribirlo: si el bot dijo algo más, botzcore no lo da por bueno. */
	say?(bot: string, text: string, files?: Attached[], session?: string, after?: string): Promise<string | undefined>;
	/** Lo que se está escribiendo en una conversación, que botzcore guarda; y los archivos que ya están enteros en esta página. */
	drafted?(bot: string, session?: string): Promise<{ text: string; files: Attached[] }>;
	draft?(bot: string, text: string | undefined, files: Attached[], session?: string): Promise<string | undefined>;
	written?(bot: string, heard: (written: { text: string; files: Attached[] }) => void, session?: string): () => void;
	drop?(bot: string, file: string): Promise<string | undefined>;
	readonly wholes?: Record<string, string>;
	bring?(bot: string, file: Attached, requested?: boolean): Promise<void>;
	/** Lo que la persona diría ahora, lo más probable primero. */
	foresee?(bot: string, session?: string): Promise<{ said: string[] } | { refused: string }>;
}
/** Un paso de lo que hizo un bot en un turno. */
export type Step = { kind: string; ms: number; count: number; failed: boolean; summary?: string; status?: string; desktop?: { pc?: boolean } | null };
/** Lo que hizo en un turno. */
export type Deed = Report & { steps?: Step[]; elapsed?: number; proposals?: number; acknowledgement?: string };
/** Algo dicho en una conversación de botzcore. `who`, si no lo dijo la persona de esta página: otra, o el aviso de su escritorio. */
export type Word = { id: string; by: 'person' | 'bot'; who?: string; sender?: { name: string; reply_to?: string }; text: string; at: number; files?: Attached[] };
export type Chat = { spoken: Word[]; replying?: string; older?: string; why?: string; activities?: Record<string, Deed>; report?: Deed; during?: { turn: string; question: string }; /** Lo que espera a que acabe de contestar, y si está parado: entonces no sale solo. */ queued?: { id: string; text: string; files?: Attached[] }[]; queuePaused?: boolean; sending?: Word };
export type Place = { id: string; name: string | null; created: number; focus?: string; parent?: string; responding?: boolean };
/** Lo que un bot propone recordar, o ya recuerda. `replacement`, si cambia algo que recordaba. */
export type Note = { key: string; revision: string; kind: 'core' | 'reference' | 'proposal' | 'profile'; text: string; details?: string; reason: string; at: number; replacement?: { key: string; revision: string; before: string } };
type Installed = { id: string; own?: boolean; line?: boolean };
interface Engines {
	readonly own: Engine;
	readonly installed: Installed[] | undefined;
	/** La máquina que guarda sus datos, como la nombra la nube; y su motor, si se alcanza. */
	readonly keeper: Installed | undefined;
	readonly ownId: string | undefined;
	readonly data: Engine | undefined;
	/** El motor de una máquina, si se alcanza. */
	of?(id: string): Engine | undefined;
	open(): () => void;
	watch(): unknown;
}
type Plugged = { said: { id: string; version: string; at?: string; added?: boolean; on?: boolean }[] } | { refused: string };
/** Por dónde se avisan de un cambio de negocio las pestañas de botzcore y las de Vendebot. */
const channels = ['botzcore-environment', 'vendebot-business'];
export type Client = {
	Engine: new (where: Where, means: { known: object; heard: (told: Told) => void; owed: typeof looksOwed }) => Engine;
	Engines: new (own: Engine, tending: { listed: object; far: Map<string, Engine>; line: (where: Where) => Engine }) => Engines;
	here(): Where;
	unknown(where: Where): object;
	self?(): Promise<{ since?: number }>;
	passkeys?(): Promise<AccountPasskey[]>;
	addPasskey?(): Promise<void>;
	removePasskey?(id: string): Promise<void>;
	canMakePasskeys?(): boolean;
	openSessions?(): Promise<AccountSession[]>;
	closeSession?(token: string): Promise<void>;
	closeOthers?(): Promise<void>;
	Stale?: new () => Error;
	declined?: (wrong: unknown) => boolean;
};

type Member = { email: string; name: string; since: number };
export type Made = { id: string; name: string; since: number; principal: boolean; members: Member[] };
export type Joined = { id: string; name: string; owner: string; ownerName: string; since: number };
export type Environments = { in: string; own: Made[]; joined: Joined[] };

/**
 * Cómo está la conexión: aún no se sabe quién entró (`starting`), nadie (`out`), el navegador espera permiso para hablar con este
 * equipo (`unasked`), buscando el motor (`reaching`), dentro (`open`) o sin alcanzarlo (`away`).
 */
export type Standing = 'starting' | 'out' | 'unasked' | 'reaching' | 'open' | 'away';
type Said = ReturnType<typeof saidIn>[number];
export type Talk = { bot: string; session: string; name: string | null; created: number; machine?: string | null; spoken: Spoken[]; read: boolean; /** Lo que va contestando, mientras contesta. */ replying?: string; /** Lo que preguntó a mitad de cada respuesta, y lo que se le contestó. */ trail?: Trail; /** Por qué se quedó sin respuesta lo último, si pasó. */ why?: string };

/** Un valor del que Svelte oye cada cambio, también por dentro. */
function watched<T extends object>(value: T): T {
	const kept = $state(value);
	return kept;
}

/** Lo que botzcore da a sus apps para hablar con los motores. Está en `/client.js`; el Vendebot de antes del 16 de diciembre de 2026 lo tenía en su puerta (`/door/client.js`). */
const bring = (path: string) => import(/* @vite-ignore */ new URL(path, location.origin).href) as Promise<Client>;

/** Por qué algo no se hizo, en palabras de la persona. */
export function words(why: string): string {
	switch (why) {
		case 'bodiless':
		case 'unlogged':
			return 'El bot no tiene una cuenta con la que responder: conéctala en botzcore, Ajustes → «Proveedores».';
		case 'brainless':
			return 'En la máquina del bot no está instalado el programa con el que responde.';
		case 'mute':
			return 'El programa que responde no dio respuesta. Inténtalo de nuevo.';
		case 'offline':
		case 'away':
			return 'El motor de botzcore no contesta ahora.';
		case 'busy':
			return 'El bot está con otra cosa: espera a que termine.';
		case 'updating':
			return 'botzcore se está actualizando. Inténtalo en un momento.';
		case 'provideroffline':
			return 'No se pudo conectar con el proveedor de IA. Revisa tu internet e inténtalo de nuevo.';
		case 'moving':
			return 'La máquina de este bot está cambiando. Inténtalo en un momento.';
		case 'preparing':
			return 'La máquina de este bot se está preparando. Inténtalo en un momento.';
		case 'unsaid':
			return 'Eso es demasiado largo para decirlo de una vez.';
		case 'missing':
			return 'Eso ya no está en botzcore.';
		case 'denied':
			return 'No tienes permiso para hacer eso aquí.';
		case 'unfit':
			return 'Ese archivo pesa más de lo que botzcore acepta.';
		default:
			return `botzcore no lo hizo (${why}).`;
	}
}
/** No se sabe si se hizo: se cortó la línea, o pasó demasiado tiempo. */
export class Unsure extends Error {}
/** Le llegó, y se quedó sin contestar: se le puede volver a pedir. */
export class Unanswered extends Unsure {}

const key = (bot: string, session: string) => `${bot}/${session}`;
const said = ({ id, by, text, at }: Spoken): Spoken => ({ id, by, text, at });
type Waiting = { from: number; done: (text: string) => void; fail: (why: Error) => void };

async function door<T>(path: string, method: string, body: unknown, otherwise: string): Promise<T> {
	const response = await fetch(path, { method, headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }).catch(() => undefined);
	const answered = (await response?.json().catch(() => undefined)) as (T & { message?: string }) | undefined;
	if (!response?.ok) throw new Error(answered?.message ?? otherwise);
	return answered as T;
}

/** Las conversaciones en que se le encarga lo de los clientes, y lo programado. */
export const desk = 'Clientes';
export const planned = 'Programadas';
/** La conversación en que se le pide lo que tiene pendiente de la persona. */
export const owing = 'Pendientes';
export type Power = 'on' | 'off' | 'none' | { why: string };
/** Por qué una máquina no da todavía navegador. */
const settings: Record<string, string> = {
	space: 'A esa máquina le falta espacio para instalar el navegador del bot.',
	incompatible: 'Esa máquina no puede darle navegador al bot. Elígele otra en botzcore.'
};

class Heart {
	#engines = $state.raw<Engines>();
	#out = $state(false);
	#started?: Promise<void>;
	client?: Client;
	/** Con qué cuenta se entró. */
	account = $state.raw<{ email: string; owner: boolean }>();
	/** Los negocios de la persona, y en cuál está el navegador. */
	places = $state.raw<Environments>();
	readonly #talks = new SvelteMap<string, Talk>();
	/** Qué motor las contó: si es otro, se piden de nuevo. */
	#of?: Engine;
	/** Lo ya pedido en la línea de ahora: si cae, se pide otra vez. */
	readonly #asked = new Set<string>();
	readonly #listed = new Set<string>();
	#begun?: Session;
	readonly #waiting = new Map<string, Waiting>();

	start(): Promise<void> {
		return (this.#started ??= this.#begin().catch((wrong) => {
			this.#started = undefined;
			throw wrong;
		}));
	}

	async #begin(): Promise<void> {
		const account = await fetch('/door/account', { cache: 'no-store' }).catch(() => undefined);
		if (!account?.ok) {
			this.#out = true;
			return;
		}
		this.#out = false;
		const who = (await account.json().catch(() => ({}))) as { email?: string; owner?: boolean };
		this.account = { email: who.email ?? '', owner: !!who.owner };
		const [client] = await Promise.all([
			bring('/client.js').catch(() => bring('/door/client.js')),
			fetch('/door/environments', { cache: 'no-store' })
				.then((got) => (got.ok ? got.json() : undefined))
				.then((got: Environments | undefined) => (this.places = got))
				.catch(() => undefined)
		]);
		this.client = client;
		const engines = this.#gather(client);
		engines.open();
		$effect.root(() => {
			$effect(() => void engines.watch());
			// Una página de `.localhost` es de este equipo: el navegador no pregunta, y se conecta sin esperar permiso.
			$effect(() => {
				if (location.hostname.endsWith('.localhost') && engines.own.why === 'unasked' && engines.own.link === 'away') void engines.own.connect();
			});
			$effect(() => {
				const engine = this.engine;
				if (engine !== this.#of) {
					this.#of = engine;
					this.#talks.clear();
					this.#asked.clear();
					this.#listed.clear();
				}
				if (engine?.link !== 'open' || !engine.listed) return void this.#asked.clear();
				const ids = engine.bots.map(({ id }) => id);
				// Lo que conteste cambia los chats: si contara como leído aquí, se volvería a preguntar sin fin.
				untrack(() => {
					for (const id of ids) {
						if (this.#asked.has(id)) continue;
						this.#asked.add(id);
						void engine.ask({ ask: 'session.list', bot: id });
					}
					// Lo que se estaba esperando cuando cayó la línea: se vuelve a mirar cómo quedó.
					for (const at of [...this.#waiting.keys()]) {
						const [bot, session] = at.split('/');
						void engine.ask({ ask: 'chat.look', bot, session });
					}
				});
			});
		});
		this.#engines = engines;
	}

	#gather(client: Client): Engines {
		const line = (where: Where) => {
			const engine: Engine = new client.Engine(where, { known: watched(client.unknown(where)), heard: (told) => this.#hear(engine, told), owed: looksOwed });
			return engine;
		};
		return new client.Engines(line(client.here()), { listed: watched({ listed: Date.now() }), far: new SvelteMap(), line });
	}

	#hear(engine: Engine, told: Told): void {
		if (engine !== this.#engines?.data) return;
		switch (told.tell) {
			case 'sessions': {
				const { bot, sessions } = told;
				const there = new Set(sessions.map(({ id }) => key(bot, id)));
				for (const [at, talk] of this.#talks) if (talk.bot === bot && !there.has(at)) this.#talks.delete(at);
				for (const session of sessions) this.#keep(session);
				this.#listed.add(bot);
				break;
			}
			case 'begun': {
				this.#begun = told.session;
				this.#keep(told.session);
				this.#talks.get(key(told.session.bot, told.session.id))!.read = true;
				break;
			}
			case 'chat': {
				const at = key(told.bot, told.session);
				const talk = this.#talks.get(at);
				if (talk) Object.assign(talk, { spoken: told.spoken.map(said), read: true, replying: told.replying ?? undefined, trail: trailOf(told.activities, told.live_activity), why: told.activities?.[told.spoken.at(-1)?.id ?? '']?.failure ?? undefined });
				this.#asks(talk);
				if (told.replying === null && talk?.spoken.at(-1)?.by === 'bot') this.#settle(at);
				break;
			}
			case 'said': {
				const talk = this.#talks.get(key(told.bot, told.session));
				if (talk && !talk.spoken.some(({ id }) => id === told.spoken.id)) talk.spoken.push(said(told.spoken));
				break;
			}
			case 'mind.report': {
				const talk = this.#talks.get(key(told.bot, told.session));
				if (!talk || !told.report.dialogue?.entries.length) break;
				talk.trail = { ...talk.trail, ...trailOf(undefined, told.report) };
				this.#asks(talk);
				break;
			}
			case 'replying': {
				const talk = this.#talks.get(key(told.bot, told.session));
				if (talk) talk.replying = told.text;
				break;
			}
			case 'replied': {
				const at = key(told.bot, told.session);
				const talk = this.#talks.get(at);
				if (talk) talk.replying = undefined;
				// Lo último que dijo puede llegar justo detrás.
				setTimeout(() => this.#settle(at, told.why ?? undefined, true), 60);
			}
		}
	}
	/** A qué preguntas se contestó ya desde aquí que no hay nadie. */
	readonly #alone = new Set<string>();
	/** Si pregunta algo donde no hay nadie que le conteste (lo que hace con los clientes o a su hora), que siga con lo que sabe. */
	#asks(talk?: Talk) {
		const open = pendingIn(talk);
		if (!open || (talk!.name !== desk && talk!.name !== planned && talk!.name !== owing) || this.#alone.has(open.id)) return;
		this.#alone.add(open.id);
		void this.guide(talk!.bot, talk!.name, alone, open).catch(() => undefined);
	}
	/** Lo que pregunta un bot en la conversación de ese nombre: no sigue hasta que se le conteste. */
	askedIn = (bot: string, name: string): Said | undefined => {
		const talk = this.talkOf(bot, name);
		const open = pendingIn(talk);
		return open && saidIn(Object.values(talk!.trail!).find((one) => one.turn === open.turn), 0).find((one) => one.id === open.id);
	};
	/** Le contesta a lo que preguntó, y sigue con lo que estaba. */
	async guide(bot: string, name: string, text: string, open = pendingIn(this.talkOf(bot, name))) {
		const talk = this.talkOf(bot, name);
		if (!talk || !open || this.engine?.link !== 'open') throw new Error(words('away'));
		const refused = await this.engine.ask({ ask: 'chat.guide', bot, session: talk.session, turn: open.turn, question: open.id, text });
		if (refused) throw new Error(refused === 'busy' ? 'Esa pregunta ya se respondió, o ya no la espera.' : words(refused));
	}
	#settle(at: string, why?: string, over = false) {
		const waiting = this.#waiting.get(at);
		if (!waiting) return;
		const texts = (this.#talks.get(at)?.spoken ?? []).filter((one) => one.by === 'bot' && one.at >= waiting.from).map((one) => one.text);
		if (!why && !texts.length && !over) return;
		this.#waiting.delete(at);
		// Sin cuenta o sin programa no llegó a empezar; lo demás se cortó por el camino.
		if (why) waiting.fail(['bodiless', 'unlogged', 'brainless'].includes(why) ? new Error(words(why)) : new Unanswered(words(why)));
		else waiting.done(texts.join('\n\n'));
	}

	#keep({ id, bot, name, created, machine }: Session): void {
		const there = this.#talks.get(key(bot, id));
		if (there) Object.assign(there, { name, machine });
		else this.#talks.set(key(bot, id), watched<Talk>({ bot, session: id, name, created, machine, spoken: [], read: false }));
	}

	get engine(): Engine | undefined {
		return this.#engines?.data;
	}

	get standing(): Standing {
		if (this.#out) return 'out';
		const engines = this.#engines;
		if (!engines) return 'starting';
		const engine = this.engine;
		if (engine?.link === 'open') return engine.listed ? 'open' : 'reaching';
		if (engines.own.link === 'reaching' || engines.installed === undefined) return 'reaching';
		const keeper = engines.keeper;
		if (keeper && keeper.id !== engines.ownId) return engine?.link === 'reaching' || (keeper.line && !engine) ? 'reaching' : 'away';
		return engines.own.why === 'unasked' ? 'unasked' : 'away';
	}

	/** Llega al motor de este equipo porque la persona lo pidió: el navegador le pregunta si deja. */
	allow = async (): Promise<void> => void (await this.#engines?.own.connect());

	get bots(): BotTold[] {
		return this.engine?.bots ?? [];
	}

	async #do(ask: { ask: string; [more: string]: unknown }): Promise<void> {
		const engine = this.engine;
		if (!engine || engine.link !== 'open') throw new Error(words('away'));
		const refused = await engine.ask(ask);
		if (refused) throw new Error(words(refused));
	}

	// Los bots, como los lleva botzcore: cada cambio se lo cuenta a todas sus apps.

	/** Crea un bot. Su id, en cuanto el motor lo cuenta. */
	async create(name: string): Promise<string> {
		const before = new Set(this.bots.map(({ id }) => id));
		await this.#do({ ask: 'bot.create', name });
		for (let tries = 0; tries < 40; tries++) {
			const made = this.bots.find((one) => !before.has(one.id) && one.name === name) ?? this.bots.find((one) => !before.has(one.id));
			if (made) return made.id;
			await pause(100);
		}
		throw new Error(words('missing'));
	}
	rename = (bot: string, name: string) => this.#do({ ask: 'bot.rename', bot, name });
	look = (bot: string, look: string) => this.#do({ ask: 'bot.look', bot, look });
	rule = (bot: string, rules: string) => this.#do({ ask: 'bot.rule', bot, rules });
	remove = (bot: string) => this.#do({ ask: 'bot.remove', bot });

	/** La conversación con un bot que lleva ese nombre: la que hay, o una que se empieza. */
	async session(bot: string, name: string): Promise<string> {
		for (let tries = 0; !this.#listed.has(bot) && tries < 50; tries++) await pause(100);
		const had = [...this.#talks.values()].filter((one) => one.bot === bot && one.name === name).sort((a, b) => b.created - a.created)[0];
		if (had) {
			if (!had.read) await this.#do({ ask: 'chat.look', bot, session: had.session });
			for (let tries = 0; !this.#talks.get(key(bot, had.session))?.read && tries < 50; tries++) await pause(100);
			return had.session;
		}
		this.#begun = undefined;
		await this.#do({ ask: 'session.begin', bot, name });
		// Se cuenta antes de darse por hecho.
		const begun = this.#begun as Session | undefined;
		if (!begun) throw new Error(words('missing'));
		return begun.id;
	}
	talkOf = (bot: string, name: string): Talk | undefined => [...this.#talks.values()].filter((one) => one.bot === bot && one.name === name).sort((a, b) => b.created - a.created)[0];
	/** Lo que se le ha dicho ya en esa conversación, desde donde se sepa. */
	told = (bot: string, name: string): string[] => this.talkOf(bot, name)?.spoken.filter((one) => one.by === 'person').map((one) => one.text) ?? [];

	/** Lo que cada conversación tiene por delante: un turno detrás de otro. */
	readonly #queue = new Map<string, Promise<unknown>>();
	/** Le dice algo a un bot en la conversación de ese nombre, y espera a que termine. Lo que contestó. */
	turn(bot: string, name: string, text: string, how: { files?: File[]; most?: number; /** Es para que conteste a lo último que se le dijo, que no pudo. */ again?: boolean; /** Ya está contestando: solo se espera a que termine. */ follow?: boolean } = {}): Promise<string> {
		const at = key(bot, name);
		const turn = (this.#queue.get(at) ?? Promise.resolve()).catch(() => undefined).then(() => this.#turn(bot, name, text, how));
		this.#queue.set(at, turn);
		void turn.catch(() => undefined).finally(() => this.#queue.get(at) === turn && this.#queue.delete(at));
		return turn;
	}
	async #turn(bot: string, name: string, text: string, { files = [], most = 20 * 60_000, again = false, follow = false }: { files?: File[]; most?: number; again?: boolean; follow?: boolean }): Promise<string> {
		const engine = this.engine;
		if (!engine || engine.link !== 'open') throw new Error(words('away'));
		const session = await this.session(bot, name);
		const at = key(bot, session);
		// Si aún contesta algo de antes (de otra pestaña, o de antes de recargar), se le deja acabar.
		for (let waited = 0; !follow && this.#talks.get(at)?.replying !== undefined; waited += 500) {
			if (waited > 5 * 60_000) throw new Error(words('busy'));
			await pause(500);
		}
		if (follow && this.#talks.get(at)?.replying === undefined) return this.lately(bot, name)?.text ?? '';
		const attached: Attached[] = [];
		const began = Date.now();
		// botzcore vuelve a contestar a lo que quedó sin respuesta, sin decirlo otra vez. Si ya no es lo último, no lo hace, y se dice de nuevo.
		const left = again ? this.#talks.get(at)?.spoken.at(-1) : undefined;
		let question = left?.by === 'person' ? left.id : undefined;
		if (!question) for (const file of files) attached.push(await engine.put(bot, file, () => undefined));
		while (true) {
			// De nuevo en cada intento: lo que conteste a lo anterior mientras se espera no es la respuesta a esto.
			const from: number = this.#talks.get(at)?.spoken.at(-1)?.at ?? 0;
			let over: ReturnType<typeof setTimeout> | undefined;
			const answer = new Promise<string>((done, fail) => {
				const late = () => {
					// Lo que tarda la persona en contestarle no cuenta.
					if (pendingIn(this.#talks.get(at))) return void (over = setTimeout(late, 60_000));
					this.#waiting.delete(at);
					fail(new Unsure('El bot tardó demasiado en contestar.'));
				};
				over = setTimeout(late, most);
				this.#waiting.set(at, { from: from + 1, done: (said) => (clearTimeout(over), done(said)), fail: (why) => (clearTimeout(over), fail(why)) });
			});
			answer.catch(() => undefined);
			if (follow) return answer;
			const refused = await engine.ask(question ? { ask: 'chat.retry', bot, session, question } : { ask: 'chat.say', bot, session, text, ...(attached.length && { files: attached }) });
			if (!refused) return answer;
			clearTimeout(over);
			this.#waiting.delete(at);
			if (question && refused !== 'busy' && refused !== 'updating') {
				question = undefined;
				for (const file of files) attached.push(await engine.put(bot, file, () => undefined));
				continue;
			}
			// botzcore tarda un poco en cerrar un turno aunque ya se vea la respuesta, y al recargar no se sabe si queda uno: no se dijo nada, así
			// que se espera y se vuelve a decir.
			if ((refused !== 'busy' && refused !== 'updating') || Date.now() - began > 3 * 60_000) throw new Error(words(refused));
			await pause(1200);
		}
	}

	// La agenda de botzcore y lo que recuerda cada bot. Quien las lee es crm/agenda.svelte.ts.
	get hasAgenda(): boolean {
		return typeof this.engine?.agenda === 'function';
	}
	get hasMind(): boolean {
		return typeof this.engine?.mind === 'function';
	}
	async #answer<T>(what: 'agenda' | 'mind', bot: string, change: { kind: string }): Promise<{ said: T } | { refused: string }> {
		const engine = this.engine;
		if (engine?.link !== 'open') return { refused: 'away' };
		return ((await engine[what]?.(bot, change)) ?? { refused: 'missing' }) as { said: T } | { refused: string };
	}
	agenda = <T>(bot: string, change: { kind: string; [more: string]: unknown }) => this.#answer<T>('agenda', bot, change);
	mind = <T>(bot: string, change: { kind: string; [more: string]: unknown }) => this.#answer<T>('mind', bot, change);
	/** Avisa cuando cambia la agenda de un bot, sea quien sea el motor. */
	onAgenda(heard: (bot: string) => void): () => void {
		return $effect.root(() => {
			$effect(() => this.engine?.onAgenda?.(heard));
		});
	}
	/** Quién está aquí, en unas letras: en los datos del negocio no va su correo. */
	get me(): string {
		let sum = 0x811c9dc5;
		for (const one of this.account?.email.toLowerCase() ?? '') sum = Math.imul(sum ^ one.codePointAt(0)!, 0x01000193) >>> 0;
		return sum.toString(36);
	}
	/** Si el negocio es de quien está aquí, y no uno al que la invitaron. */
	get owns(): boolean {
		return !this.places || !this.places.joined.some((one) => one.id === this.places!.in);
	}
	/** Lo último que se le dijo, si se quedó sin respuesta, y por qué si se sabe. */
	lost = (bot: string, name: string): { id: string; why?: string } | undefined => {
		const talk = this.talkOf(bot, name);
		const one = talk?.spoken.at(-1);
		return talk?.read && talk.replying === undefined && one?.by === 'person' ? { id: one.id, why: talk.why && words(talk.why) } : undefined;
	};
	/** Lo último que dijo el bot en la conversación de ese nombre, si no se le ha dicho nada después. */
	lately = (bot: string, name: string): Spoken | undefined => {
		const one = this.talkOf(bot, name)?.spoken.at(-1);
		return one?.by === 'bot' ? one : undefined;
	};
	/** Trae la conversación de ese nombre, si la hay y aún no se había mirado. */
	async peek(bot: string, name: string): Promise<void> {
		for (let tries = 0; !this.#listed.has(bot) && tries < 100; tries++) await pause(150);
		await this.spokenIn(bot, name);
	}
	/** Lo dicho en la conversación de ese nombre, o nada si no la hay. */
	async spokenIn(bot: string, name: string): Promise<Spoken[] | undefined> {
		const talk = this.#listed.has(bot) ? this.talkOf(bot, name) : undefined;
		if (!this.#listed.has(bot)) return;
		if (!talk) return [];
		if (!talk.read) await this.session(bot, name);
		return talk.read ? talk.spoken : undefined;
	}

	/** Le hace dejar lo que está contestando en esa conversación. */
	async stop(bot: string, name: string): Promise<void> {
		const talk = this.talkOf(bot, name);
		if (talk) await this.engine?.ask({ ask: 'chat.stop', bot, session: talk.session });
	}
	/**
	 * Empieza de cero la conversación de ese nombre: lo que se dijo va a la papelera de botzcore, y el bot ya no lo tiene en cuenta. Si
	 * está en medio de algo, primero se detiene.
	 */
	async afresh(bot: string, name: string): Promise<void> {
		for (let tries = 0; !this.#listed.has(bot) && tries < 50; tries++) await pause(100);
		const engine = this.engine;
		if (!engine || engine.link !== 'open') throw new Error(words('away'));
		const talk = this.talkOf(bot, name);
		if (!talk) return;
		const kept = `${name}, hasta el ${new Date().toLocaleDateString('es', { day: 'numeric', month: 'short' })}`;
		let refused = 'busy';
		for (let tries = 0; refused === 'busy' && tries < 20; tries++) {
			if (tries) await pause(500);
			refused = (await engine.ask({ ask: 'session.clear', bot, session: talk.session, name: kept })) ?? '';
			if (refused === 'busy' && tries % 6 === 0) await engine.ask({ ask: 'chat.stop', bot, session: talk.session });
		}
		if (refused) throw new Error(words(refused));
		talk.spoken = [];
		talk.replying = undefined;
	}
	/**
	 * El motor que tiene la pantalla de un bot: el de la máquina en que contesta, que no siempre es la que guarda los datos. Sin decir
	 * ninguna, esa.
	 */
	#seat(bot: string): Engine | undefined {
		const machine = this.talkOf(bot, desk)?.machine ?? this.bots.find((one) => one.id === bot)?.machine;
		return machine && this.#engines?.of ? this.#engines.of(machine) : this.engine;
	}
	/**
	 * La pantalla de un bot, en directo: lo que se ve (imágenes) y cómo está (texto), y por dónde decirle lo que hace la persona cuando la
	 * toma. Solo hay una a la vez en cada página.
	 */
	screen(bot: string, receive: (data: string | Blob) => void | Promise<void>, closed: (why?: string) => void, which: Which = 'browser'): Channel | undefined {
		const engine = this.#seat(bot);
		if (!engine?.watchDesktop || engine.link !== 'open') return;
		return engine.watchDesktop(bot, false, (data) => (data instanceof Uint8Array ? undefined : receive(data)), closed, engine.both ? which : undefined);
	}
	/** Si está encendida, apagada o sin activar: así está hasta que la persona se la da al bot. Con `open`, se la da y la enciende. */
	async power(bot: string, open = false, which: Which = 'browser'): Promise<Power> {
		const engine = this.#seat(bot);
		if (!engine || engine.link !== 'open') return { why: 'La máquina en que contesta este bot está sin conexión: enciéndela, o elígele otra en botzcore.' };
		if (engine.desktopSetup && engine.desktopSetup !== 'ready') return { why: settings[engine.desktopSetup] ?? 'Su navegador se está instalando en esa máquina. Espera unos minutos.' };
		const answer = await engine.desktopCommand?.(bot, open ? 'open' : 'status', engine.both ? which : undefined).catch(() => undefined);
		if (!answer) return { why: 'Esa máquina no da navegador a los bots. Actualiza botzcore en ella.' };
		if ('refused' in answer) return { why: answer.refused === 'busy' ? 'El bot está con otra cosa: espera a que termine y vuelve a intentarlo.' : words(answer.refused) };
		return answer.said.running ? 'on' : answer.said.assigned ? 'off' : 'none';
	}
	/**
	 * Por dónde se llega a la pantalla de un bot, en una palabra que solo cambia cuando cambia eso. La lista de bots se renueva cada pocos
	 * segundos: quien mira la pantalla se guía por esto, y no la vuelve a abrir cada vez.
	 */
	wayTo(bot: string): string {
		const engine = this.#seat(bot);
		if (!engine || engine.link !== 'open' || this.standing !== 'open') return '';
		return `${this.talkOf(bot, desk)?.machine ?? this.bots.find((one) => one.id === bot)?.machine ?? 'suya'}${engine.both ? ' navegador' : ''}`;
	}
	/** Qué versión de un plugin da su enlace: como botzcore la leyó en la última hora o, con `now`, en este momento. */
	async versionOf(id: string, now: boolean): Promise<string | undefined> {
		const engine = this.engine;
		if (engine?.link !== 'open') throw new Error(words('away'));
		if (!engine.plugins) throw new Error('Tu botzcore no sabe buscar versiones desde aquí. Hazlo en sus Ajustes, en Plugins.');
		const got = await engine.plugins(now);
		if ('refused' in got) throw new Error(words(got.refused));
		return got.said.find((one) => one.id === id)?.version;
	}
	/** Si la máquina en que contesta sabe enseñar su pantalla. */
	watches = (bot: string): boolean => typeof (this.#seat(bot) ?? this.engine)?.watchDesktop === 'function';

	/** Si ese bot tiene dos sitios que ver: su navegador y su mini PC. */
	both = (bot: string): boolean => !!this.#seat(bot)?.both;

	// Lo que se habla con un bot en botzcore: su Home y sus demás conversaciones. No se copia nada: es la misma conversación, y lo que se
	// diga aquí o allí se ve en los dos sitios.

	/** Si la línea sabe darlas: las versiones de antes del 16 de diciembre de 2026 no las llevan. */
	get chats(): boolean {
		return this.engine?.link === 'open' && !!this.engine.recent && !!this.engine.say;
	}
	/** Si se puede hablar en su Home desde aquí. Con la línea caída se sigue viendo lo que se tenía. */
	get speaksHome(): boolean {
		return !!this.engine?.recent && !!this.engine.say;
	}
	/** Una conversación, si ya se trajo. Sin decir cuál, su Home. */
	chat = (bot: string, session = bot): Chat | undefined => this.engine?.talks?.[session];
	/** Las que tiene, sin su Home. */
	placesOf = (bot: string): Place[] => (this.engine?.sessions?.[bot] ?? []).filter(({ id }) => id !== bot);
	/** Trae lo último, y desde ahí se mantiene al día sola. */
	async visit(bot: string, session = bot): Promise<void> {
		const refused = await this.engine?.recent?.(bot, session === bot ? undefined : session);
		if (refused) throw new Error(words(refused));
	}
	async before(bot: string, session = bot): Promise<void> {
		await this.engine?.earlier?.(bot, session === bot ? undefined : session);
	}
	/**
	 * Un intento de decirle algo; lo repite, si hace falta, y lo enseña la bandeja de salida (outbox.svelte.ts). Si está contestando, entra en lo
	 * que está haciendo; si no se puede, o con archivos, espera en la cola de botzcore. Con `after`, solo vale si eso sigue siendo lo último que
	 * se dijo. Dice por qué no se hizo, si no: `closed`, si no llegó a salir de aquí.
	 */
	async hand(bot: string, session: string, text: string, files: Attached[], { after, guide, spare, line, leaves }: { after?: string; /** Lo que preguntó a mitad de lo que hace, que está esperando. */ guide?: { turn: string; question: string }; /** Si no sale del campo de su chat. */ spare?: boolean; /** Directo a la cola. */ line?: boolean; /** Justo antes de que salga. */ leaves?: () => void } = {}): Promise<{ why?: string; queued?: boolean }> {
		const engine = this.engine;
		if (!engine?.say || engine.link !== 'open') return { why: 'closed' };
		if (guide) {
			leaves?.();
			return { why: await engine.ask({ ask: 'chat.guide', bot, session, ...guide, text }) };
		}
		const talk = this.chat(bot, session);
		const its = session === bot ? undefined : session;
		if (after === undefined && !line && talk?.replying !== undefined) {
			if (!files.length && text.length <= 4000 && talk.during && talk.during.question === talk.spoken.at(-1)?.id) {
				leaves?.();
				const why = await engine.ask({ ask: 'chat.follow', bot, session, turn: talk.during.turn, text });
				// Lo que no se sabe si entró no se repite por otro camino.
				if (!why || !['stale', 'busy', 'unsaid', 'denied'].includes(why)) return { why };
			}
			line = this.chat(bot, session)?.replying !== undefined;
		}
		// Decírselo borra lo que haya a medias en su campo, aquí y en los demás equipos; por la cola se respeta.
		if (spare && !line) {
			const draft = await engine.drafted?.(bot, its).catch(() => undefined);
			line = !!draft && (!!draft.text.trim() || !!draft.files.length);
		}
		leaves?.();
		if (line) return { why: await this.queue(bot, session, { text, ...(files.length && { files }) }, after), queued: true };
		return { why: await engine.say(bot, text, files, its, after) };
	}
	/** Lo que se hace con la cola de una conversación: añadir algo, quitarlo, o pararla y ponerla en marcha. */
	async queue(bot: string, session: string, change: { text: string; files?: Attached[] } | { message: string } | { paused: boolean }, after = this.chat(bot, session)?.spoken.at(-1)?.id ?? ''): Promise<string | undefined> {
		const engine = this.engine;
		if (engine?.link !== 'open') return 'closed';
		if ('message' in change) return engine.ask({ ask: 'chat.unqueue', bot, session, ...change });
		return engine.ask({ ask: 'paused' in change ? 'chat.pause' : 'chat.queue', bot, session, after, ...change });
	}
	/** Le vuelve a pedir que conteste a algo que se quedó sin respuesta, sin decírselo otra vez. */
	async retry(bot: string, session: string, question: string): Promise<void> {
		const refused = await this.engine?.ask({ ask: 'chat.retry', bot, session, question });
		if (refused) throw new Error(refused === 'stale' ? 'Ya se dijo algo después.' : words(refused));
	}
	/** Lo que la persona diría ahora, según botzcore. Nada, si no se sabe o se quitó en sus Ajustes. */
	async foresee(bot: string, session = bot): Promise<string[]> {
		const got = await this.engine?.foresee?.(bot, session === bot ? undefined : session).catch(() => undefined);
		return got && 'said' in got ? got.said : [];
	}
	async begin(bot: string): Promise<string> {
		this.#begun = undefined;
		await this.#do({ ask: 'session.begin', bot });
		return this.#begun!.id;
	}
	/** Dónde se guarda lo que se escribe en una conversación, con sus archivos: en botzcore, así que sigue ahí al volver, también allí. */
	writing(bot: string, session: string, typing: () => boolean = () => false): DraftPlace | undefined {
		const at = this.engine;
		if (at?.link !== 'open' || !at.drafted || !at.draft) return;
		const engine = () => this.engine ?? at;
		const its = session === bot ? undefined : session;
		return {
			key: session,
			carrier: {
				put: (file, held) => engine().put(bot, file, held).catch(() => Promise.reject(new Error('No se pudo adjuntar'))),
				drop: async (id) => engine().drop?.(bot, id),
				bring: async (file) => engine().bring?.(bot, file, true),
				whole: (id) => engine().wholes?.[id],
				drafted: () => engine().drafted!(bot, its),
				draft: (text, files) => engine().draft!(bot, text, files, its),
				// Lo que se envíe desde otro sitio vacía el campo en todos: a quien está escribiendo no se le quita de las manos.
				written: (heard) => at.written?.(bot, (now) => (now.text || now.files.length || !typing()) && heard(now), its) ?? (() => undefined)
			}
		};
	}
	/** De dónde se ve entero un archivo de lo dicho, si ya está aquí; y traerlo. */
	whole = (id: string): string | undefined => this.engine?.wholes?.[id];
	fetch = async (bot: string, file: Attached): Promise<void> => void (await this.engine?.bring?.(bot, file, true).catch(() => undefined));
	quiet = async (bot: string, session: string): Promise<void> => void (await this.engine?.ask({ ask: 'chat.stop', bot, session }));
	/** Lo que propone recordar. */
	async notes(bot: string): Promise<Note[]> {
		const got = await this.engine?.mind?.(bot, { kind: 'list' }).catch(() => undefined);
		return got && 'said' in got ? ((got.said as { notes?: Note[] }).notes ?? []) : [];
	}
	/** Se la aprueba, tal como la propuso, o la descarta. */
	async judge(bot: string, note: Note, good: boolean): Promise<void> {
		const { key, revision, text, details, replacement } = note;
		const change: { kind: string; [more: string]: unknown } = !good ? { kind: 'remove', key, revision } : replacement ? { kind: 'apply', key, revision, base: replacement.revision, text } : { kind: 'save', key, revision, mode: 'core', text, ...(details && { details }) };
		let got = await this.engine?.mind?.(bot, change);
		// Sin sitio entre lo que siempre tiene presente, queda entre lo que consulta cuando le hace falta.
		if (got && 'refused' in got && got.refused === 'unfit' && change.kind === 'save') {
			const aside: typeof change = { ...change, mode: 'reference' };
			got = await this.engine?.mind?.(bot, aside);
		}
		if (!got) throw new Error(words('away'));
		if ('refused' in got) throw got.refused === 'stale' ? new Error('Esa propuesta cambió. Mírala otra vez.') : new Error(got.refused === 'unfit' ? 'La memoria de ese bot está llena: quítale algo en botzcore.' : words(got.refused));
	}

	// Los negocios: cada uno es un entorno de botzcore. Pasar a otro cambia de bots, de datos y de permisos, así que la página
	// se hace de nuevo, aquí y en las demás pestañas de Vendebot.

	/** Lleva el navegador a otro negocio. */
	async go(environment: string): Promise<void> {
		try {
			await door('/door/in', 'POST', { environment }, 'No se pudo cambiar de negocio. Inténtalo otra vez.');
		} catch (wrong) {
			// Se pudo hacer y perderse la respuesta: vale lo que botzcore diga ahora.
			if ((await this.#in()) !== environment) throw wrong;
		}
	}
	/** En qué negocio está ahora el navegador, si botzcore lo dice. */
	#in = async (): Promise<string | undefined> =>
		((await fetch('/door/environments', { cache: 'no-store', signal: AbortSignal.timeout(5000) }).then((got) => (got.ok ? got.json() : undefined)).catch(() => undefined)) as Environments | undefined)?.in;
	/** Si el navegador sigue en el negocio de esta página, hasta donde se sabe. */
	async still(): Promise<boolean> {
		const now = this.places?.in && (await this.#in());
		return !now || now === this.places!.in;
	}
	/** Les dice a las demás pestañas que se pasó a otro, y olvida con qué se entraba al motor de este equipo, que era del de antes. */
	tell(): void {
		try {
			localStorage.removeItem('botzcore:near');
		} catch {
			// Un navegador que no guarda nada: no hay nada que olvidar.
		}
		if (typeof BroadcastChannel !== 'function') return;
		for (const name of channels) {
			const line = new BroadcastChannel(name);
			line.postMessage('entered');
			line.close();
		}
	}
	/** Avisa si el navegador pasa a otro negocio desde otra pestaña. Devuelve cómo dejar de mirar. */
	watch(moved: () => void): () => void {
		const heard = async () => void ((await this.still()) || moved());
		const seen = () => document.visibilityState === 'visible' && void heard();
		document.addEventListener('visibilitychange', seen);
		const lines = typeof BroadcastChannel === 'function' ? channels.map((name) => Object.assign(new BroadcastChannel(name), { onmessage: heard })) : [];
		return () => (document.removeEventListener('visibilitychange', seen), lines.forEach((one) => one.close()));
	}
	/** De qué enlace viene un plugin puesto aquí. */
	async linkOf(plugin: string): Promise<string | undefined> {
		const got = await this.engine?.plugins?.().catch(() => undefined);
		return got && 'said' in got ? got.said.find(({ id }) => id === plugin)?.at : undefined;
	}
	/**
	 * Mira si un plugin está puesto en el negocio en que está ahora el navegador, que aún no es el de esta página: cada uno tiene los suyos.
	 * Con `link`, lo pone. Falla, dicho para la persona, si su máquina no contesta o no la deja.
	 */
	async placed(plugin: string, business: string, link?: string): Promise<boolean> {
		const client = this.client;
		if (!client) return true;
		const engines = this.#gather(client);
		const shut = engines.open();
		const unwatch = $effect.root(() => {
			$effect(() => void engines.watch());
		});
		const why = (refused: string) => new Error(refused === 'denied' ? `Para abrir «${business}» necesitas acceso completo. Pídeselo a quien lo creó.` : `El equipo que guarda «${business}» no contesta ahora. Enciéndelo y vuelve a intentarlo.`);
		try {
			for (let tries = 0; engines.data?.link !== 'open'; tries++) {
				if (tries > 120) throw why('away');
				await pause(100);
			}
			const engine = engines.data;
			// Un botzcore de antes no sabe decirlo desde aquí: se entra, como siempre.
			if (!engine.plugins || !engine.addPlugin || !engine.turnPlugin) return true;
			const got = await engine.plugins();
			if ('refused' in got) throw why(got.refused);
			const one = got.said.find(({ id }) => id === plugin);
			if (one?.on || !link) return !!one?.on;
			if (!one || one.added === false) {
				const added = await engine.addPlugin(one?.at ?? link);
				if ('refused' in added && added.refused !== 'taken') throw why(added.refused);
			}
			const turned = await engine.turnPlugin(plugin, true);
			if ('refused' in turned) throw why(turned.refused);
			return true;
		} finally {
			unwatch();
			shut();
		}
	}
	/** Crea un negocio en un motor de la persona. Su id. */
	async found(name: string): Promise<string> {
		const installed = (await fetch('/door/engines', { cache: 'no-store' }).then((got) => got.json()).catch(() => undefined)) as Installed[] | undefined;
		const keeper = this.#engines?.keeper?.id;
		const mine = installed?.filter((one) => one.own);
		const engine = mine?.find((one) => one.id === keeper) ?? mine?.find((one) => one.line) ?? mine?.[0];
		if (!engine) throw new Error('Para crear un negocio hace falta el motor de botzcore instalado en un equipo tuyo: instálalo en botzcore, Ajustes → «Máquinas».');
		const before = new Set(this.places?.own.map(({ id }) => id));
		const now = await door<Environments>('/door/environments', 'POST', { name, engine: engine.id }, 'No se pudo crear el negocio.');
		this.places = now;
		const made = now.own.find(({ id }) => !before.has(id));
		if (!made) throw new Error('No se pudo crear el negocio.');
		return made.id;
	}
}

export const heart = new Heart();

/** Donde está botzcore, como lo dice Vendebot en su página: ahí se llevan los equipos, los proveedores y los plugins. */
export const botzcore = (): string | undefined => document.querySelector<HTMLMetaElement>('meta[name="botzcore"]')?.content;
