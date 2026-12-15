import { looksOwed } from '@botzcore/ui';
import { SvelteMap } from 'svelte/reactivity';
import type { Engine as ClientEngine, Offered } from './botzcore.d.ts';
import type { BotzcoreKit, PluginParts } from './plugin.ts';
import { route } from './route.svelte.ts';

// Brought whole into Vendebot Plus from vendebot itself, where it was written (its repository, src/botzcore): Plus is a
// plugin of botzcore's like any other, and brings all of this with it.
//
// botzcore, vendebot's heart: the bots vendebot shows are its person's bots in botzcore, in whichever of their engines
// keeps their data, and a bot made here is made there. vendebot talks to those engines as botzcore does, with what
// botzcore hands its apps for it (`/client.js`, which the worker fetches from botzcore): this only gives it somewhere
// Svelte hears every change of, as botzcore's own app does (engine/engine.svelte.ts there).
//
// An engine tells an app of that app's bots alone, and botzcore of every bot: so what is made here is seen at botzcore,
// and what is made at botzcore is not seen here.
//
// So with what is said with them: each conversation of vendebot is a session of one of its bots, which is vendebot's
// alone (botzcore has its own with that bot, and does not see these). What is said in each is kept here by session,
// for client.js keeps it by bot alone (`heard`).

/** A bot, as much of it as vendebot reads (botzcore: engine/protocol/Bot.ts). */
export type Bot = { id: string; name: string; created: number; app: string; rules: string; model: string; effort: string; look: string | null; body: string | null };

/** A body on the machine that keeps their data: a program that answers (Claude Code, Codex, Copilot) with an account, which a bot answers as (botzcore: engine/protocol/Body.ts). */
export type Body = { id: string; name: string; harness: 'claude' | 'codex' | 'copilot'; created: number; version: string | null; signed: 'out' | 'subscription' | 'api' | 'other' | 'unknown'; plan: string | null };

/**
 * A login of a body under way on that machine, which its engine runs: the page to sign in on, the code to type there
 * where there is one, and whether what that page gives is pasted back (botzcore: engine/protocol/Login.ts).
 */
export type Login = { body: string; turn: number; page: string; code: string | null; pastes: boolean };

/** How the last login of a body to end did, as its engine told: which of its logins (`turn`), and whether it is in. */
export type Logged = { body: string; turn: number; well: boolean; at: number };

/** How the engine that keeps their data stands (botzcore: engine/protocol/Standing.ts and Permit.ts), as much of it as vendebot shows. */
export type Machine = {
	version: string | null;
	host: string | null;
	os: string;
	since: number;
	folder: string;
	/** Whether it works, which is whether botzcore gives it a pass, and how: `free`, for one run from its code. */
	pass: 'free' | 'held' | 'lapsed' | 'refused' | 'unenrolled' | 'moved' | null;
	account: string | null;
};
type Given<T> = { given: T } | { refused: string };

/** A conversation in the bin: whole, until it is put back or its thirty days are over (botzcore: engine/protocol/Binned.ts). */
export type Binned = { id: string; bot: string; name: string | null; created: number; trashed: number; said: number; began: string | null };

/** Something said in a conversation, by its person or by the bot (botzcore: engine/protocol/Spoken.ts). */
export type Said = { id: string; by: 'person' | 'bot'; text: string; at: number };

/** A conversation with a bot: one session of it in vendebot, and what was said in it. */
export type Talk = {
	bot: string;
	session: string;
	name: string | null;
	created: number;
	spoken: Said[];
	/** Whether what was said in it has been told here since the line opened. */
	read: boolean;
	/** What the bot has answered so far, while it answers. */
	replying?: string;
	/** Why it gave no answer the last time, in the person's words. */
	why?: string;
};

/** Where an engine is reached for, as client.js has it: vendebot only hands it back. */
type Where = object;
type Link = 'reaching' | 'open' | 'away';
type Session = { id: string; bot: string; name: string | null; created: number };
/** What an engine tells, of what vendebot reads (botzcore: engine/protocol/Told.ts). */
type Told =
	| { tell: 'sessions'; bot: string; sessions: Session[] }
	| { tell: 'begun'; session: Session }
	| { tell: 'chat'; bot: string; session: string; spoken: Said[]; replying: string | null }
	| { tell: 'said'; bot: string; session: string; spoken: Said }
	| { tell: 'replying'; bot: string; session: string; text: string }
	| { tell: 'replied'; bot: string; session: string; why: string | null }
	| { tell: string };
type Known = { where: Where; link: Link; bots: Bot[]; listed: boolean; [more: string]: unknown };

/** What vendebot uses of client.js (botzcore: app/src/client, and its types in /client.d.ts). */
/** How much of something a machine has, and how much of it is taken, in bytes. */
type Room = { used: number; all: number };

type Readings = Pick<ClientEngine, 'models' | 'allowance' | 'usage' | 'cost' | 'context'>;

