import type { VaultAccess } from './lib/vault.ts';
import type { PendingRules } from './lib/pending.ts';

// What the pieces of Vendebot Plus use of vendebot: its person's bots and what is said with them, their machines, their
// businesses, their plugins, where the page is. It was the contract between vendebot and the plugin that drew it, when
// vendebot gave all of this; now Plus is a plugin of botzcore's like any other and makes it itself (src/shell,
// go.svelte.ts), of what botzcore gives every plugin. Kept in one piece so that every part of Plus asks for the same.

/** As it was when it was a contract: kept for what reads it. */
export const speaks = 1;

export type Theme = 'light' | 'dark';

/** What the app gives a plugin's part. Each that returns a promise rejects, in words for the person, where it was not done. */
export type Kit = {
	speaks: number;
	plugin: { id: string; name: string; version: string };
	/** The address of somewhere in vendebot (`/<path>`), for a link to it. */
	href(path?: string): string;
	/** Goes there, without the page being loaded again. */
	open(path?: string): void;
	/** Tells where the page is (`path`, as for `href`) each time that changes, without the part being drawn again. What it gives back stops it. */
	where(heard: (path: string) => void): () => void;
	/** The address of somewhere in botzcore (`/<path>`), for what vendebot does not have of it: opened as a page of its own. */
	botzcore(path?: string): string;
	/** The theme the page wears, botzcore's: the same at botzcore and at each of its apps. */
	theme: {
		worn(): Theme;
		/** Tells the page a theme, the new one spreading from what it was told from, where there is one. */
		wear(theme: Theme, from?: Element): void;
	};
	/** The person's bots in vendebot, which are in botzcore, vendebot's heart: one made here is made there. */
	bots: {
		/** Tells how they stand now, and again each time that changes. What it gives back stops it. */
		watch(heard: (seen: Seen) => void): () => void;
		/** Makes one. */
		create(name: string): Promise<void>;
		/** Sends whoever is not in to come in at botzcore, and back here once in. */
		enter(): void;
		/** Reaches for the engine of this machine because the person said to (`unasked`): the browser asks them then. */
		allow(): Promise<void>;
		/** Calls one something else. */
		rename(bot: string, name: string): Promise<void>;
		/** Says who it is and how it sells, in the person's words: all of it, in the place of what it had. Up to `rulesLength` letters. */
		rules(bot: string, rules: string): Promise<void>;
		/** Which body it answers as from now on (Claude Code or Codex, with one account or another): none, and it is the first there is. */
		body(bot: string, body: string | null): Promise<void>;
		/** Which model it answers with, by the name its program knows it by. */
		model(bot: string, model: string): Promise<void>;
		/** How much it thinks before it answers: one of `efforts`. */
		effort(bot: string, effort: Effort): Promise<void>;
		/** What it looks like, as @botzcore/ui writes it down (a `Look`, in JSON); or none, and it looks as one given none. */
		look(bot: string, look: string | null): Promise<void>;
		/** Takes it away for good, with all that was said with it. */
		remove(bot: string): Promise<void>;
	};
	/**
	 * The conversations with their bots, each a session of one in botzcore that is vendebot's alone: they are told in
	 * `Seen` (`bots.watch`).
	 */
	talks: {
		/** Cierres de la bandeja de supervisión, compartidos por el negocio. */
		closures: {
			rules(): Promise<PendingRules>;
			configure(rules: PendingRules): Promise<void>;
			list(): Promise<Record<string, number>>;
			mark(id: string, done: boolean): Promise<Record<string, number>>;
		};
		prepare(bot: string, session: string, instruction: string): Promise<void>;
		/** Begins one with a bot: which, once begun. */
		begin(bot: string): Promise<string>;
		/** Says something to the bot there: its answer comes to that conversation as it is given. */
		say(bot: string, session: string, text: string): Promise<void>;
		/** Stops the answer the bot is giving there. */
		stop(bot: string, session: string): Promise<void>;
		/**
		 * In a conversation a plugin brought in from a channel (`via`), has something go to whoever it is with, there:
		 * what the person writes themselves (`text`), the bot's answer on offer as it is (`approve`), or nothing of that
		 * answer (`dismiss`). Rejects, in words for the person, where it did not go out.
		 */
		reach(bot: string, session: string, how: Reach): Promise<void>;
		/** Ends one: botzcore keeps it in its bin thirty days. */
		end(bot: string, session: string): Promise<void>;
		/** What a bot has in the bin, the last put there first. */
		binned(bot: string): Promise<Binned[]>;
		/** Puts one back, as one more conversation of its bot. */
		restore(bot: string, session: string): Promise<void>;
		/** Has one in the bin gone for good. */
		purge(bot: string, session: string): Promise<void>;
	};
	/**
	 * What botzcore hands its apps to talk to it with (client.js), whole, and the person's engines as it reached them:
	 * what the views of @botzcore/ui that every app of botzcore shows alike are told by (Máquinas, Cuenta). Told once
	 * loaded, and again when it changes. What it gives back stops it.
	 */
	door: { watch(heard: (door: Door) => void): () => void };
	/** Whoever came in: at botzcore, which is where the session is, and good at each of its apps. */
	/** The logo of a business, as Plus keeps it of the person at botzcore: a small picture as a data address. None, until they choose one. */
	logo: {
		get(place: string): Promise<string | undefined>;
		put(place: string, picture: string): Promise<void>;
		drop(place: string): Promise<void>;
	};
	/** Which bot is the main one, in charge of selling: its id, as Plus keeps it of the person at botzcore. None, until they say one. */
	main: {
		get(): Promise<string | undefined>;
		put(bot: string): Promise<void>;
	};
	account: {
		/** Leaves: the session ends at botzcore and at each of its apps, and the page goes to where one comes in. */
		leave(): Promise<void>;
		/** Who came in, as botzcore's door says: what they come in with, and whether this botzcore is theirs. Nobody, where it does not say. */
		who(): Promise<{ email: string; owner: boolean } | undefined>;
	};
	/** La bóveda del motor que guarda sus datos, mientras esté en línea. */
	vault(): VaultAccess | undefined;
	/**
	 * The person's businesses: each an environment of botzcore's, with bots of its own, what was said with them and
	 * whoever its owner let in; and the one of their account, which is nobody else's. Everything else here is of the
	 * one the browser is in: going to another loads the page anew there.
	 */
	places: {
		/** Tells how they stand, and again each time that changes. What it gives back stops it. */
		watch(heard: (places: Places) => void): () => void;
		/** Goes to that one, or, with none, to their own. */
		enter(id?: string): Promise<void>;
		/** Makes one of that name, on a machine of theirs with botzcore's engine installed, and goes to it. */
		make(name: string): Promise<void>;
		/** Calls one they made something else. */
		rename(id: string, name: string): Promise<void>;
	};
	/**
	 * The person's plugins for vendebot: the ones they added and turned on at botzcore, which lists them, fetches each
	 * one's part and keeps what it keeps (plugin.ts). Where each is drawn is said here: its page, where the address is
	 * its name (`/<id>/…`), and what it has for a bot, with that bot.
	 */
	plugins: {
		/** Tells which there are and which are on, and again each time that changes. What it gives back stops it. */
		watch(heard: (plugins: Plugged[]) => void): () => void;
		turn(id: string, on: boolean): Promise<void>;
		/** Adds someone else's by its link: the folder its parts are published in. */
		add(link: string): Promise<void>;
		/** Takes one they added off again, with what it kept of them. */
		remove(id: string): Promise<void>;
		/**
		 * Has one that is on draw in a box: its page (`path`: what the address says after its name) or what it has for a
		 * bot (`path`: which bot). What it gives back takes it away. What goes wrong in it stays in it.
		 */
		place(id: string, place: Place, into: HTMLElement, path: string): () => void;
	};
	/** The machine that keeps the person's data, where their bots answer, and the bodies on it they answer as. */
	machine: {
		/** Tells which of their machines have an engine, which keeps their data and which answer now, and again each time that changes. What it gives back stops it. */
		watch(heard: (machines: Device[]) => void): () => void;
		/** Asks each of their machines that answers how it is now (processor, memory, disk): told in `watch` once it says. */
		gauge(): void;
		/** How its engine stands, asked now. */
		look(): Promise<Machine>;
		/** The bodies there. */
		bodies(): Promise<Body[]>;
		/** Makes one there, which its person logs in after (`login`). The bodies there are after. */
		embody(name: string, harness: Harness): Promise<Body[]>;
		/** Takes one off there, with its login. The bodies there are after. */
		disembody(body: string): Promise<Body[]>;
		/**
		 * Starts logging a body in there, which its engine runs: the page to sign in on, from wherever this page is,
		 * and the code to type there where there is one (`keyed`: with an account that pays per answer). How it ends
		 * is told in `logged`. Each of these rejects, in words for the person, where it was not done.
		 */
		login(body: string, keyed: boolean): Promise<Login>;
		/** Gives the login of a body under way the code its page showed, where it takes one. */
		paste(body: string, code: string): Promise<void>;
		/** Stops the login of a body under way: it ends not logged in. */
		unlogin(body: string): Promise<void>;
		/** Logs a body in with a key of its program's API (Codex, Copilot), which that program keeps: never kept here. The bodies there are after. */
		key(body: string, key: string): Promise<Body[]>;
		/** Logs a body out there. The bodies there are after. */
		logout(body: string): Promise<Body[]>;
		/** Tells how a login of a body ended, each time one does. What it gives back stops it. */
		logged(heard: (ended: Logged) => void): () => void;
		/** The models the program of a body says it answers with: none, where it does not say. */
		models(body: string): Promise<string[]>;
		/** The same, with all the program says of each: what it calls it, and the levels it takes. */
		offered(body: string): Promise<Offered[]>;
		/** The models the person left out of where a bot's model is chosen, for all their bots (in botzcore too). */
		hidden(): Promise<string[]>;
		/** Leaves those out from now on, and no others. */
		hide(hidden: string[]): Promise<void>;
	};
	/**
	 * Where the person's data are kept (their bots, and what each app keeps of them), and the copies there are of them
	 * on their machines: what botzcore's own settings show, in the shape @botzcore/ui's view of them takes (`FeatureCard`, `DataCopies`).
	 * What an engine does on its own word is done from here. Moving them is done at botzcore, and each place they
	 * could go says so (`hinders`).
	 */
	data: {
		/** Tells how they stand now, and again each time that changes. What it gives back stops it. */
		watch(heard: (data: Data) => void): () => void;
		/** Makes a copy of them now, on the machine that keeps them. Each of these gives why it was not done, in the person's words, where it was not. */
		copy(): Promise<string | void>;
		/** Puts a copy back (which machine's, and its name) in the place of what there is, of which a copy is made first. */
		restore(shelf: string, name: string): Promise<string | void>;
		/** Takes a copy away for good. */
		uncopy(shelf: string, name: string): Promise<string | void>;
		/** Opens the folder of a machine's copies in its file explorer. */
		reveal(shelf: string): Promise<string | void>;
		/** Leaves nothing of their data, wherever they are kept, with no copy made first. */
		clear(): Promise<string | void>;
	};
};