interface Engine extends Partial<Readings> {
	readonly link: Link;
	/** Why the line is not open, as far as is known. */
	readonly why?: string;
	/** Reaches for it because the person said to: the browser asks them then whether this site may. */
	connect(): Promise<string | undefined>;
	readonly bots: Bot[];
	readonly listed: boolean;
	readonly version?: string;
	readonly pass?: { state: Machine['pass']; account: string | null; engine?: string | null };
	readonly standing?: { host: string | null; os: string; since: number; folder: string };
	/** How the machine it runs on was when it was last watched (`watch`). */
	readonly machine?: { host: string | null; os: string; system: string | null; cores: number; busy: number; memory: Room | null; disk: Room | null };
	/** Asks it how its machine is, which it is then known by (`machine`). */
	watch(): Promise<unknown>;
	/** Asks it how it stands, which it is then known by (`standing`). */
	look(): Promise<string | undefined>;
	bodies(): Promise<Given<Body[]>>;
	embodied(ask: { ask: 'body.make'; name: string; harness: Body['harness'] } | { ask: 'body.remove'; body: string }): Promise<Given<Body[]>>;
	/** Starts the login of a body there: where to sign in. How it ends is told to every app (`logged`). */
	login(body: string, keyed: boolean): Promise<Given<Login>>;
	paste(body: string, code: string): Promise<string | undefined>;
	unlogin(body: string): Promise<string | undefined>;
	/** Logs a body in with a key of its program's API, which that program keeps. The bodies there are after. */
	key(body: string, key: string): Promise<Given<Body[]>>;
	logout(body: string): Promise<Given<Body[]>>;
	/** The last login of a body there to end. */
	readonly logged?: Logged;
	chosen(): Promise<Given<{ hidden: string[] }>>;
	/** What each bot has in the bin, by its id, as last told: those asked after here (`bin.look`). */
	readonly bins: Record<string, Binned[]>;
	/** Asks the engine something: nothing, where it was done, or why not. */
	ask(ask: { ask: string; [more: string]: unknown }): Promise<string | undefined>;
}
/** An engine the cloud has put down, as it lists them (botzcore: cloud/protocol.ts, `Installed`): whose, on which machine, whether it is on their line and whether it keeps their data. */
type Installed = { id: string; own: boolean; line?: boolean; data?: boolean; host?: string; os?: string; version?: string };
/** What the cloud last said of the engines there are: kept where Svelte hears it change, as each line's `Known` is. */
type CloudSaid = { installed?: Installed[]; placing?: unknown; listed: number };

interface Engines {
	readonly own: Engine;
	/** Those on other machines that are on the line, by what the cloud knows each by. */
	readonly far: Map<string, Engine>;
	/** All the cloud has put down, as it last said: nothing until it has. */
	readonly installed: Installed[] | undefined;
	/** The machine their data are kept on, as the cloud last said. */
	readonly keeper: Installed | undefined;
	/** Which one the cloud knows the engine of this machine by, once it said. */
	readonly ownId: string | undefined;
	/** The one that keeps their data: where their bots are asked for. */
	readonly data: Engine | undefined;
	open(): () => void;
	watch(): unknown;
}
/** Their environments, as botzcore's door says them (botzcore: cloud/protocol.ts): which the browser is in (`in`; none, their own), those they made and those of others they are in. */
export type Environments = { account: string; in?: string; own: { id: string; name: string }[]; joined: { id: string; name: string; owner: string; ownerName: string }[] };

/** A plugin, as botzcore lists it for vendebot (botzcore: cloud/protocol.ts, `Plugged`). */
export type Listed = { id: string; name: string; description: string; version: string; ui?: string; at: string; official: boolean; on: boolean; suggested?: boolean; added?: boolean };

/** What only the app can do for a plugin's part (botzcore: app/src/client/plugins.ts, `Placing`). */
export type Placing = Pick<BotzcoreKit, 'open' | 'close' | 'go' | 'changed'>;

type Client = {
	/** The plugins there are for this app, and which of them its person has on: nothing, where nobody is in. */
	plugins(): Promise<Listed[] | undefined>;
	turnPlugin(id: string, on: boolean): Promise<void>;
	addPlugin(link: string): Promise<Listed>;
	removePlugin(id: string): Promise<void>;
	/** A plugin's part for the page, fetched from botzcore, which checks it is the one its link says. */
	partsOf(plugin: Pick<Listed, 'id' | 'ui'>): Promise<PluginParts | undefined>;
	/** What botzcore gives a plugin's part, the same in each of its apps. */
	kitOf(engines: Engines, plugin: Pick<Listed, 'id' | 'name' | 'version'>, placing: Placing): BotzcoreKit;
	Engine: new (where: Where, means?: { known?: Known; heard?: (told: Told) => void; owed?: typeof looksOwed }) => Engine;
	Engines: new (own: Engine, tending?: { listed?: CloudSaid; far?: Map<string, Engine>; line?: (where: Where) => Engine }) => Engines;
	here(at?: string): Where;
	unknown(where: Where): Known;
};