/** What a place data are kept in looks like: a machine by the system it runs, a store by the plugin that put it somewhere. */
export type DataSign = { os?: string; plugin?: string };

/** A place data are kept in, as a card of its own (@botzcore/ui: `DataKeeper`). */
export type DataCard = {
	name: string;
	/** Whether it is the machine the page is on. */
	here: boolean;
	sign: DataSign;
	/** How it stands: whether it answers now, is being reached for, and when it was last heard from. */
	state: { on: boolean; reaching?: boolean; seen?: number };
	stats: { value: string; label: string; share?: number; detail?: string }[];
	facts: { label: string; value: string; code?: boolean }[];
};

/** A place data could go (@botzcore/ui: `DataMachine`): `hinders` says what stands in the way, in the place of how it stands. */
export type DataPlace = { id: string; name: string; sign: DataSign; system?: string; on: boolean; hinders?: string };

/** Where the person's data are and the copies of them, as the pieces of @botzcore/ui take them (`FeatureCard`, `Row`, `DataCopies`). */
export type Data = {
	/** Where their bots are: none, where there is no place to show, and `missing` says why. */
	keeper?: DataCard;
	missing?: string;
	/** Where they could go. */
	others: DataPlace[];
	/** The base of each app, by its name: where it is, and where it could go. */
	parts: { id: string; keeper: DataCard; going: DataPlace[] }[];
	/** What stands in the way of moving a part, and whether to say it under them. */
	hinders?: string;
	told: boolean;
	/** The copies on each of their machines in line. */
	shelves: { id: string; host: string; folder: string; restorable: boolean; revealable?: boolean; copies: { name: string; made: number; about: string }[] }[];
	/** What is said where there are no copies. */
	empty: string;
	/** Whether a copy can be made now. */
	copyable: boolean;
	/** Why they cannot be cleared now: nothing, where they can. */
	unclearable?: string;
};

/**
 * How the bots stand: whoever came in is not known yet (`starting`), nobody is in (`out`), the browser waits for the
 * person to let the page reach this machine (`unasked`), their engines are being
 * reached for (`reaching`), are (`open`), or cannot be (`away`).
 */
export type Standing = 'starting' | 'out' | 'unasked' | 'reaching' | 'open' | 'away';

/** How much a bot thinks before and while it answers, least first. */
export const efforts = ['low', 'medium', 'high', 'xhigh', 'max'] as const;
export type Effort = (typeof efforts)[number];

/** Up to how many letters a bot's rules may have. */
export const rulesLength = 20_000;

/** A bot, as a plugin is told of it. `model`, `effort` and `look` are as botzcore keeps them: `look` is read with `lookOf` of @botzcore/ui. */
export type Bot = {
	id: string;
	name: string;
	created: number;
	rules: string;
	model: string;
	effort: string;
	look: string | null;
	/** Which body it answers as, of those on the machine it answers on (`machine.bodies`): none, and it is the first there. */
	body: string | null;
	/** Los nombres de los secretos que se le prestan al bot. */
	secrets: string[];
};

/** Something said in a conversation: by the person, or by the bot. */
export type Said = { id: string; by: 'person' | 'bot'; text: string; at: number };

/** Desde Pendientes se envía o descarta únicamente el borrador que se revisó. */
export type Reach = { text: string; draft?: string } | { dismiss: string } | 'approve' | 'dismiss';