/** A value Svelte hears every change of, deep: what a line knows is written into it piece by piece. */
function watched<T extends object>(value: T): T {
	const kept = $state(value);
	return kept;
}

/** Why something was not done, or a bot gave no answer, in the person's words (as botzcore says it: ui/chat). */
function words(why: string): string {
	switch (why) {
		case 'bodiless':
			return 'No hay ningún cuerpo en la máquina donde responde este bot: créalo en botzcore, Ajustes → «Proveedores», e inicia sesión en él.';
		case 'brainless':
			return 'En esa máquina no está instalado el programa con el que responde este bot (Claude Code o Codex).';
		case 'unlogged':
			return 'El cuerpo con el que responde este bot no tiene la sesión iniciada: iníciala en botzcore, Ajustes → «Proveedores».';
		case 'mute':
			return 'El programa que responde no dio respuesta. Inténtalo de nuevo.';
		case 'offline':
			return 'La máquina donde responde este bot no está conectada, o no contestó.';
		case 'busy':
			return 'El bot está respondiendo: espera a que termine, o páralo.';
		case 'unsaid':
			return 'Eso es demasiado largo para decirlo de una vez.';
		case 'unnamed':
			return 'Dale al bot un nombre, no muy largo.';
		case 'missing':
			return 'Eso ya no está en botzcore.';
		case 'passless':
			return 'El motor de botzcore no tiene pase ahora.';
		case 'denied':
			return 'No tienes permiso para hacer eso aquí.';
		case 'away':
			return 'El motor de botzcore no contesta ahora.';
		default:
			return `botzcore no lo hizo (${why}).`;
	}
}

/** How it stands: whoever came in is not known yet, or nobody is in, or their engines are being reached for, or are. */
export type Standing = 'starting' | 'out' | 'unasked' | 'reaching' | 'open' | 'away';

const key = (bot: string, session: string) => `${bot}/${session}`;

class Heart {
	#engines = $state.raw<Engines>();
	readonly #reading = new WeakMap<Engine, Map<keyof Readings, Promise<unknown>>>();
	#out = $state(false);
	#started?: Promise<void>;
	/** The conversations of their bots in vendebot, by bot and session, as the engine that keeps their data told. */
	readonly #talks = new SvelteMap<string, Talk>();
	/** Which engine they were told by: another, and they are asked for again there. */
	#of?: Engine;
	/** What was asked for on the line as it is now: once it falls, whatever was said meanwhile is asked for again. */
	readonly #asked = new Set<string>();
	/** The session the last `session.begin` began. */
	#begun?: Session;
	#client?: Client;
	/** Their plugins for vendebot, as botzcore last listed them; and the parts of those that are on, by id, once fetched. */
	#plugins = $state.raw<Listed[]>([]);
	readonly #parts = new SvelteMap<string, { ui?: string; parts: PluginParts }>();
	/** What botzcore knows this very plugin by, which is listed among theirs: never shown, nor placed, within itself. */
	self?: string;

	/** Has the line to their engines opened, once: whoever comes in at vendebot talks to them for as long as the page is open. */
	start(): Promise<void> {
		this.#started ??= this.#begin();
		return this.#started;
	}