/** A conversation with a bot, the one last spoken in first. */
export type Talk = {
	bot: string;
	session: string;
	name: string | null;
	created: number;
	spoken: Said[];
	/** Whether what was said in it has come yet. */
	read: boolean;
	/** What the bot has answered so far, while it answers. */
	replying?: string;
	/** Why it gave no answer the last time, in words for the person. */
	why?: string;
	/**
	 * Where it comes from, when a plugin of the person's brought it in from a channel of theirs (as what a customer
	 * writes on WhatsApp): what that channel is called, its icon as the address of an image, and what the conversation
	 * is called there, which is its name without the plugin's.
	 */
	via?: {
		plugin: string;
		label: string;
		icon: string;
		name: string;
		/** Their picture, as the address of an image, and how they are reached there besides their name (a number, an @): where the plugin said. */
		photo?: string;
		handle?: string;
		/** What was said in it there, as the person reads it: what the customer wrote, and what went back to them, by their bot or by themselves. */
		thread: { id: string; from: 'customer' | 'bot' | 'you'; text: string; at: number }[];
		/** What their bot would answer now, which has not gone out: theirs to send, to write over or to drop. */
		suggested?: { id: string; from: 'bot'; text: string; at: number } | { id: string; from: 'customer' | 'bot' | 'you'; text: string; at: number };
		/** Whether the person can write to them from here. */
		sends: boolean;
		/** Borradores enviados, incluso con cambios. */
		delivered?: string[];
	};
};