	async #begin(): Promise<void> {
		const account = await fetch('/door/account', { cache: 'no-store' }).catch(() => undefined);
		if (!account?.ok) {
			this.#out = true;
			return;
		}
		// What talks to an engine is botzcore's: an app of its hands it out at its door (`/door/client.js`, as vendebot's
		// worker does), and botzcore itself at its own address (`/client.js`), where a plugin has a page too.
		const from = (path: string) => import(/* @vite-ignore */ new URL(path, location.origin).href) as Promise<Client>;
		const client = await from('/door/client.js').catch(() => from('/client.js'));
		// What each line knows, kept where Svelte hears it change; and what it tells, heard here for what is said by session.
		const line = (where: Where) => {
			// A bot made here with no look is given its own, kept with it, as botzcore does: the same face wherever it is drawn.
			const engine: Engine = new client.Engine(where, { known: watched(client.unknown(where)), heard: (told) => this.#hear(engine, told), owed: looksOwed });
			return engine;
		};
		const engines = new client.Engines(line(client.here()), { listed: watched<CloudSaid>({ listed: Date.now() }), far: new SvelteMap(), line });
		engines.open();
		$effect.root(() => {
			$effect(() => void engines.watch());
			// A page under `.localhost` is of this machine as much as one at `localhost`, and the browser lets it reach the
			// engine here without asking the person: so it never comes to say it does, and client.js, which takes a page
			// under `.localhost` for one of elsewhere, would wait on them each time. Reached for at once.
			$effect(() => {
				if (location.hostname.endsWith('.localhost') && engines.own.why === 'unasked' && engines.own.link === 'away') void engines.own.connect();
			});
			// The conversations of each bot, asked for once the line is open and again each time it opens.
			$effect(() => {
				const engine = this.engine;
				if (engine !== this.#of) {
					this.#of = engine;
					this.#talks.clear();
				}
				if (engine?.link !== 'open' || !engine.listed) {
					this.#asked.clear();
					return;
				}
				for (const { id } of engine.bots) {
					if (this.#asked.has(id)) continue;
					this.#asked.add(id);
					void engine.ask({ ask: 'session.list', bot: id });
				}
			});
		});
		this.#client = client;
		this.#engines = engines;
		void this.list();
	}

	/** What an engine told, for the conversations: only that of the engine that keeps their data. */
	#hear(engine: Engine, told: Told): void {
		if (engine !== this.#engines?.data) return;
		switch (told.tell) {
			case 'sessions': {
				const { bot, sessions } = told as Extract<Told, { tell: 'sessions' }>;
				const there = new Set(sessions.map(({ id }) => key(bot, id)));
				for (const [at, talk] of this.#talks) if (talk.bot === bot && !there.has(at)) this.#talks.delete(at);
				for (const session of sessions) {
					this.#keep(session);
					// What was said in each, asked for once on this line: from then on the engine tells of it as it is said.
					const at = key(bot, session.id);
					if (this.#asked.has(at)) continue;
					this.#asked.add(at);
					void engine.ask({ ask: 'chat.look', bot, session: session.id });
				}
				break;
			}
			case 'begun': {
				const { session } = told as Extract<Told, { tell: 'begun' }>;
				this.#begun = session;
				this.#keep(session);
				this.#asked.add(key(session.bot, session.id));
				const talk = this.#talks.get(key(session.bot, session.id));
				if (talk) talk.read = true;
				break;
			}
			case 'chat': {
				const { bot, session, spoken, replying } = told as Extract<Told, { tell: 'chat' }>;
				const talk = this.#talks.get(key(bot, session));
				if (talk) Object.assign(talk, { spoken: spoken.map(said), read: true, replying: replying ?? undefined });
				break;
			}
			case 'said': {
				const { bot, session, spoken } = told as Extract<Told, { tell: 'said' }>;
				const talk = this.#talks.get(key(bot, session));
				if (!talk) break;
				if (!talk.spoken.some(({ id }) => id === spoken.id)) talk.spoken.push(said(spoken));
				talk.why = undefined;
				break;
			}
			case 'replying': {
				const { bot, session, text } = told as Extract<Told, { tell: 'replying' }>;
				const talk = this.#talks.get(key(bot, session));
				if (talk) talk.replying = text;
				break;
			}
			case 'replied': {
				const { bot, session, why } = told as Extract<Told, { tell: 'replied' }>;
				const talk = this.#talks.get(key(bot, session));
				if (talk) Object.assign(talk, { replying: undefined, why: why ? words(why) : undefined });
				break;
			}
		}
	}

	/** Keeps a session as a conversation, or what changed of it where it was kept. */
	#keep({ id, bot, name, created }: Session): void {
		const there = this.#talks.get(key(bot, id));
		if (there) there.name = name;
		else this.#talks.set(key(bot, id), watched<Talk>({ bot, session: id, name, created, spoken: [], read: false }));
	}

	/** The engines themselves, as botzcore's client has them: for what tells where their data are (data.svelte.ts). None until reached for. */
	get lines(): unknown {
		return this.#engines;
	}

	/** The engine their bots are asked of. */
	get engine(): Engine | undefined {
		return this.#engines?.data;
	}

	get standing(): Standing {
		if (this.#out) return 'out';
		if (!this.#engines) return 'starting';
		const engine = this.engine;
		if (engine?.link === 'open') return engine.listed ? 'open' : 'reaching';
		const own = this.#engines.own;
		if (own.link === 'reaching') return 'reaching';
		// Until the cloud has said which engines there are, the one that keeps their data may be one of another machine,
		// reached for over their line: it is not theirs to let anything yet.
		if (this.#engines.installed === undefined) return 'reaching';
		// The cloud names the one that keeps them: reached for over the line while it is on it, and away where it is not.
		const keeper = this.#engines.keeper;
		if (keeper && keeper.id !== this.#engines.ownId) return engine?.link === 'reaching' || (keeper.line && !engine) ? 'reaching' : 'away';
		// The browser keeps a page from reaching this machine until the person lets it (`allow`).
		return own.why === 'unasked' ? 'unasked' : 'away';
	}

	/** Reaches for the engine of this machine because the person said to: the browser asks them whether this site may. */
	async allow(): Promise<void> {
		await this.#engines?.own.connect();
	}

	/** Their bots in vendebot, as the engine last said. */
	get bots(): Bot[] {
		return this.engine?.bots ?? [];
	}

	/** Their conversations in vendebot, of the bots there are: the one last spoken in first. */
	get talks(): Talk[] {
		const bots = new Set(this.bots.map(({ id }) => id));
		const last = (talk: Talk) => talk.spoken.at(-1)?.at ?? talk.created;
		return [...this.#talks.values()].filter(({ bot }) => bots.has(bot)).sort((a, b) => last(b) - last(a));
	}

	/** The engine their bots are asked of, open: or why it cannot be asked now. */
	#open(): Engine {
		const engine = this.engine;
		if (!engine || engine.link !== 'open') throw new Error(words('away'));
		return engine;
	}

	/** Makes a bot of vendebot in their engine. Rejects, in words for the person, where it was not made. */
	async create(name: string): Promise<void> {
		const refused = await this.#open().ask({ ask: 'bot.create', name });
		if (refused) throw new Error(refused === 'denied' ? 'No tienes permiso para crear bots aquí.' : words(refused));
	}

	/** Begins a conversation with one of their bots: which, once begun. */
	async converse(bot: string, name?: string): Promise<string> {
		this.#begun = undefined;
		const refused = await this.#open().ask(name ? { ask: 'session.begin', bot, name } : { ask: 'session.begin', bot });
		// Told before the ask is done (`Told::Begun`).
		const begun = this.#begun as Session | undefined;
		if (refused || !begun) throw new Error(words(refused ?? 'missing'));
		return begun.id;
	}

	/** Says something to a bot in a conversation: its answer comes to that conversation as it is given. */
	/**
	 * Says something to a bot in one of its conversations and gives all it answers to it, once it is done. Rejects,
	 * in words for the person, where it gave no answer. One at a time in each conversation: a bot answers one thing
	 * said, and then the next.
	 */
	async asked(bot: string, session: string, text: string): Promise<string> {
		const talk = this.#talks.get(key(bot, session));
		if (!talk) throw new Error(words('missing'));
		const before = talk.spoken.length;
		await this.say(bot, session, text);
		// It says what it answers (`said`) and then that it is done (`replied`), with why where it gave none.
		for (let waited = 0; waited < 15 * 60_000; waited += 250) {
			await new Promise((wait) => setTimeout(wait, 250));
			const since = talk.spoken.slice(before);
			const answer = since.findLast((one) => one.by === 'bot');
			if (answer && talk.replying === undefined) return answer.text;
			if (!answer && talk.why && since.some((one) => one.by === 'person')) throw new Error(talk.why);
		}
		throw new Error('El bot tardó demasiado en contestar.');
	}

	async say(bot: string, session: string, text: string): Promise<void> {
		const refused = await this.#open().ask({ ask: 'chat.say', bot, session, text });
		if (refused) throw new Error(words(refused));
	}

	/** Stops the answer a bot is giving there: what it had said until then is kept as its answer. */
	async stop(bot: string, session: string): Promise<void> {
		const refused = await this.#open().ask({ ask: 'chat.stop', bot, session });
		if (refused && refused !== 'missing') throw new Error(words(refused));
	}

	/** Ends a conversation: botzcore keeps it in its bin thirty days. */
	async end(bot: string, session: string): Promise<void> {
		const refused = await this.#open().ask({ ask: 'session.remove', bot, session });
		if (refused) throw new Error(words(refused));
	}

	// A bot's settings, as botzcore has them: each told to every app once done (`Told::Bots`), so the bots show it.

	/** Asks something of the engine that keeps their data that only changes something. Rejects with why not, in words for the person. */
	async #do(ask: { ask: string; [more: string]: unknown }): Promise<void> {
		const refused = await this.#open().ask(ask);
		if (refused) throw new Error(words(refused));
	}

	rename = (bot: string, name: string) => this.#do({ ask: 'bot.rename', bot, name });
	/** What it looks like, as @botzcore/ui writes it down (a Look, in JSON); or none, and it looks as one given none. */
	look = (bot: string, look: string | null) => this.#do({ ask: 'bot.look', bot, look });
	/** Who it is and how it is to answer, in their words: all of it, in the place of what it had. */
	rule = (bot: string, rules: string) => this.#do({ ask: 'bot.rule', bot, rules });
	model = (bot: string, model: string) => this.#do({ ask: 'bot.model', bot, model });
	effort = (bot: string, effort: string) => this.#do({ ask: 'bot.effort', bot, effort });
	/** Has one answer as that body from now on: or as none of its choosing, which is the first there is where it answers. */
	body = (bot: string, body: string | null, was?: string, otherwise?: string) => this.#do({ ask: 'bot.body', bot, body, ...(was && { was }), ...(otherwise && { otherwise }) });
	/** Takes it away, with all that was said with it. */
	remove = (bot: string) => this.#do({ ask: 'bot.remove', bot });

	// The machine that keeps their data, and the bodies on it, which their bots answer as.

	/** Gives what was given, or rejects with why not. */
	static #given<T>(got: Given<T>): T {
		if ('refused' in got) throw new Error(words(got.refused));
		return got.given;
	}

	/** How the engine that keeps their data stands, asked of it now. */
	async machine(): Promise<Machine> {
		const engine = this.#open();
		const refused = await engine.look();
		if (refused || !engine.standing) throw new Error(words(refused ?? 'away'));
		const { host, os, since, folder } = engine.standing;
		return { version: engine.version ?? null, host, os, since, folder, pass: engine.pass?.state ?? null, account: engine.pass?.account ?? null };
	}

	/** Their machines with an engine, as the cloud lists them: which keeps their data, and which answer now. */
	machines(): { id: string; name: string; os: string; version: string | null; online: boolean; data: boolean; gauges?: { busy: number; cores: number; memory: Room | null; disk: Room | null } }[] {
		const engines = this.#engines;
		if (!engines) return [];
		const lineOf = (id: string) => (id === engines.ownId ? engines.own : engines.far.get(id));
		const gauged = (line?: Engine) => (line?.link === 'open' && line.machine ? { busy: line.machine.busy, cores: line.machine.cores, memory: line.machine.memory, disk: line.machine.disk } : undefined);
		const listed = (engines.installed ?? [])
			.filter((one) => one.own)
			.map(({ id, host, os, version, data }) => {
				const line = lineOf(id);
				return { id, name: host ?? line?.machine?.host ?? 'Equipo sin nombre', os: line?.machine?.system ?? os ?? '', version: line?.version ?? version ?? null, online: line?.link === 'open', data: !!data, gauges: gauged(line) };
			});
		// The engine of this machine that the cloud lists none of, as one run from its code: it is theirs all the same.
		const own = engines.own;
		if (own.link === 'open' && !listed.some((one) => one.id === engines.ownId)) {
			listed.unshift({ id: engines.ownId ?? 'own', name: own.machine?.host ?? own.standing?.host ?? 'Este equipo', os: own.machine?.system ?? own.standing?.os ?? '', version: own.version ?? null, online: true, data: engines.data === own, gauges: gauged(own) });
		}
		return listed;
	}

	/** Asks each engine that answers how its machine is: told in `machines` once it says. */
	gauge(): void {
		const engines = this.#engines;
		if (!engines) return;
		for (const line of [engines.own, ...engines.far.values()]) if (line.link === 'open') void line.watch().catch(() => {});
	}

	bodies = async () => Heart.#given(await this.#open().bodies());
	/** Makes a body there: logged in after, by their person (`login`). The bodies there are after. */
	embody = async (name: string, harness: Body['harness']) => Heart.#given(await this.#open().embodied({ ask: 'body.make', name, harness }));
	/** Takes a body off there, with its login. The bodies there are after. */
	disembody = async (body: string) => Heart.#given(await this.#open().embodied({ ask: 'body.remove', body }));
	/** What an engine would not do of a body's login, in words for the person: `otherwise`, where it only says it could not. */
	static #logging<T>(got: Given<T>, otherwise: string): T {
		if ('refused' in got) throw new Error(got.refused === 'broken' ? otherwise : got.refused === 'away' ? 'No se llega al motor de esa máquina.' : words(got.refused));
		return got.given;
	}
	/**
	 * Starts logging a body in there, which its engine runs: the page to sign in on, from wherever this page is, and
	 * the code to type there where there is one. How it ends is told in `logged`. Rejects, in words for the person.
	 */
	login = async (body: string, keyed: boolean): Promise<Login> => Heart.#logging(await this.#open().login(body, keyed), 'El programa no dio dónde iniciar sesión. Vuelve a intentarlo.');
	/** Gives the login of a body under way the code its page showed. */
	paste = async (body: string, code: string): Promise<void> => {
		const refused = await this.#open().paste(body, code);
		if (refused) throw new Error(refused === 'missing' ? 'Ese inicio de sesión ya terminó: empieza otro.' : refused === 'broken' ? 'No se pudo dar el código. Vuelve a intentarlo.' : words(refused));
	};
	/** Stops the login of a body under way: it ends not logged in. */
	unlogin = async (body: string): Promise<void> => void (await this.engine?.unlogin(body).catch(() => undefined));
	/** Logs a body in with a key of its program's API, kept by that program and never here. The bodies there are after. */
	key = async (body: string, key: string): Promise<Body[]> => Heart.#logging(await this.#open().key(body, key), 'El programa no aceptó eso. Revísalo y vuelve a intentarlo.');
	/** Logs a body out there. The bodies there are after. */
	logout = async (body: string): Promise<Body[]> => Heart.#logging(await this.#open().logout(body), 'El programa no pudo cerrar la sesión.');
	/** The last login of a body there to end, as its engine told every app: heard again as it changes. */
	get logged(): Logged | undefined {
		return this.engine?.logged;
	}
	// El cliente guarda una sola respuesta por tipo. Las consultas del mismo tipo se turnan para que una
	// cuenta o conversación no reciba los datos de otra si las dos se piden al mismo tiempo.
	async #read<T>(kind: keyof Readings, ask: (engine: Engine) => Promise<Given<T>> | undefined): Promise<T> {
		const engine = this.#open();
		let queued = this.#reading.get(engine);
		if (!queued) this.#reading.set(engine, (queued = new Map()));
		const pending = (queued.get(kind) ?? Promise.resolve()).catch(() => {}).then(async () => {
			if (engine !== this.#open()) throw new Error(words('away'));
			const got = ask(engine);
			if (!got) throw new Error('Este cliente de botzcore aún no ofrece estos datos.');
			const answer = await got;
			if (engine !== this.#open()) throw new Error(words('away'));
			if ('refused' in answer && answer.refused === 'broken') throw new Error('Este motor de botzcore no devolvió estos datos.');
			return Heart.#given(answer);
		});
		queued.set(kind, pending);
		try {
			return await pending;
		} finally {
			if (queued.get(kind) === pending) queued.delete(kind);
		}
	}

	models = (body: string): Promise<Offered[]> => this.#read('models', (engine) => engine.models?.(body));
	allowance = (body: string) => this.#read('allowance', (engine) => engine.allowance?.(body));
	usage = (today: number) => this.#read('usage', (engine) => engine.usage?.(today));
	cost = (bot: string, session: string) => this.#read('cost', (engine) => engine.cost?.(bot, session));
	context = (bot: string, session: string) => this.#read('context', (engine) => engine.context?.(bot, session));
	/** The models their person left out of where a bot's model is chosen, for all their bots, as botzcore keeps them. */
	hidden = async (): Promise<string[]> => Heart.#given(await this.#open().chosen()).hidden;
	/** Leaves those out from now on, and no others. */
	hide = (hidden: string[]) => this.#do({ ask: 'chosen.hide', hidden });

	// Their businesses: each an environment of botzcore's (botzcore: cloud/environments.ts), with bots of its own, what
	// was said with them, and whoever its owner let in. The one of their account, which is nobody else's, is their own.
	// Which one the browser is in is botzcore's to say, for itself and for each of its apps: so going to another loads
	// the page anew, this one and every other of this browser's.

	#places = $state.raw<Environments>();
	static #tabs = 'vendebot-business';

	/** Asks botzcore how they stand. Where it does not say, what was known stays. */
	async placed(): Promise<void> {
		const response = await fetch('/door/environments', { cache: 'no-store' }).catch(() => undefined);
		if (response?.ok) this.#places = (await response.json()) as Environments;
	}

	/** Asked once, and the other tabs of this browser followed to another business. */
	#placing?: Promise<void>;
	places(): Environments | undefined {
		this.#placing ??= (() => {
			if (typeof BroadcastChannel === 'function') new BroadcastChannel(Heart.#tabs).onmessage = () => location.assign(route.root);
			return this.placed();
		})();
		return this.#places;
	}

	/** Asks the door for a change to them: how they stand from then on. Rejects, in words for the person, where it would not. */
	static async #door(path: string, method: string, said: unknown, otherwise: string): Promise<Environments | undefined> {
		const response = await fetch(path, { method, headers: { 'content-type': 'application/json' }, body: JSON.stringify(said) }).catch(() => undefined);
		const answered = (await response?.json().catch(() => undefined)) as (Environments & { message?: string }) | undefined;
		if (!response?.ok) throw new Error(answered?.message ?? otherwise);
		return answered;
	}

	/** Goes to another business, or, with none, to their own: the page is loaded anew there, and every other tab of this browser's. */
	async enter(environment?: string): Promise<void> {
		await Heart.#door('/door/in', 'POST', environment ? { environment } : {}, 'No se pudo cambiar de negocio.');
		if (typeof BroadcastChannel === 'function') {
			const telling = new BroadcastChannel(Heart.#tabs);
			telling.postMessage('entered');
			telling.close();
		}
		location.assign(route.root);
	}

	/** Makes a business of that name, housed by an engine of theirs, and goes to it. */
	async found(name: string): Promise<void> {
		const installed = (await (await fetch('/door/engines', { cache: 'no-store' }).catch(() => undefined))?.json().catch(() => undefined)) as { id: string; own: boolean }[] | undefined;
		// The one their data are asked of, where it is one of theirs; else the first there is.
		const keeper = this.engine?.pass?.engine;
		const engine = installed?.find((one) => one.own && one.id === keeper) ?? installed?.find((one) => one.own);
		if (!engine) throw new Error('Para crear un negocio hace falta el motor de botzcore instalado en un equipo tuyo: instálalo en botzcore, Ajustes → «Máquinas».');
		const before = new Set(this.#places?.own.map(({ id }) => id));
		const now = await Heart.#door('/door/environments', 'POST', { name, engine: engine.id }, 'No se pudo crear el negocio.');
		if (now) this.#places = now;
		const made = now?.own.find(({ id }) => !before.has(id));
		if (made) await this.enter(made.id);
	}

	/** Calls a business they made something else. */
	async retitle(environment: string, name: string): Promise<void> {
		const now = await Heart.#door(`/door/environments/${encodeURIComponent(environment)}`, 'PATCH', { name }, 'No se pudo cambiar el nombre.');
		if (now) this.#places = now;
	}

	// Their plugins for vendebot: botzcore lists them, fetches each one's part for the page and keeps what it keeps.

	/** Asks botzcore which there are and which are on, and fetches the parts of those that are and were not had yet. */
	async list(): Promise<void> {
		const client = this.#client;
		if (!client) return;
		const listed = (await client.plugins()) ?? [];
		await Promise.all(
			listed.map(async (plugin) => {
				// Off, it is not fetched; a newer one is, by what tells it apart. Nor is this one, which is what asks.
				if (!plugin.on || plugin.id === this.self) return void this.#parts.delete(plugin.id);
				if (this.#parts.get(plugin.id)?.ui === plugin.ui) return;
				const parts = await client.partsOf(plugin);
				if (parts) this.#parts.set(plugin.id, { ui: plugin.ui, parts });
				else this.#parts.delete(plugin.id);
			})
		);
		for (const id of [...this.#parts.keys()]) if (!listed.some((one) => one.id === id)) this.#parts.delete(id);
		this.#plugins = listed;
	}

	/** Their plugins, each with where it has something to draw, once it is on and was fetched. */
	get plugins(): (Listed & { places: ('page' | 'bot')[] })[] {
		return this.#plugins
			.filter((plugin) => plugin.id !== this.self)
			.map((plugin) => {
				const parts = this.#parts.get(plugin.id)?.parts;
				return { ...plugin, places: (['page', 'bot'] as const).filter((place) => typeof parts?.[place] === 'function') };
			});
	}

	/** The parts of one that is on. */
	parts(id: string): PluginParts | undefined {
		return this.#parts.get(id)?.parts;
	}

	/** What botzcore gives a plugin's part, with what vendebot does for it (`placing`). */
	kit(id: string, placing: Placing): BotzcoreKit | undefined {
		const plugin = this.#plugins.find((one) => one.id === id);
		return plugin && this.#client && this.#engines ? this.#client.kitOf(this.#engines, plugin, placing) : undefined;
	}

	/** Each rejects, in words for the person, where botzcore would not. */
	turn = async (id: string, on: boolean) => {
		await this.#client?.turnPlugin(id, on);
		await this.list();
	};
	add = async (link: string) => {
		if (!this.#client) throw new Error(words('away'));
		await this.#client.addPlugin(link);
		await this.list();
	};
	unplug = async (id: string) => {
		await this.#client?.removePlugin(id);
		await this.list();
	};

	// What a plugin has a bot know: lines among its rules, each marked as that plugin's by its name, which the person
	// sees there. Theirs, and what other plugins had it know, are left as they are.

	static #mark = (plugin: string) => `[${plugin}] `;

	/** The lines a plugin has that bot know, as it last said. */
	taught(plugin: string, bot: string): string[] {
		const mark = Heart.#mark(plugin);
		const rules = this.bots.find((one) => one.id === bot)?.rules ?? '';
		return rules
			.split('\n')
			.filter((line) => line.startsWith(mark))
			.map((line) => line.slice(mark.length));
	}

	/** Has a bot know those lines, in the place of the ones that plugin had it know before. Rejects, in words for the person, where it was not done. */
	async teach(plugin: string, bot: string, lines: string[]): Promise<void> {
		const mark = Heart.#mark(plugin);
		const known = this.bots.find((one) => one.id === bot);
		if (!known) throw new Error(words('missing'));
		const others = known.rules.split('\n').filter((line) => !line.startsWith(mark));
		while (others.length && !others.at(-1)?.trim()) others.pop();
		// Each on a line of its own: what would break one is taken out of it.
		const theirs = lines.map((line) => line.replace(/\s+/g, ' ').trim()).filter(Boolean);
		const rules = [...others, ...theirs.map((line) => mark + line)].join('\n');
		if (rules === known.rules) return;
		if (rules.length > 20_000) throw new Error('No cabe: todo lo que sabe un bot, con sus reglas, tiene 20.000 letras como mucho.');
		await this.rule(bot, rules);
	}

	// The bin of a bot in vendebot: its conversations that were ended, each kept thirty days.

	/** What a bot has in the bin, asked now: the last put there first. */
	binned = async (bot: string): Promise<Binned[]> => {
		await this.#do({ ask: 'bin.look', bot });
		return this.engine?.bins?.[bot]?.map((one) => ({ ...one })) ?? [];
	};
	/** Puts one back: in vendebot, as one more conversation of its bot. */
	restore = (bot: string, session: string) => this.#do({ ask: 'bin.restore', bot, session });
	/** Has one gone for good, before its days there are over. */
	purge = (bot: string, session: string) => this.#do({ ask: 'bin.purge', bot, session });
}

/** What was said, as much of it as vendebot reads. */
const said = ({ id, by, text, at }: Said): Said => ({ id, by, text, at });

/** The one there is, for the whole page. */
export const heart = new Heart();