/** What a plugin is told of the bots, and of the conversations with them. */
export type Seen = { standing: Standing; bots: Bot[]; talks: Talk[] };

/** A machine of the person's with botzcore's engine on it, as botzcore lists them. */
export type Device = {
	id: string;
	/** What the machine is called. */
	name: string;
	os: string;
	version: string | null;
	/** Whether its engine answers now. */
	online: boolean;
	/** Whether it is the one that keeps their data, where their bots are and answer. */
	data: boolean;
	/** How busy it is, once asked (`gauge`) and while it answers: its processor, from 0 to 100, on how many threads; and how much of its memory and disk is taken, in bytes. */
	gauges?: { busy: number; cores: number; memory: { used: number; all: number } | null; disk: { used: number; all: number } | null };
};

/** A program that answers, with hands of its own. */
export type Harness = 'claude' | 'codex' | 'copilot';

/** One of the models a program says it answers with: the name it knows it by, what it calls it to people where it says, and how much it can be told to think, least first, where it says. */
export type Offered = { id: string; name: string | null; efforts: string[] };

/** A body: a program that answers with an account, on the machine, which a bot answers as. */
export type Body = {
	id: string;
	name: string;
	harness: Harness;
	created: number;
	/** Which version its program is: none, where it is not on the machine. */
	version: string | null;
	/** How its login stands, as the program says. */
	signed: 'out' | 'subscription' | 'api' | 'other' | 'unknown';
	/** The plan of the account it is logged in with, where the program says. */
	plan: string | null;
};

/**
 * A login of a body under way, which the engine of its machine runs: the page to sign in on, the code to type there
 * where there is one, and whether what that page gives is pasted back (`paste`).
 */
export type Login = { body: string; turn: number; page: string; code: string | null; pastes: boolean };

/** How a login of a body ended: which of its logins (`turn`, as `Login` has it), and whether it is logged in. */
export type Logged = { body: string; turn: number; well: boolean; at: number };

/** How the engine that keeps the person's data stands. */
export type Machine = {
	version: string | null;
	/** What its machine is called, and which system it runs. */
	host: string | null;
	os: string;
	/** Since when it runs, in milliseconds since 1970. */
	since: number;
	/** The folder it keeps their data in. */
	folder: string;
	/** Whether it works, which is whether botzcore gives it a pass, and how: `free`, for one run from its code. */
	pass: 'free' | 'held' | 'lapsed' | 'refused' | 'unenrolled' | 'moved' | null;
	/** Whose it is, by the address they come in with. */
	account: string | null;
};

/** The person's businesses: who they are, which one the browser is in (none: their own), those they made and those of others they are in. */
export type Places = { account: string; here?: string; own: { id: string; name: string }[]; joined: { id: string; name: string; owner: string }[] };

/** Where a plugin can be drawn: its own page, or with a bot. */
export type Place = 'page' | 'bot';

/** A plugin of the person's, as botzcore lists it for vendebot. */
export type Plugged = {
	id: string;
	name: string;
	description: string;
	version: string;
	/** Whether it is one of botzcore's own; else someone else's, which they added by its link. */
	official: boolean;
	on: boolean;
	/** Where it is published: what it is added by. */
	at: string;
	/** One botzcore suggests: trusted as its own are. */
	suggested?: boolean;
	/** Whether it was added here, which has it fetched and ready to be turned on: false for one botzcore lists that was not yet. */
	added?: boolean;
	/** Where it has something to draw, once it is on. */
	places: Place[];
};

/** A conversation in the bin: whole, until it is put back or its thirty days are over. */
export type Binned = {
	id: string;
	bot: string;
	name: string | null;
	created: number;
	/** When it was put there, in milliseconds since 1970. */
	trashed: number;
	/** How many things were said in it. */
	said: number;
	/** How the first thing said in it begins, to tell it by. */
	began: string | null;
};

/** botzcore's client and the engines it reached (shell/botzcore.d.ts). */
export type Door = { client: typeof import('./shell/botzcore'); lines: import('./shell/botzcore').Engines };
