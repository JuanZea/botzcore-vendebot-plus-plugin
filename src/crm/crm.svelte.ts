import { calm } from './calm';
import { pause } from './pace';
import { lookOf, mentionsIn } from '@botzcore/ui';
import { untrack } from 'svelte';
import { plain } from '../ui/plain';
import { carry, fileOf } from './files';
import { gistOf, wordsOf } from './gist';
import { Histories } from './history';
import { choicesIn, type Choices } from '../shell/asked';
import { desk, heart, planned, Unanswered, Unsure, type BotTold } from '../shell/heart.svelte';
import { aboutClient, brief } from './brief';
import { merge } from './merge';
import { quick } from './quick.svelte';
import { arrived, isNumber, keyOf, same as sameAs } from './skim';
import { SvelteMap } from 'svelte/reactivity';
import { renewed } from './renewed';
import { join, knownBy, twins } from './twins';
import { before, given, guide, hearing, mediaOf, marked, nameIn, report, spoken as shown, undressed, untold, wantsScreen, type ChatRead, type Report, type Wish } from './protocol';
import { Elsewhere, TooMuch, type Vault } from './vault';
import { moodOf, pressing, read as readIn, rushOf, type Mood } from './mood';
import { daysTo, due as dueOn, money, plural, firstOf } from './said';
import { salesOf } from './results';
import { table, tradeOf, type Kind } from './kinds';
import { accountOf, ours, type Account, type Asking, type Group, type About, type Ad, type AdSite, areaOf, outletOf, siteOf, isOpen, isWeb, phases, stageName, steps, type Bot, type Business, type Campaign, type Change, type Channel, type Chore, type Contact, type Data, type Deal, type Deed, type Doing, type Event, type Happening, type Item, type Job, type Link, type Media, type Order, type Owner, type Permit, type Post, type Product, type Results, type Reads, type Said, type Proposal, type Room, type Screen, type Seat, type Stage, type Step, type Talk, type Task, type Web, type Skipped } from './types';

// Lo que sabe el CRM del negocio en que se está, y lo que se puede hacer con ello. Se guarda en el motor de la persona (vault.ts), así
// que es lo mismo en todos sus equipos. Lo que toca al mundo de fuera (escribirle a un cliente, publicar, cambiar un anuncio) no
// se hace aquí: se deja apuntado en `chores`, y de ahí lo toman los bots (work.svelte.ts).

/** Un negocio del que aún no se sabe nada. */
/** Quedarse de golpe sin los clientes y sin la cuenta no lo hace nadie: algo se leyó mal. */
const gutted = (was: Data | undefined, now: Data): boolean => !!was?.seat && !!was.contacts.length && !now.seat && !now.contacts.length;
export const empty = (kind?: Kind): Data => ({ business: { ...(kind && { kind }), about: '', web: '', phone: '', place: '', hours: '', facts: [] }, products: [], orders: [], campaigns: [], posts: [], ads: [], adAccounts: [], rooms: [], jobs: [], results: { since: Date.now() }, bots: [], contacts: [], deals: [], talks: [], tasks: [], events: [], proposals: [], chores: [] });
/** Un aviso que no se deshace: lo que se quiso hacer y no se pudo. */
export const paces = [2, 5, 10, 15, 30, 60];

const fresh = () => crypto.randomUUID();
/** Agrupa por algo, para no recorrer la lista entera cada vez que se pregunta por uno. */
function grouped<One>(all: One[], by: (one: One) => string | undefined): Map<string, One[]> {
	const out = new Map<string, One[]>();
	for (const one of all) {
		const key = by(one);
		if (key === undefined) continue;
		const had = out.get(key);
		if (had) had.push(one);
		else out.set(key, [one]);
	}
	return out;
}
const none: never[] = [];
type DistributiveOmit<One, Key extends PropertyKey> = One extends unknown ? Omit<One, Key> : never;

export type Unopened = Skipped & { id: string; bot: string; channel: Web };
class Crm {
	data = $state<Data>(empty());
	/** Si ya se leyó lo guardado: antes, no hay nada que enseñar ni que guardar. */
	ready = $state(false);
	/** Lo último que se hizo, cómo estaba todo antes y cómo quedó, para poder deshacerlo. */
	last = $state.raw<{ said: string; before: Data; after: Data }>();

	#vault?: Vault;
	#place = '';
	/** Cómo estaba la última vez que coincidió con lo guardado, y por cuál versión iba. */
	#base?: Data;
	#rev = 0;
	#saved = '';
	/** Dónde queda, en este navegador, lo que no dio tiempo a guardar al irse. */
	#left = '';
	/** Mientras se pasa a otro negocio no se guarda nada: ya no iría a este. */
	leaving = false;
	/** Mira que el navegador siga en este negocio, y qué hacer si no. */
	still?: () => Promise<boolean>;
	moved?: () => void;

	/** Trae lo guardado del negocio. `kind`, a qué se dedica si es nuevo. */
	async begin(vault: Vault, place: string, kind?: Kind): Promise<void> {
		this.#vault = vault;
		this.#place = place;
		this.#left = `vendebot-plus:pendiente:${place}`;
		const had = await vault.read();
		const kept = had ? ({ ...empty(), ...(JSON.parse(had.text) as Data) } as Data) : undefined;
		this.#rev = had?.rev ?? 0;
		this.#base = kept;
		this.#saved = had?.text ?? '';
		let data = kept ?? empty(kind);
		try {
			const left = JSON.parse(localStorage.getItem(this.#left) ?? 'null') as { rev: number; base?: Data; data: Data } | null;
			// Se compara con lo que había al dejarlo: así entra lo que faltaba por guardar, y no se pisa lo que otros guardaron después.
			// Sin saber con qué comparar, vale lo guardado.
			const base = left?.base ?? (left && left.rev === this.#rev ? kept : undefined);
			if (left?.data?.contacts && (base || !kept)) data = merge(base, left.data, data);
			localStorage.removeItem(this.#left);
		} catch {
			// Lo que quedó a medias no se entiende: vale lo guardado.
		}
		this.#load(renewed(data));
		// Buscar repetidos no necesita hacer reactivo cada mensaje del historial.
		for (const [goes, stays] of twins(data)) this.#join(goes, stays);
		this.ready = true;
	}

	readonly #histories = new Histories();
	/** También al deshacer o al recibir cambios de otro equipo. */
	#load(raw: Data) {
		this.data = raw;
		for (const kind of ['talks', 'rooms'] as const) {
			raw[kind]?.forEach((one, at) => this.#histories.load(this.data[kind]![at], one));
		}
	}
	// Leer un chat no vuelve a escribir los pedidos y contactos. Mover una venta tampoco repasa los chats.
	readonly #details = $derived.by(() => {
		const { talks, rooms, ...rest } = this.data;
		return JSON.stringify(rest).slice(0, -1);
	});
	readonly #chats = $derived(this.#histories.write(this.data.talks));
	readonly #team = $derived(this.#histories.write(this.data.rooms ?? []));
	written = () => `${this.#details},"talks":${this.#chats},"rooms":${this.#team}}`;
	/** Copia independiente, aprovechando lo ya escrito para guardar. */
	#snapshot = (): Data => JSON.parse(untrack(this.written));
	/** Por qué no se está guardando, si no se está. */
	unsaved = $state('');
	/** Pide el turno de guardar, para que dos equipos no escriban a la vez. Lo que devuelve lo deja. */
	alone: ((place: string) => Promise<() => void>) | undefined;
	/** Si es este equipo el que hace lo que se encarga. */
	sender = false;
	#due = false;
	/** Si ya se está pendiente de cualquier cambio. */
	#awake = $state(false);
	#timer: ReturnType<typeof setTimeout> | undefined;
	#busy = false;
	/** Guarda cuando pare de cambiar un momento, y no en mitad de una animación. */
	save() {
		if (!this.ready) return;
		// Leerlo todo, para enterarse de lo que cambie, espera a que la página esté pintada. Lo que cambie antes se ve al leerlo.
		if (this.#awake) void this.written();
		else calm(() => (this.#awake = true));
		this.#due = true;
		if (this.#timer) return;
		this.#timer = setTimeout(() => {
			this.#timer = undefined;
			if ('requestIdleCallback' in window) requestIdleCallback(() => void this.sync(), { timeout: 1000 });
			else void this.sync();
		}, 1800);
	}
	/** Al irse de la página: lo que falte por guardar se deja en este navegador, que contesta al momento, y se guarda al volver. */
	flush = () => {
		if (!this.ready || !this.#due) return;
		try {
			localStorage.setItem(this.#left, `{"rev":${this.#rev}${this.#saved && `,"base":${this.#saved}`},"data":${untrack(this.written)}}`);
		} catch {
			// No cabe: se pierde como mucho lo de los últimos segundos.
		}
		void this.sync();
	};
	/** Cuando no queda nada por guardar. */
	async settled(): Promise<void> {
		this.#due = true;
		while (this.#busy || (this.#due && !this.unsaved)) {
			if (!this.#busy) await this.sync();
			await pause(120);
		}
	}
	/** Se pone de acuerdo con lo guardado: trae lo que cambió en otro sitio y deja lo de aquí. */
	async sync(): Promise<void> {
		const vault = this.#vault;
		if (!vault || !this.ready || this.#busy || this.leaving) return;
		this.#busy = true;
		let leave: (() => void) | undefined;
		try {
			await this.#pull(vault);
			if (gutted(this.#base, this.data)) this.#load(renewed(JSON.parse(this.#saved) as Data));
			// Se mira cada segundo: sin nada nuevo no se vuelve a escribir todo para compararlo.
			else if (!this.#due) return void (this.unsaved = '');
			this.#due = false;
			if (this.still && untrack(this.written) !== this.#saved && !(await this.still())) throw new Elsewhere('Otro negocio.');
			if (this.alone && untrack(this.written) !== this.#saved) {
				leave = await this.alone(this.#place).catch(() => undefined);
				// Mientras se esperaba el turno, el otro pudo guardar lo suyo.
				await this.#pull(vault);
			}
			for (;;) {
				const text = untrack(this.written);
				if (text === this.#saved) break;
				try {
					this.#rev = await vault.write(text, this.#rev);
				} catch (wrong) {
					// Lo más viejo que se dijo es lo que pesa: se deja ir, y lo demás se queda entero.
					if (wrong instanceof TooMuch && this.#trim()) continue;
					throw wrong;
				}
				this.#base = JSON.parse(text) as Data;
				this.#saved = text;
				break;
			}
			this.unsaved = '';
			localStorage.removeItem(this.#left);
		} catch (wrong) {
			this.#due = true;
			if (wrong instanceof Elsewhere) return void this.moved?.();
			this.unsaved = wrong instanceof TooMuch ? 'Ya no cabe más en botzcore: elimina fotos o conversaciones viejas.' : heart.standing === 'open' ? 'botzcore no guardó el último cambio. Se volverá a intentar.' : 'Sin conexión con botzcore: lo que cambies se guardará cuando vuelva.';
		} finally {
			leave?.();
			this.#busy = false;
		}
	}
	/** Trae lo que se guardó en otro equipo y lo junta con lo de aquí. */
	async #pull(vault: Vault): Promise<void> {
		if ((await vault.rev()) <= this.#rev) return;
		const got = await vault.read();
		if (!got || got.rev <= this.#rev) return;
		const theirs = JSON.parse(got.text) as Data;
		// Lo vació un equipo con una versión de antes: no se le sigue, y al guardar vuelve lo que había.
		if (gutted(this.#base, theirs)) return void ([this.#rev, this.#saved, this.#due] = [got.rev, got.text, true]);
		this.#load(merge(this.#base, this.#snapshot(), theirs));
		this.#due = true;
		this.#base = theirs;
		this.#rev = got.rev;
		this.#saved = got.text;
	}
	#trim(): boolean {
		const longest = Math.max(0, ...this.data.talks.map((one) => one.said.length), ...(this.data.rooms ?? []).map((one) => one.said.length));
		if (longest <= 30) return false;
		const most = Math.floor(longest * 0.6);
		for (const one of [...this.data.talks, ...(this.data.rooms ?? [])]) if (one.said.length > most) one.said.splice(0, one.said.length - most);
		return true;
	}

	/** Hace algo que se puede deshacer, y dice qué fue. */
	#act(said: string, change: () => void) {
		const before = this.#snapshot();
		change();
		this.last = { said, before, after: this.#snapshot() };
	}
	/** Quita lo que se hizo, y nada más: lo que llegó desde entonces se queda. */
	undo() {
		const { before, after } = this.last ?? {};
		// Lo que un bot ya está haciendo por esto no se puede echar atrás.
		if (after?.chores?.some((one) => !before?.chores?.some((had) => had.id === one.id) && !this.data.chores?.some((now) => now.id === one.id && !now.since))) {
			this.last = undefined;
			this.wrong = 'Ya no se puede deshacer: el bot ya lo está haciendo.';
			return;
		}
		if (this.last) this.#load(merge(this.last.after, this.#snapshot(), this.last.before));
		this.last = undefined;
	}
	/** Empieza de cero con lo del negocio. Los bots se quedan: son de botzcore. */
	restart() {
		this.#act('Se vació el CRM', () => (this.data = { ...empty(this.data.business?.kind), bots: this.data.bots, ...(this.data.seat && { seat: this.data.seat }), ...(this.data.seats && { seats: this.data.seats }) }));
	}
	/** Todo lo que hay, para llevárselo. */
	copy = (): string => JSON.stringify($state.snapshot(this.data), null, '\t');

	readonly #deals = $derived(new Map(this.data.deals.map((one) => [one.id, one])));
	/** Los contactos que son personas: los grupos no compran. */
	readonly people = $derived(this.data.contacts.filter((one) => !one.group));
	readonly #contacts = $derived(new Map(this.data.contacts.map((one) => [one.id, one])));
	deal = (id?: string | null) => (id ? this.#deals.get(id) : undefined);
	contact = (id?: string | null) => (id ? (this.#contacts.get(id) ?? this.#contacts.get(this.#joined.get(id) ?? '')) : undefined);
	/** Los que resultaron ser otro que ya estaba: quien tenía abierto uno sigue en el que queda. */
	readonly #joined = new SvelteMap<string, string>();
	#join(goes: string, stays: string) {
		join(this.data, goes, stays);
		this.#joined.set(goes, stays);
	}
	/** Un bot, aunque ya no esté: lo que hizo sigue siendo suyo. */
	bot = (id: string) => this.data.bots.find((one) => one.id === id) ?? this.data.past?.find((one) => one.id === id);
	/** Cómo se llama quien hizo o lleva algo. */
	nameOf = (owner: Owner) => (owner === 'yo' ? 'Tú' : (this.bot(owner)?.name ?? 'Cliente'));

	readonly #byContact = $derived(grouped(this.data.deals, (one) => one.contact));
	dealsOf = (contact: string): Deal[] => this.#byContact.get(contact) ?? none;
	readonly #byDeal = $derived(grouped([...this.data.tasks].sort((a, b) => Number(a.done) - Number(b.done) || a.due - b.due), (one) => one.deal));
	tasksOf = (deal: string): Task[] => this.#byDeal.get(deal) ?? none;
	eventsOf = (deal: string) => this.events.filter((one) => one.deal === deal);
	/** Lo que pasó en las ventas, lo último primero. */
	readonly events = $derived<Happening[]>(this.data.events.map((one) => ({ ...one, contact: this.deal(one.deal)?.contact ?? '' })).sort((a, b) => b.at - a.at));
	/** Lo último que pasó en todas partes, también lo que se dijo. */
	lately = (many: number): Happening[] =>
		[...this.events.slice(0, many), ...this.talks.slice(0, many).flatMap((talk) => talk.said.slice(-many).map((one) => ({ ...one, kind: 'mensaje' as const, contact: talk.contact })))].sort((a, b) => b.at - a.at).slice(0, many);
	/** Cuándo pasó algo por última vez con cada contacto. */
	readonly #lasts = $derived.by(() => {
		const out = new Map<string, number>();
		for (const one of this.events) if (!out.has(one.contact)) out.set(one.contact, one.at);
		for (const talk of this.data.talks) out.set(talk.contact, Math.max(out.get(talk.contact) ?? 0, talk.said.at(-1)?.at ?? 0));
		return out;
	});
	lastOf = (contact: Contact) => this.#lasts.get(contact.id) || contact.since;

	/** Las conversaciones, la que se movió la última primero. */
	readonly talks = $derived([...this.data.talks].sort((a, b) => (b.said.at(-1)?.at ?? 0) - (a.said.at(-1)?.at ?? 0)));
	/** Con quién ya se habla por ese canal, por el nombre que tiene en él. */
	#having = (channel: Channel, name: string) => this.data.contacts.find((one) => one.channel === channel && sameAs(name, one) && this.talkOf(one.id));
	/** Quien escribió y aún no se ha abierto, por si no es un cliente: sale en la lista con lo que se ve sin abrirlo. */
	readonly unopened = $derived.by((): Unopened[] => {
		const all = this.data.bots.flatMap((bot) => (bot.links ?? []).filter((link) => link.inside).flatMap((link) => (link.skipped ?? []).filter((one) => one.at !== undefined && !this.#having(link.channel, one.name)).map((one) => ({ ...one, id: `${keyOf(one.name)}-${link.channel}`, bot: bot.id, channel: link.channel }))));
		return [...new Map(all.reverse().map((one) => [one.id, one])).values()].sort((a, b) => b.at! - a.at!);
	});
	readonly #talking = $derived(new Map(this.data.talks.map((one) => [one.contact, one])));
	talkOf = (contact?: string) => (contact ? this.#talking.get(contact) : undefined);
	/** El mensaje que un bot le mandaría a ese contacto y espera el visto bueno. */
	readonly #drafts = $derived(new Map(this.data.proposals.filter((one) => one.does === 'mensaje' || one.does === 'tomar' || one.does === 'consulta').map((one) => [this.aboutOf(one)?.id, one] as const).reverse()));
	draftFor = (contact: string) => this.#drafts.get(contact);
	/** De quién es lo que un bot propone. */
	aboutOf = (one: Proposal) => this.contact(one.contact ?? this.deal(one.deal)?.contact);
	/** Si una conversación espera a la persona: por un mensaje que aprobar, o porque lo último lo dijo el cliente y responde ella, o un bot en pausa. */
	waits = (talk: Talk) => !!this.draftFor(talk.contact) || (!this.contact(talk.contact)?.group && (talk.who === 'yo' || !!this.bot(talk.who)?.paused) && talk.said.at(-1)?.by === 'cliente');
	/** Lo que un bot preguntó por un cliente en un grupo, con lo que se dijo allí después. Lo de hace más de tres días ya no cuenta. */
	askedFor = (bot: string, contact: string) => {
		const its = this.data.asked?.findLast((one) => one.bot === bot && one.contact === contact && Date.now() - one.at < 3 * 86_400_000);
		return its && { its, group: this.contact(its.group), after: this.#after(its) };
	};
	#after(one: Asking): Said[] {
		const said = this.talkOf(one.group)?.said ?? [];
		const from = said.findIndex((it) => it.id === one.said);
		return from < 0 ? [] : said.slice(from + 1).filter((it) => it.by === 'cliente');
	}
	/** Los grupos en que un bot puede preguntar. */
	groupsFor = (bot: string) => this.data.contacts.filter((one) => one.group?.asks.includes(bot));
	/** Quién puede preguntar en un grupo, y si pide permiso. */
	letAsk(group: string, to: Partial<Group>) {
		const who = this.data.contacts.find((one) => one.id === group);
		if (who?.group) who.group = { ...who.group, ...to };
	}
	/** Lo siguiente que hay que hacer en una venta. */
	nextOf = (deal: string) => this.tasksOf(deal).find((one) => !one.done);
	/** La hora, que pasa: la paciencia y la prisa dependen de ella. */
	now = $state(Date.now());
	/** En un chat solo se calcula el ánimo de esa persona. En Hoy se consulta varias veces al ordenar por urgencia. */
	readonly #moods = $derived(new Map(this.people.map((one) => {
		const mood = $derived.by(() => {
			const tasks = this.dealsOf(one.id).flatMap((deal) => this.tasksOf(deal.id));
			return moodOf(one, this.talkOf(one.id), { orders: this.ordersOf(one.id), tasks }, this.now);
		});
		return [one.id, () => mood] as const;
	})));
	/** Cómo está un cliente ahora. */
	moodOf = (contact?: string): Mood | undefined => (contact ? this.#moods.get(contact)?.() : undefined);
	rushOf = (task: Task) => rushOf(task, this.moodOf(this.deal(task.deal)?.contact), this.now);
	/** Si una tarea va con lo más urgente: las atrasadas, siempre. */
	presses = (task: Task) => daysTo(task.due) < 0 || this.rushOf(task) >= pressing;
	/** Un bot vuelve a leer cómo está un cliente: lo hace cada vez que le escribe, y cada vez que entra en su chat. */
	#feel(contact: string, by: Owner) {
		const who = this.data.contacts.find((one) => one.id === contact);
		if (who) who.mood = readIn(this.talkOf(contact), by);
	}
	/** La persona corrige lo que se leyó. Vale hasta que el cliente vuelva a escribir. */
	judge(contact: string, level: number) {
		const who = this.data.contacts.find((one) => one.id === contact);
		if (who) who.mood = { level, why: 'Lo dijiste tú', by: 'yo', at: Date.now() };
	}
	readonly pending = $derived(this.data.tasks.filter((one) => !one.done).sort((a, b) => a.due - b.due));
	/** Las que tocan ya: las de hoy y las atrasadas. */
	readonly soon = $derived(this.pending.filter((one) => daysTo(one.due) <= 0));

	#log(deal: string, by: Owner, kind: Event['kind'], text: string) {
		this.data.events.push({ id: fresh(), deal, at: Date.now(), by, kind, text });
	}
	#put(deal: Deal, stage: Stage) {
		deal.stage = stage;
		this.#log(deal.id, 'yo', 'etapa', stage === 'perdido' ? 'Se marcó como perdida' : `Pasó a ${stageName(stage)}`);
	}

	move(id: string, stage: Stage) {
		const deal = this.deal(id);
		if (!deal || deal.stage === stage) return;
		this.#act(`«${deal.title}» pasó a ${stageName(stage)}`, () => this.#put(deal, stage));
	}
	hand(id: string, owner: Owner) {
		const deal = this.deal(id);
		if (deal) deal.owner = owner;
	}
	remove(id: string) {
		const deal = this.deal(id);
		if (!deal) return;
		this.#act(`Se eliminó «${deal.title}»`, () => {
			for (const list of ['tasks', 'events', 'proposals'] as const) this.data[list] = this.data[list].filter((one) => one.deal !== id) as never;
			this.data.deals = this.data.deals.filter((one) => one.id !== id);
		});
	}

	/** `keep`: y además le deja el chat, para que lo siga llevando. */
	approve(id: string, keep = false) {
		const one = this.data.proposals.find((one) => one.id === id);
		if (!one) return;
		this.#act(keep || one.does === 'tomar' ? `${this.nameOf(one.bot)} lleva este chat` : `Aprobaste lo de ${this.nameOf(one.bot)}`, () => {
			this.#carry(one);
			this.data.proposals = this.data.proposals.filter((other) => other.id !== id);
			const about = keep || one.does === 'tomar' ? this.aboutOf(one) : undefined;
			if (about) this.answers(about.id, one.bot);
		});
	}
	/** Hace lo que un bot propuso, o lo que puede hacer sin proponerlo. */
	#carry(one: Proposal) {
		const deal = this.deal(one.deal);
		const about = this.aboutOf(one);
		if (one.does === 'mover') {
			const its = deal ?? (about && this.deal(this.create({ title: `Venta de ${about.name}`, amount: 0, stage: 'nuevo', owner: one.bot }, about.id)));
			if (its) this.#put(its, one.to);
		}
		if (one.does === 'tarea') this.data.tasks.push({ id: fresh(), deal: deal?.id ?? '', text: one.task, due: one.due, done: false });
		const met = one.does === 'mensaje' && about && this.unopened.find((it) => it.channel === about.channel && sameAs(it.name, about));
		if (met) this.startWith(met);
		if (one.does === 'mensaje' && about) this.#say(about.id, one.bot, one.draft.trim());
		if (one.does === 'consulta' && this.contact(one.group)?.group) {
			const said = this.#say(one.group, one.bot, one.draft.trim());
			this.data.asked = [...(this.data.asked ?? []).filter((it) => Date.now() - it.at < 3 * 86_400_000), { id: fresh(), bot: one.bot, group: one.group, ...(about && { contact: about.id }), said, at: Date.now() }];
		}
		if (one.does === 'pedido' && about) this.#sell({ contact: about.id, deal: one.deal, items: one.items, due: one.due, with: one.with, seats: one.seats }, one.bot);
		if (one.does === 'catalogo') {
			const product = this.product(one.product);
			if (product) Object.assign(product, one.change, { changed: { by: one.bot, at: Date.now() } });
		}
		if (one.does === 'negocio') {
			const fact = this.data.business?.facts.find((other) => other.id === one.fact);
			const changed = { by: one.bot, at: Date.now() };
			if (fact) Object.assign(fact, { text: one.text, changed });
			else this.data.business?.facts.push({ id: fresh(), title: one.fact, text: one.text, changed });
		}
		if (one.does === 'anuncios') {
			this.#retune(one.ad, one.change);
		}
		if (one.does === 'publicar') (this.data.posts ??= []).push({ ...one.post, text: one.post.text.trim(), id: fresh(), by: one.bot, at: Math.max(one.post.at, Date.now()) });
	}
	/** Hasta dónde llega un bot con algo. */
	can = (id: string, deed: Deed): Permit => {
		const bot = this.bot(id);
		return bot?.never?.includes(deed) ? 'no' : bot?.alone?.includes(deed) ? 'solo' : 'pide';
	};
	permit(id: string, deed: Deed, to: Permit) {
		const bot = this.data.bots.find((one) => one.id === id);
		if (!bot) return;
		bot.alone = [...(bot.alone ?? []).filter((one) => one !== deed), ...(to === 'solo' ? [deed] : [])];
		bot.never = [...(bot.never ?? []).filter((one) => one !== deed), ...(to === 'no' ? [deed] : [])];
	}
	/** Lo que un bot quiere hacer, según lo que se le deje: lo hace, lo propone, o nada. */
	offer(one: Proposal): Permit {
		let may: Permit = one.does === 'consulta' ? (this.contact(one.group)?.group?.alone ? 'solo' : 'pide') : one.does === 'tomar' ? (this.can(one.bot, 'mensaje') === 'no' ? 'no' : 'pide') : this.can(one.bot, one.does);
		// En un chat que no lleva no escribe por su cuenta, aunque pueda hacerlo en los suyos.
		if (may === 'solo' && one.does === 'mensaje' && !this.owns(one.bot, one.contact)) may = 'pide';
		// Pasar del tope de gasto lo decide siempre la persona, aunque el bot pueda hacer lo demás solo.
		if (may === 'solo' && one.does === 'anuncios' && this.exceeds(one.ad, one.change)) may = 'pide';
		if (may === 'solo') this.#act(`${this.nameOf(one.bot)} hizo un cambio`, () => this.#carry(one));
		if (may === 'pide') this.data.proposals.push(one);
		return may;
	}

	/** Las campañas: las que están en marcha, primero. */
	readonly campaigns = $derived([...(this.data.campaigns ?? [])].sort((a, b) => phases.findIndex((one) => one.value === a.phase) - phases.findIndex((one) => one.value === b.phase) || b.from - a.from).sort((a, b) => Number(b.phase === 'marcha') - Number(a.phase === 'marcha')));
	campaign = (id?: string | null) => (id ? this.data.campaigns?.find((one) => one.id === id) : undefined);
	readonly #brought = $derived(grouped(this.data.contacts, (one) => one.campaign));
	/** Lo vendido, venta por venta, con lo que hizo el CRM en cada una. */
	readonly sales = $derived(salesOf(this.data));
	#gotten(people: Contact[]) {
		const its = new Set(people.map((one) => one.id));
		return { people, open: people.flatMap((one) => this.dealsOf(one.id)).filter(isOpen), won: this.sales.filter((one) => its.has(one.contact)).reduce((sum, one) => sum + one.amount, 0) };
	}
	/** Lo que trajo una campaña, un anuncio o una publicación: quiénes llegaron, sus ventas en juego y lo que ya compraron. */
	broughtBy = (id: string) => this.#gotten(this.#brought.get(id) ?? none);
	readonly #byAd = $derived(grouped(this.data.contacts, (one) => one.ad));
	broughtByAd = (id: string) => this.#gotten(this.#byAd.get(id) ?? none);
	readonly #byPost = $derived(grouped(this.data.contacts, (one) => one.post));
	broughtByPost = (id: string) => this.#gotten(this.#byPost.get(id) ?? none);
	/** Por dónde llegó alguien, si se sabe: el nombre de la campaña, el anuncio o la publicación. */
	originOf(contact?: Contact): string | undefined {
		if (!contact) return;
		const post = this.post(contact.post);
		return this.campaign(contact.campaign)?.name ?? this.ad(contact.ad)?.name ?? (post && `${outletOf(post.outlet).label}: ${this.product(post.product)?.name ?? post.text}`);
	}

	ad = (id?: string) => (id ? this.data.ads?.find((one) => one.id === id) : undefined);
	/** Los anuncios: los encendidos, primero. */
	readonly ads = $derived([...(this.data.ads ?? [])].sort((a, b) => Number(b.on) - Number(a.on) || b.spent - a.spent));
	adAccount = (site: AdSite) => this.data.adAccounts?.find((one) => one.site === site);
	/** Lo que gastan al día los anuncios encendidos de un sitio. */
	dailyOf = (site: AdSite) => (this.data.ads ?? []).filter((one) => one.site === site && one.on).reduce((sum, one) => sum + one.daily, 0);
	/** Si un cambio en un anuncio haría gastar más que el tope que puso la persona. Sin tope, cualquier subida lo pasa. */
	exceeds(id: string, change: Partial<Pick<Ad, 'on' | 'daily'>>): boolean {
		const ad = this.ad(id);
		if (!ad) return false;
		const now = ad.on ? ad.daily : 0;
		const next = (change.on ?? ad.on) ? (change.daily ?? ad.daily) : 0;
		return next > now && this.dailyOf(ad.site) - now + next > (this.adAccount(ad.site)?.cap ?? 0);
	}
	/** Le encarga al bot que lleva esa cuenta un cambio en un anuncio. En la ficha se ve cuando él lo confirma. */
	#retune(id: string, change: Partial<Pick<Ad, 'on' | 'daily'>>) {
		const ad = this.ad(id);
		const bot = ad && this.adAccount(ad.site)?.bot;
		if (!ad) return;
		ad.trouble = bot ? undefined : 'Ningún bot lleva esta cuenta';
		if (!bot) return;
		const had = this.data.chores?.find((one) => one.does === 'anuncio' && one.ad === id && !one.since);
		if (had?.does === 'anuncio') Object.assign(had.change, change);
		else this.#give({ bot, does: 'anuncio', ad: id, change }, 8000);
	}
	/** El cambio de un anuncio que aún no se ha hecho. */
	changing = (id: string) => this.data.chores?.find((one) => one.does === 'anuncio' && one.ad === id);
	/** Cambia un anuncio la persona. */
	tune(id: string, change: Partial<Pick<Ad, 'on' | 'daily'>>) {
		const ad = this.ad(id);
		if (!ad) return;
		this.#act(change.on === false ? `Pausaste «${ad.name}»` : change.on ? `Encendiste «${ad.name}»` : `«${ad.name}» gasta ${money(change.daily!)} al día`, () => this.#retune(id, change));
	}
	/** Abre un administrador de anuncios en el navegador de un bot. Solo lo lleva uno: dos subirían el gasto a la vez. */
	openAds(site: AdSite, bot: string, account: string) {
		const had = this.adAccount(site);
		if (had) Object.assign(had, { bot, account });
		else (this.data.adAccounts ??= []).push({ site, bot, account, inside: false });
		this.#give({ bot, does: 'leer', site });
	}
	/** Lo que un bot leyó en un administrador de anuncios. */
	tookAds(site: AdSite, got: Report) {
		const link = this.adAccount(site);
		if (!link) return;
		Object.assign(link, { seen: Date.now(), trouble: undefined, ...(got.account && { account: got.account }), ...(got.inside !== undefined && { inside: got.inside }) });
		if (got.inside === false || !got.ads) return;
		for (const one of got.ads) {
			const had = this.data.ads?.find((ad) => ad.site === site && plain(ad.name) === plain(one.name));
			if (had) Object.assign(had, one);
			else (this.data.ads ??= []).push({ id: fresh(), site, ...one });
		}
	}
	closeAds(site: AdSite) {
		this.#act(`Ya no se lleva ${siteOf(site).name}`, () => (this.data.adAccounts = (this.data.adAccounts ?? []).filter((one) => one.site !== site)));
	}
	/** Guarda una campaña, nueva o de las que hay. Su id. */
	launch(what: Omit<Campaign, 'id' | 'room'>, id?: string): string {
		this.data.campaigns ??= [];
		const had = this.campaign(id);
		if (had) Object.assign(had, what);
		else this.data.campaigns.unshift({ ...what, id: (id = fresh()) });
		return id!;
	}
	/** Quita una campaña. Lo publicado y lo que trajo se quedan; lo que faltaba por salir, no. */
	withdraw(id: string) {
		const one = this.campaign(id);
		if (!one) return;
		this.#act(`Se eliminó «${one.name}»`, () => {
			this.data.campaigns = this.data.campaigns!.filter((other) => other.id !== id);
			this.data.posts = (this.data.posts ?? []).filter((post) => post.campaign !== id || post.done);
			for (const who of this.data.contacts) if (who.campaign === id) who.campaign = undefined;
			for (const ad of this.data.ads ?? []) if (ad.campaign === id) ad.campaign = undefined;
		});
	}
	/** El grupo en que se habla de una campaña: quien la lleva, con los de ventas. Se hace la primera vez. Su id. */
	huddle(id: string): string | undefined {
		const one = this.campaign(id);
		if (!one) return;
		if (one.room && this.data.rooms?.some((room) => room.id === one.room)) return one.room;
		const bots = this.data.bots.filter((bot) => bot.id === one.owner || areaOf(bot) === 'marketing' || areaOf(bot) === 'ventas').map((bot) => bot.id);
		if (bots.length) one.room = this.gather(one.name, bots);
		return one.room;
	}
	post = (id?: string) => this.data.posts?.find((one) => one.id === id);
	/** Programa una publicación, o cambia la que se dice. */
	publish(what: Pick<Post, 'campaign' | 'product' | 'outlet' | 'text' | 'photo' | 'at'>, id?: string) {
		const had = this.post(id);
		if (had) Object.assign(had, what);
		else (this.data.posts ??= []).push({ ...what, id: fresh(), by: 'yo' });
	}
	unpublish(id: string) {
		if (this.post(id)) this.#act('Se eliminó la publicación', () => (this.data.posts = this.data.posts!.filter((one) => one.id !== id)));
	}

	/** El catálogo. Lo comparten todos los bots del negocio. */
	readonly #products = $derived(new Map((this.data.products ?? []).map((one) => [one.id, one])));
	product = (id?: string | null) => (id ? this.#products.get(id) : undefined);
	readonly groups = $derived([...new Set((this.data.products ?? []).map((one) => one.group).filter(Boolean))]);
	/** Guarda un producto, nuevo o de los que hay. */
	stockUp(what: Omit<Product, 'id' | 'changed'>, id?: string) {
		this.data.products ??= [];
		const had = this.product(id);
		const changed = { by: 'yo', at: Date.now() };
		if (had) Object.assign(had, what, { stock: what.stock, changed });
		else this.data.products.unshift({ ...what, id: fresh(), changed });
	}
	discard(id: string) {
		const one = this.product(id);
		if (!one) return;
		this.#act(`Se eliminó «${one.name}» del catálogo`, () => {
			this.data.products = this.data.products!.filter((other) => other.id !== id);
			this.data.proposals = this.data.proposals.filter((other) => !(other.does === 'catalogo' && other.product === id));
		});
	}
	/** El producto del que se habla en un texto: el que más palabras de su nombre tiene en él. */
	named = (text: string): Product | undefined => {
		const said = new Set(plain(text).split(/[^\p{L}\p{N}]+/u).map((word) => word.replace(/e?s$/, '')));
		const scored = (this.data.products ?? [])
			.filter((one) => !one.hidden)
			.map((one) => ({ one, hits: plain(one.name).split(/\s+/).filter((word) => word.length > 3 && said.has(word.replace(/e?s$/, ''))).length }))
			.sort((a, b) => b.hits - a.hits);
		return scored[0]?.hits ? scored[0].one : undefined;
	};
	/** Cómo se le cuenta un producto a alguien. */
	pitch = (one: Product) => `${one.name}: ${money(one.price)}. ${!this.trade.stock ? (one.minutes ? `Dura ${one.minutes} minutos.` : '') : one.stock === undefined ? 'Se hace por encargo.' : one.stock ? `Hay ${one.stock} en existencia.` : 'Ahora está agotado.'} ${one.about}`.trim();

	/** Los pedidos, el último primero. */
	/** Con qué se compara lo que se vende (results.ts). */
	compare(what: Results) {
		this.data.results = what;
	}
	/** Cómo se dice y cómo se ve lo que vende este negocio. */
	readonly trade = $derived(tradeOf(this.data.business?.kind));
	/** Si lo que vende tiene fotos: si no, no se le guarda sitio. */
	readonly pictured = $derived(this.trade.stock || !!this.data.products?.some((one) => one.photos.length));
	/** Las palabras de un pedido: las del negocio, o las de una reserva. */
	sayOf = (one?: Pick<Order, 'seats'>) => (one?.seats ? table : this.trade.order);
	/** Cómo se llama el paso en que está. */
	stepOf = (one: Pick<Order, 'seats' | 'step'>, step: Step = one.step) => this.sayOf(one).steps[step] ?? steps.find((other) => other.value === step)!.label;
	titleOf = (one: Pick<Order, 'seats' | 'number'>) => {
		const { one: word } = this.sayOf(one);
		return `${word[0].toUpperCase()}${word.slice(1)} ${one.number}`;
	};
	/** Si falta que la paguen: ni una prueba, ni una cita que aún no llega, ni una mesa sin nada pedido. */
	owes = (one: Order) => !one.paid && one.step !== 'cancelado' && one.items.length > 0 && !(this.trade.value === 'citas' && one.step !== 'entregado') && !(this.trade.value === 'suscripcion' && one.step === 'nuevo');
	/** Cómo va el pago, dicho en corto. */
	payOf = (one: Order) => (one.paid ? 'Pagado' : this.owes(one) ? 'Por cobrar' : this.trade.value === 'suscripcion' ? 'En prueba' : 'Paga al venir');
	/** Si aún está en curso. */
	going = (one: Order) => one.step !== 'entregado' && one.step !== 'cancelado';
	/** Una suscripción que se paga otro mes: cuenta como otra venta. */
	renew(id: string) {
		const one = this.order(id);
		if (!one) return;
		this.#act(`Se renovó la de ${this.contact(one.contact)?.name ?? 'este cliente'}`, () => {
			const next = new Date(Math.max(one.due ?? 0, Date.now() - 31 * 86_400_000));
			next.setMonth(next.getMonth() + 1);
			Object.assign(one, { due: next.getTime(), paid: true, renewed: [...(one.renewed ?? []), Date.now()] });
		});
	}
	/** Otra cita que se cruza con esta: el mismo que atiende, a la misma hora. */
	clash(what: Pick<Order, 'items' | 'due' | 'with'>, id?: string): Order | undefined {
		if (!what.due || !what.with) return;
		const long = (items: Item[]) => Math.max(15, items.reduce((sum, one) => sum + (this.product(one.product)?.minutes ?? 30) * one.many, 0)) * 60_000;
		const until = what.due + long(what.items);
		return this.data.orders?.find((one) => one.id !== id && this.going(one) && one.with === what.with && one.due && one.due < until && one.due + long(one.items) > what.due!);
	}
	readonly orders = $derived([...(this.data.orders ?? [])].sort((a, b) => b.at - a.at));
	readonly #ordersByContact = $derived(grouped(this.orders, (one) => one.contact));
	ordersOf = (contact: string): Order[] => this.#ordersByContact.get(contact) ?? none;
	order = (id?: string | null) => (id ? this.data.orders?.find((one) => one.id === id) : undefined);
	/** Quita del catálogo lo que se lleva un pedido, o lo devuelve. */
	#take(items: Item[], back = false) {
		for (const { product: id, many } of items) {
			const one = this.product(id);
			if (one?.stock !== undefined) one.stock = Math.max(0, one.stock + (back ? many : -many));
		}
	}
	#sell(what: Pick<Order, 'contact' | 'deal' | 'items' | 'due'> & Partial<Order>, by: Owner): string {
		const id = fresh();
		this.data.orders ??= [];
		const number = Math.max(1000, ...this.data.orders.map((one) => one.number)) + 1;
		this.data.orders.push({ step: 'nuevo', paid: false, ...what, id, number, at: Date.now(), by });
		this.#take(what.items);
		if (what.deal) this.#log(what.deal, by, 'nota', `Se registró: ${this.titleOf({ number, seats: what.seats }).toLowerCase()}`);
		return id;
	}
	/** Registra un pedido, o cambia uno. Su id. */
	sell(what: Pick<Order, 'contact' | 'deal' | 'items' | 'due' | 'paid' | 'note'> & Partial<Pick<Order, 'with' | 'seats'>>, id?: string): string {
		const had = this.order(id);
		if (!had) return this.#sell(what, 'yo');
		if (had.step !== 'cancelado') {
			this.#take(had.items, true);
			this.#take(what.items);
		}
		Object.assign(had, what);
		return had.id;
	}
	carry(id: string, step: Step) {
		const one = this.order(id);
		if (!one || one.step === step) return;
		this.#act(`${this.titleOf(one)}: ${this.stepOf(one, step).toLowerCase()}`, () => {
			if (step === 'cancelado') this.#take(one.items, true);
			else if (one.step === 'cancelado') this.#take(one.items);
			one.step = step;
		});
	}
	unsell(id: string) {
		const one = this.order(id);
		if (!one) return;
		this.#act(`Se eliminó: ${this.titleOf(one).toLowerCase()}`, () => {
			if (one.step !== 'cancelado' && one.step !== 'entregado') this.#take(one.items, true);
			this.data.orders = this.data.orders!.filter((other) => other.id !== id);
		});
	}
	/** Si ese bot lleva el chat con ese contacto. */
	owns = (bot: string, contact?: string) => !!contact && this.talkOf(contact)?.who === bot;
	dismiss(id: string) {
		const one = this.data.proposals.find((one) => one.id === id);
		if (one) this.#act(`Descartaste lo de ${this.nameOf(one.bot)}`, () => {
			this.data.proposals = this.data.proposals.filter((other) => other.id !== id);
			// Quien solo era contacto por este mensaje deja de serlo.
			const who = one.does === 'mensaje' ? this.contact(one.contact) : undefined;
			if (who && Math.abs(who.since - one.at) < 2000 && !this.talkOf(who.id) && !this.dealsOf(who.id).length) this.data.contacts = this.data.contacts.filter((it) => it.id !== who.id);
		});
	}

	/** El bot que respondería a un contacto con el que aún no se habla: uno con su canal abierto, si no está a prueba. */
	#answering = (channel?: Channel) => this.data.bots.find((bot) => !bot.paused && bot.links?.some((one) => one.channel === channel && one.inside && one.on && !one.test));
	/** Por qué navegador va lo que se habla con un contacto: por el que entró; si no, por el de quien responde o el de otro que lo tenga. Nada, si su canal no va por ninguno. */
	wayOf = (contact: Contact): { bot: Bot; link: Link } | undefined => {
		const talk = this.talkOf(contact.id);
		const having = this.data.bots.flatMap((bot) => (bot.links ?? []).filter((one) => one.channel === contact.channel).map((link) => ({ bot, link })));
		return having.find((one) => one.bot.id === talk?.via) ?? having.find((one) => one.bot.id === talk?.who) ?? having.find((one) => one.link.inside) ?? having[0];
	};
	/** Si a un contacto no se le puede escribir desde aquí, porque ningún bot tiene abierto su canal. */
	cutOff = (contact: Contact) => isWeb(contact.channel) && !this.wayOf(contact)?.link.inside;

	/** Le encarga algo a un bot. `wait`, lo que se deja para arrepentirse. */
	#give(what: DistributiveOmit<Chore, 'id' | 'at'>, wait = 0) {
		(this.data.chores ??= []).push({ ...what, id: fresh(), at: Date.now() + wait } as Chore);
		// Lo envía otro equipo: que lo sepa ya, y no cuando toque guardar.
		if (what.does === 'enviar' && !this.sender) setTimeout(() => void this.settled(), 0);
	}
	/** Le encarga que lea un canal ya, o que mire si su sesión está abierta. */
	look(bot: string, channel: Web) {
		if (!this.data.chores?.some((one) => one.bot === bot && one.does === 'revisar' && one.channel === channel)) this.#give({ bot, does: 'revisar', channel });
	}
	/** Le encarga que lea las cuentas de anuncios de un sitio. */
	readAds(site: AdSite) {
		const link = this.adAccount(site);
		if (link && !this.data.chores?.some((one) => one.does === 'leer' && one.site === site)) this.#give({ bot: link.bot, does: 'leer', site });
	}
	/** Si algo se está mirando ahora, o va a mirarse. */
	looking = (bot: string, channel: Web | AdSite) => !!this.data.chores?.some((one) => one.bot === bot && (((one.does === 'revisar' || one.does === 'listar') && one.channel === channel) || (one.does === 'leer' && one.site === channel)));
	/** Si un bot lee un canal: con la sesión abierta, sin pausas, y sabiendo qué chats puede abrir. */
	/** Si Plus lleva también los chats con los clientes. Sin haberlo dicho, solo donde ya se leía alguna cuenta. */
	get chatting(): boolean {
		return this.data.chats ?? this.data.bots.some((bot) => bot.links?.some((link) => link.inside && !!link.reads));
	}
	reads = (id: string, channel: Web): boolean => {
		if (!this.chatting) return false;
		const bot = this.data.bots.find((one) => one.id === id);
		const link = bot?.links?.find((one) => one.channel === channel);
		return !!link?.inside && !!link.reads && !bot!.paused && (link.reads.what !== 'elegidos' || !!link.reads.chats.length);
	};
	/** Dice qué chats puede abrir un bot en un canal, y empieza a leerlos. */
	reach(id: string, channel: Web, what: Reads['what'], chats: string[]) {
		const link = this.data.bots.find((one) => one.id === id)?.links?.find((one) => one.channel === channel);
		if (!link) return;
		if (link.reads?.what !== what || String(link.reads.chats) !== String(chats)) link.clean = false;
		link.reads = { what, chats, since: link.reads?.what === what ? link.reads.since : Date.now() };
		link.pending = undefined;
		link.skipped = undefined;
		if (link.quick) link.quick.seen = undefined;
		if (this.reads(id, channel)) this.look(id, channel);
	}
	/** Los nombres que se ven ahora en la lista de chats de cada canal. No se guardan ni se le dan a ningún bot. */
	around = new Map<Channel, string[]>();
	#person(channel: Channel, name: string): Contact {
		const had = this.data.contacts.find((one) => one.channel === channel && sameAs(name, one));
		if (had) return had;
		this.data.contacts.push({ id: fresh(), name, company: '', channel, phone: isNumber(name) ? name : '', email: '', since: Date.now() });
		return this.data.contacts.at(-1)!;
	}
	/** Empieza a hablar con quien escribió, desde lo que acaba de decir. Lo entero de lo nuevo llega al abrirse su chat. El contacto. */
	startWith(one: Pick<Unopened, 'bot' | 'channel' | 'name'>): string {
		const link = this.data.bots.find((bot) => bot.id === one.bot)?.links?.find((it) => it.channel === one.channel);
		const its = link?.skipped?.find((it) => it.name === one.name);
		const who = this.#person(one.channel, one.name).id;
		if (!this.talkOf(who)) {
			// Lo abrió la persona, y puede ser alguien suyo: contesta ella, menos si ya le dijo a ese bot que le contestara.
			const his = !!link?.on && link.only.some((name) => plain(name) === plain(one.name));
			this.data.talks.push({ contact: who, who: his ? one.bot : 'yo', via: one.bot, unread: 0, said: its?.said && its.unread ? [{ id: fresh(), at: its.at ?? Date.now(), by: 'cliente', text: its.said, glimpse: true }] : [] });
		}
		if (its) {
			Object.assign(its, { wanted: true, why: undefined });
			this.look(one.bot, one.channel);
		}
		return who;
	}
	/** Lo que falta por traer del chat de un contacto, si se está abriendo o no se pudo. */
	coming = (contact: Contact) => this.wayOf(contact)?.link.skipped?.find((one) => (one.wanted || one.why) && sameAs(one.name, contact));
	/** Al abrirlo resultó ser un grupo: no es un contacto. Si ya se le dijo algo, se queda. */
	notOne(channel: Channel, name: string) {
		const who = this.#having(channel, name);
		if (!who || this.talkOf(who.id)!.said.some((one) => !one.glimpse)) return;
		this.data.talks = this.data.talks.filter((one) => one.contact !== who.id);
		this.data.contacts = this.data.contacts.filter((one) => one.id !== who.id);
	}
	ignore(id: string, channel: Web, name: string) {
		const link = this.data.bots.find((one) => one.id === id)?.links?.find((one) => one.channel === channel);
		if (!link) return;
		this.#act(`${name} ya no se muestra`, () => {
			link.ignored = [...(link.ignored ?? []).filter((one) => one !== name), name].slice(-40);
			link.skipped = link.skipped?.filter((one) => one.name !== name);
		});
	}
	/** Vuelve al principio en un canal: el bot para, olvida lo que se le encargó y vuelve a preguntar qué abre. La sesión y lo registrado se quedan. */
	async afresh(id: string, channel: Web): Promise<void> {
		const link = this.data.bots.find((one) => one.id === id)?.links?.find((one) => one.channel === channel);
		if (!link) return;
		link.reads = link.pending = link.skipped = link.trouble = undefined;
		link.clean = false;
		if (link.quick) link.quick.seen = undefined;
		const its = (one: Chore) => one.bot === id && (one.does === 'revisar' || one.does === 'listar' || one.does === 'contestar') && one.channel === channel;
		if (this.data.chores?.some((one) => its(one) && one.since)) this.halt(id);
		this.data.chores = (this.data.chores ?? []).filter((one) => !its(one));
		try {
			await heart.afresh(id, desk);
			const now = this.data.bots.find((one) => one.id === id)?.links?.find((one) => one.channel === channel);
			if (now) now.clean = true;
		} catch (wrong) {
			this.wrong = `No se pudo limpiar su chat en botzcore: ${wrong instanceof Error ? wrong.message : 'inténtalo otra vez'}`;
		}
	}
	/** Le encarga la lista de lo pendiente en un canal, sin abrir ningún chat. */
	list(bot: string, channel: Web) {
		if (!this.listing(bot, channel)) this.#give({ bot, does: 'listar', channel });
	}
	listing = (bot: string, channel: Web) => !!this.data.chores?.some((one) => one.does === 'listar' && one.bot === bot && one.channel === channel);
	/** Le encarga lo que se habló en un chat antes de lo que se tiene aquí. */
	recall(contact: string) {
		const who = this.contact(contact);
		const way = who && this.wayOf(who);
		if (way?.link.inside && !this.recalling(contact)) this.#give({ bot: way.bot.id, does: 'historial', contact });
	}
	recalling = (contact: string) => !!this.data.chores?.some((one) => one.does === 'historial' && one.contact === contact);
	/** El historial que un bot trajo de un chat: va delante de lo que había. */
	recalled(contact: string, chat: ChatRead) {
		const talk = this.talkOf(contact);
		const who = this.contact(contact);
		if (!talk || !who) return;
		const has = new Set(talk.said.flatMap((one) => one.wa ?? []));
		const from = chat.heard.findIndex((one) => one.id && has.has(one.id));
		const news = before(talk.said, from < 0 ? chat.heard : chat.heard.slice(0, from));
		talk.said.unshift(...news.map((one): Said => ({ id: fresh(), ...(one.id && { wa: one.id }), at: one.at, by: one.from === 'cliente' ? 'cliente' : 'yo', ...(one.who && { from: one.who }), ...mediaOf(one) })));
		talk.older = !!news.length && !!chat.older;
		if (news[0]) who.since = Math.min(who.since, news[0].at);
		this.#touch(contact);
	}
	/** El sonido de una nota de voz de un cliente, que se queda en su chat hasta que la persona la quiere oír. */
	async listen(contact: Contact, one: Said): Promise<Blob> {
		const { channel } = contact;
		const seat = isWeb(channel) ? $state.snapshot(this.seatOf(channel)) : undefined;
		if (!isWeb(channel) || !seat || !one.wa) throw new Error(`Conecta ${channel} para oírla`);
		if (quick.taken.has(seat.profile)) throw new Error(`Tienes el control de ${channel}: devuélvelo para oírla`);
		return quick.listen(seat, channel, this.around.get(channel)?.find((name) => sameAs(name, contact)) ?? contact.name, one.wa);
	}
	/** Detiene lo que un bot está pensando o haciendo en su pantalla. */
	halt(id: string) {
		const now = this.#choreOf(id);
		if (!now || ours.includes(now.does)) return;
		void heart.stop(id, now.does === 'tarea' ? planned : desk);
	}
	/** Lo que está haciendo de lo que se le encargó, con sus palabras. Se puede detener. */
	working = (id: string): (Doing & { does: Chore['does']; since: number }) | undefined => {
		const one = this.#choreOf(id);
		return one && !ours.includes(one.does) && one.does !== 'contestar' ? { ...this.#wordsOf(one), does: one.does, since: one.since! } : undefined;
	};
	/** Lo que se está haciendo en una cuenta del negocio, en palabras. */
	busyIn = (account: Account): string | undefined => {
		const one = this.data.chores?.find((it) => {
			if (!it.since || !ours.includes(it.does)) return false;
			const channel = 'channel' in it ? it.channel : 'contact' in it ? this.contact(it.contact)?.channel : undefined;
			return isWeb(channel) && accountOf(channel) === account;
		});
		return one && this.#wordsOf(one).words;
	};
	/** Dónde está abierta la cuenta por la que va un canal, si se entró. */
	seatOf(channel: Web): Seat | undefined {
		const account = accountOf(channel);
		return account === 'WhatsApp' ? this.data.seat : this.data.seats?.[account];
	}
	/** Si ya se entró en la cuenta de un canal, por este bot o por otro. */
	entered = (channel: Web) => !!this.seatOf(channel) && this.data.bots.some((bot) => bot.links?.some((one) => one.inside && accountOf(one.channel) === accountOf(channel)));
	/** Un canal nuevo de un bot, ya dentro de su cuenta. Queda a prueba: todavía no responde a nadie. La cuenta es del negocio: los demás canales que van con ella, de cualquier bot, vuelven a funcionar. */
	link(id: string, channel: Web, seat: Seat) {
		const account = accountOf(channel);
		if (account === 'WhatsApp') this.data.seat = { ...seat };
		else this.data.seats = { ...this.data.seats, [account]: { ...seat } };
		const bot = this.data.bots.find((one) => one.id === id);
		if (bot && !bot.links?.some((one) => one.channel === channel)) bot.links = [...(bot.links ?? []), { channel, account: '', inside: false, on: true, test: true, only: [], alone: false, owned: true }];
		for (const one of this.data.bots) for (const its of one.links ?? []) if (accountOf(its.channel) === account) {
			Object.assign(its, { inside: true, trouble: undefined, quick: { on: true, seen: its.quick?.seen } });
			if (this.reads(one.id, its.channel)) this.look(one.id, its.channel);
		}
	}
	/** Sale de la cuenta de un canal, para todos los bots. */
	leaveAccount(channel: Web) {
		const account = accountOf(channel);
		for (const bot of this.data.bots) for (const link of bot.links ?? []) if (accountOf(link.channel) === account) Object.assign(link, { inside: false, trouble: undefined, pending: undefined, skipped: undefined, quick: undefined });
		if (account === 'WhatsApp') this.data.seat = undefined;
		else this.data.seats = { ...this.data.seats, [account]: undefined };
		const its = (one: Chore) => 'channel' in one && accountOf(one.channel) === account;
		this.data.chores = (this.data.chores ?? []).filter((one) => !its(one) || one.since);
	}
	/** Le encarga pensar qué se le contesta a quien acaba de escribir. Los que lleguen mientras espera van en el mismo encargo. */
	ponder(bot: string, channel: Web, contacts: string[]) {
		const waiting = this.data.chores?.find((one) => one.bot === bot && one.does === 'contestar' && one.channel === channel && !one.since);
		if (waiting?.does === 'contestar') waiting.contacts = [...new Set([...waiting.contacts, ...contacts])];
		else this.#give({ bot, does: 'contestar', channel, contacts }, 4000);
	}
	/** Deja de llevar un canal. La cuenta del negocio sigue abierta, y lo que se habló se queda. */
	unlink(id: string, channel: Web) {
		const bot = this.data.bots.find((one) => one.id === id);
		if (bot) this.#act(`${bot.name} ya no lleva ${channel}`, () => (bot.links = (bot.links ?? []).filter((one) => one.channel !== channel)));
	}
	/** Lo que se leyó en un chat de un canal: se registra lo que faltaba, con el contacto creado si es nuevo. */
	/** Da el contacto, si dijo algo nuevo y espera respuesta. */
	hear(id: string, channel: Web, chat: ChatRead): string | undefined {
		const link = this.data.bots.find((one) => one.id === id)?.links?.find((one) => one.channel === channel);
		const digits = chat.phone.replace(/\D/g, '').slice(-10);
		let who = this.data.contacts.find((one) => one.channel === channel && ((digits.length > 6 && one.phone.replace(/\D/g, '').slice(-10) === digits) || plain(one.name) === plain(chat.name)));
		// El mismo chat, que ahora se llama de otra manera: sus mensajes dicen de quién es.
		const known = knownBy(this.data, { name: who?.name ?? chat.name, phone: who?.phone || chat.phone, channel }, new Set(chat.ids));
		if (known && who) this.#join(...((known.since <= who.since ? [who.id, known.id] : [known.id, who.id]) as [string, string]));
		else if (known && isNumber(known.name)) {
			known.phone ||= known.name;
			known.name = chat.name;
		}
		if (known) who = this.contact(known.id);
		const chosen = !!link?.only.some((name) => plain(name) === plain(chat.name));
		// De quién es, si es nuevo. Después manda quién lo lleva.
		const mine = !chat.group && !!link?.on && (!link.test || chosen);
		if (!who) {
			if (!chat.heard.length) return;
			const id = fresh();
			this.data.contacts.push({ id, name: chat.name, company: '', channel, phone: chat.phone, email: '', since: chat.heard[0].at });
			who = this.data.contacts.at(-1)!;
			// Quien escribe por Marketplace lo hace desde una publicación: la última que salió.
			if (channel === 'Marketplace') who.post = (this.data.posts ?? []).filter((one) => one.outlet === 'Marketplace' && one.done).sort((a, b) => b.at - a.at)[0]?.id;
		}
		if (!this.talkOf(who.id)) this.data.talks.push({ contact: who.id, who: mine ? id : 'yo', unread: 0, said: [] });
		if (chat.group) who.group ??= { asks: [] };
		const talk = this.talkOf(who.id)!;
		// Por dónde entró: quien solo lo piensa no lo lee.
		if (chat.heard.length || !talk.via) talk.via = id;
		if (chat.heard.length && talk.said.some((one) => one.glimpse)) {
			talk.said = talk.said.filter((one) => !one.glimpse);
			// Si ya se le contestó con lo que se veía en la lista, lo que él dijo va antes que esa respuesta.
			const first = talk.said[0];
			const met = first ? untold(talk.said, chat.heard).met[0]?.[1] : undefined;
			const nth = first ? chat.heard.findIndex((one) => one.id !== undefined && one.id === (first.wa ?? met)) : -1;
			const mine = first && nth < 0 ? chat.heard.findIndex((one) => one.from !== 'cliente' && one.text === first.text) : nth;
			const early = first ? (mine < 0 ? chat.heard.filter((one) => one.from === 'cliente' && one.at < first.at) : chat.heard.slice(0, mine)) : [];
			talk.said.unshift(...early.map((one, at) => ({ id: fresh(), at: Math.min(one.at, first!.at - early.length + at), ...(one.id && { wa: one.id }), by: one.from === 'cliente' ? ('cliente' as const) : ('yo' as const), ...(one.who && { from: one.who }), ...mediaOf(one) })));
		}
		talk.older ??= chat.older;
		const last = talk.said.at(-1)?.at ?? 0;
		const { news, met } = untold(talk.said, chat.heard);
		for (const [had, wa] of met) talk.said.find((one) => one.id === had)!.wa = wa;
		if (met.length) this.#touch(who.id);
		for (const [nth, one] of news.entries()) talk.said.push({ id: fresh(), at: Math.max(one.at, last + nth + 1), ...(one.id && { wa: one.id }), by: one.from === 'cliente' ? 'cliente' : 'yo', ...(one.who && { from: one.who }), ...mediaOf(one) });
		const tail = news.length - 1 - news.findLastIndex((one) => one.from !== 'cliente');
		if (news.length) talk.unread = tail === news.length ? talk.unread + tail : tail;
		if (who.group) {
			// En un grupo se habla mucho: aquí se queda lo último.
			if (talk.said.length > 200) talk.said = talk.said.slice(-200);
			// No es un cliente: nadie le contesta ni le mide la paciencia. Si contestaron a lo que preguntó un bot, él sigue con su cliente.
			if (news.some((one) => one.from === 'cliente'))
				for (const one of this.data.asked ?? []) {
					const about = one.group === who.id && one.contact ? this.contact(one.contact) : undefined;
					if (about && isWeb(about.channel) && this.#after(one).length && Date.now() - one.at < 3 * 86_400_000) this.ponder(one.bot, about.channel, [about.id]);
				}
			return;
		}
		const waits = news.length && talk.said.at(-1)?.by === 'cliente' ? who.id : undefined;
		if ((news.length || !chat.heard.length) && chat.level !== undefined) who.mood = { level: chat.level, why: chat.why ?? '', by: id, at: Date.now() };
		else if (news.length) this.#feel(who.id, id);
		if (!chat.reply || link?.on === false || talk.who !== id || this.bot(id)?.paused || (talk.said.at(-1)?.by !== 'cliente' && !chat.settled)) return waits;
		if (chat.settled) this.data.asked = this.data.asked?.filter((one) => !(one.bot === id && one.contact === who.id));
		if (link?.alone) this.#say(who.id, id, chat.reply);
		else {
			// Si escribió otra vez antes de aprobarle lo anterior, vale la respuesta de ahora.
			this.data.proposals = this.data.proposals.filter((one) => !(one.does === 'mensaje' && one.bot === id && one.contact === who.id));
			this.data.proposals.push({ id: fresh(), bot: id, contact: who.id, at: Date.now(), said: chat.settled ? `Contestaron en ${chat.settled} y preparé esta respuesta para ${firstOf(who.name)}.` : `${firstOf(who.name)} escribió por ${channel} y preparé esta respuesta.`, does: 'mensaje', draft: chat.reply });
		}
		return waits;
	}
	/** Lo que un bot pide, con los nombres que él conoce, hecho una propuesta. Qué fue de ella, o por qué no se entiende. */
	wish(bot: string, one: Wish): Permit | 'perdida' {
		let contact = one.who ? nameIn(this.people, one.who) : undefined;
		// Escribirle a alguien que aún no está en el CRM: se busca entre los chats que se ven. Queda como contacto si se aprueba.
		if (one.does === 'mensaje' && one.who && !contact) {
			const near = [...this.around].flatMap(([channel, names]) => names.map((name) => ({ channel, name })));
			const its = nameIn([...this.unopened.filter((it) => !it.group), ...near], one.who);
			if (its) contact = this.#person(its.channel, its.name);
		}
		if (one.who && !contact && one.does !== 'tarea') return 'perdida';
		const deal = contact && this.dealsOf(contact.id).find(isOpen);
		const base = { id: fresh(), bot, at: Date.now(), said: one.by || 'Me pareció que hacía falta.', ...(contact && { contact: contact.id }), ...(deal && { deal: deal.id }) };
		if (one.does === 'tomar') return this.owns(bot, contact!.id) || this.draftFor(contact!.id) ? 'perdida' : this.offer({ ...base, does: 'tomar' });
		// Lo que quiere decir vale más que pedir el chat sin decir nada.
		if (one.does === 'mensaje') this.data.proposals = this.data.proposals.filter((it) => !(it.does === 'tomar' && it.contact === contact!.id));
		if (one.does === 'consulta') {
			const group = nameIn(this.groupsFor(bot), one.group);
			const twice = [...(this.data.asked ?? []).filter((it) => it.contact && !this.#after(it).length && Date.now() - it.at < 86_400_000), ...this.data.proposals.filter((it) => it.does === 'consulta')].some((it) => it.bot === bot && it.group === group?.id && it.contact === contact?.id);
			return !group || twice ? 'perdida' : this.offer({ ...base, does: 'consulta', group: group.id, draft: one.text });
		}
		if (one.does === 'mensaje') return this.data.proposals.some((it) => it.does === 'mensaje' && it.contact === contact!.id) ? 'perdida' : this.offer({ ...base, does: 'mensaje', draft: one.text });
		if (one.does === 'mover') return deal?.stage === one.to ? 'perdida' : this.offer({ ...base, does: 'mover', to: one.to });
		if (one.does === 'tarea') return this.offer({ ...base, does: 'tarea', task: one.text, due: one.due });
		if (one.does === 'pedido') {
			const items = one.items.map((it): Item => {
				const product = nameIn(this.data.products ?? [], it.name);
				return { ...(product && { product: product.id }), name: product?.name ?? it.name, price: product?.price ?? it.price ?? 0, many: it.many };
			});
			return this.offer({ ...base, does: 'pedido', items, due: one.due, with: one.with, seats: one.seats });
		}
		if (one.does === 'catalogo') {
			const product = nameIn(this.data.products ?? [], one.product);
			return product ? this.offer({ ...base, does: 'catalogo', product: product.id, change: one.change }) : 'perdida';
		}
		if (one.does === 'negocio') {
			const fact = (this.data.business?.facts ?? []).find((it) => plain(it.title) === plain(one.fact));
			return this.offer({ ...base, does: 'negocio', fact: fact?.id ?? one.fact, text: one.text });
		}
		if (one.does === 'publicar') {
			const product = one.product ? nameIn(this.data.products ?? [], one.product) : undefined;
			return this.offer({ ...base, does: 'publicar', post: { outlet: one.outlet, text: one.text, at: one.at, product: product?.id, photo: product?.photos[0] } });
		}
		if (one.does === 'anuncios') {
			const ad = nameIn(this.data.ads ?? [], one.ad);
			return ad ? this.offer({ ...base, does: 'anuncios', ad: ad.id, change: { ...(one.on !== undefined && { on: one.on }), ...(one.daily !== undefined && { daily: one.daily }) } }) : 'perdida';
		}
		return 'perdida';
	}
	/** Dónde se dejó el navegador de cada bot, en esta página. */
	screens = $state<Record<string, Screen>>({});
	/** El bot cuyo navegador se está mirando. */
	watched = $state<string>();
	/** Si la persona lleva ahora el navegador de un bot. */
	holds = (id: string) => (this.data.bots.find((one) => one.id === id)?.held ?? 0) > this.now;
	/** Lo último que un bot escribió por su navegador. */
	#latest(id: string) {
		let last: { contact: Contact; at: number } | undefined;
		for (const talk of this.data.talks) {
			const contact = this.contact(talk.contact);
			const at = talk.said.findLast((one) => one.by === id)?.at;
			if (contact && at && at > (last?.at ?? 0) && this.wayOf(contact)?.bot.id === id) last = { contact, at };
		}
		return last;
	}
	latestOf = (id: string) => this.#latest(id);
	/** Dónde está el navegador de un bot: donde se dejó o, si no se ha tocado, en el último chat en que escribió. */
	screenOf = (id: string): Screen | undefined => {
		const now = this.#choreOf(id);
		if (now && 'channel' in now) return { channel: now.channel };
		if (now && 'contact' in now) {
			const channel = this.contact(now.contact)?.channel;
			if (isWeb(channel)) return { channel, contact: now.contact };
		}
		if (this.screens[id]) return this.screens[id];
		const last = this.#latest(id);
		if (last && isWeb(last.contact.channel)) return { channel: last.contact.channel, contact: last.contact.id };
		const links = this.bot(id)?.links ?? [];
		const link = links.find((one) => one.inside) ?? links[0];
		return link && { channel: link.channel };
	};
	visit(id: string, channel: Web, contact?: string) {
		this.screens[id] = { channel, contact };
	}
	/** La persona toma el navegador de un bot, media hora como mucho, y lo devuelve: entonces él sigue con lo que tenía por hacer. */
	take(id: string, on = true) {
		const bot = this.data.bots.find((one) => one.id === id);
		if (bot) bot.held = on ? Date.now() + 30 * 60_000 : undefined;
	}
	/** Lo que hizo la persona y solo va saliendo: no es cosa del bot, aunque el canal lo lleve él. */
	#byHand = (one: Chore) => (one.does === 'enviar' ? this.talkOf(one.contact)?.said.findLast((it) => it.id === one.said)?.by === 'yo' : one.does === 'reaccionar');
	/** Lo que hace ahora. Lo que va por las cuentas del negocio cuenta solo si el bot no está con otra cosa. */
	#choreOf = (id: string) => this.data.chores?.find((one) => one.bot === id && one.since && !ours.includes(one.does)) ?? this.data.chores?.find((one) => one.bot === id && one.since && !this.#byHand(one));
	#wordsOf(one: Chore): Doing {
		const name = 'contact' in one ? firstOf(this.contact(one.contact)?.name ?? 'un cliente') : '';
		switch (one.does) {
			case 'enviar':
				return { mood: 'talking', words: `Escribiéndole a ${name}` };
			case 'reaccionar':
				return { mood: 'handling', words: `Reaccionando a ${name}` };
			case 'contestar':
				return { mood: 'thinking', words: one.contacts.length === 1 ? `Pensando qué decirle a ${firstOf(this.contact(one.contacts[0])?.name ?? 'un cliente')}` : 'Pensando qué contestar' };
			case 'revisar':
				return { mood: 'searching', words: `Leyendo ${one.channel}` };
			case 'listar':
				return { mood: 'searching', words: `Mirando los pendientes de ${one.channel}` };
			case 'historial':
				return { mood: 'recalling', words: `Trayendo lo que se habló con ${name}` };
			case 'publicar':
				return { mood: 'handling', words: 'Publicando' };
			case 'leer':
				return { mood: 'searching', words: `Leyendo ${siteOf(one.site).name}` };
			case 'anuncio':
				return { mood: 'handling', words: 'Cambiando un anuncio' };
			case 'tarea':
				return { mood: 'thinking', words: 'Haciendo una tarea programada' };
		}
	}
	/** El bot que está ahora con el chat de un contacto, y qué hace ahí. */
	busyWith = (contact: string): ({ id: string; name: string } & Doing) | undefined => {
		const one = this.data.chores?.find((it) => it.since && 'contact' in it && it.contact === contact && !this.#byHand(it));
		const bot = one && this.bot(one.bot);
		return bot && { id: bot.id, name: bot.name, ...this.#wordsOf(one) };
	};

	// Los bots son de botzcore: su nombre, su cara y sus reglas los guarda él, y se cambian igual desde Vendebot. Aquí se tiene además
	// a qué se dedica cada uno, sus canales y sus permisos.

	/** Cómo los contó botzcore la última vez: lo que aquí sea distinto es que lo cambió la persona, y se le dice. */
	#known = new Map<string, { name: string; look: string; rules: string }>();
	static #plainRules = (rules: string) => rules.split('\n').map((one) => one.trim()).filter((one) => one && !marked(one));
	/** Se pone al día con los bots que hay. */
	meetBots(told: BotTold[]) {
		for (const one of told) {
			const look = lookOf({ id: one.id, look: one.look ?? null });
			const now = { name: one.name, look: JSON.stringify(look), rules: Crm.#plainRules(one.rules).join('\n') };
			const had = this.data.bots.find((bot) => bot.id === one.id);
			const was = this.#known.get(one.id);
			if (!had) this.data.bots.push({ id: one.id, name: one.name, does: '', look, rules: Crm.#plainRules(one.rules), links: [], alone: [], ...this.#hired.get(one.id) });
			else {
				if (was?.name !== now.name) had.name = now.name;
				if (was?.look !== now.look) had.look = look;
				if (was?.rules !== now.rules) had.rules = Crm.#plainRules(one.rules);
			}
			this.#known.set(one.id, now);
		}
		for (const bot of [...this.data.bots]) if (!told.some((one) => one.id === bot.id)) this.#gone(bot);
	}
	/** Le cuenta a botzcore lo que se cambió aquí de sus bots. */
	async tellBots(): Promise<void> {
		for (const bot of this.data.bots) {
			const known = this.#known.get(bot.id);
			const told = heart.bots.find((one) => one.id === bot.id);
			if (!known || !told) continue;
			const look = JSON.stringify(bot.look);
			const rules = (bot.rules ?? []).join('\n');
			try {
				if (bot.name !== known.name) await heart.rename(bot.id, (known.name = bot.name));
				if (look !== known.look) await heart.look(bot.id, (known.look = look));
				if (rules !== known.rules) {
					known.rules = rules;
					await heart.rule(bot.id, [rules, ...told.rules.split('\n').filter(marked)].filter(Boolean).join('\n'));
				}
			} catch (wrong) {
				// Vuelve a como lo tiene botzcore.
				this.#known.delete(bot.id);
				this.meetBots(heart.bots);
				this.wrong = wrong instanceof Error ? wrong.message : 'botzcore no guardó el cambio.';
			}
		}
	}
	/** Algo que se quiso hacer y no se pudo, para decirlo. */
	wrong = $state('');
	/** Lo que se dijo de un bot al crearlo, hasta que botzcore lo cuente. */
	#hired = new Map<string, Pick<Bot, 'does' | 'area' | 'look'>>();
	/** Crea un bot en botzcore. Su id. */
	async hire(what: Pick<Bot, 'name' | 'does' | 'look' | 'area'>): Promise<string> {
		const id = await heart.create(what.name);
		const its = { does: what.does, area: what.area, look: what.look };
		this.#hired.set(id, its);
		const had = this.data.bots.find((one) => one.id === id);
		if (had) Object.assign(had, its);
		return id;
	}
	/** Elimina un bot de botzcore, con lo que se habló con él. No se deshace. */
	async fire(id: string): Promise<void> {
		const bot = this.data.bots.find((one) => one.id === id);
		if (!bot) return;
		await heart.remove(id);
		this.last = undefined;
		this.#gone(bot);
	}
	/** Un bot que ya no está: sus chats y sus ventas pasan a la persona, y lo que proponía se retira. */
	#gone(bot: Bot) {
		const { id } = bot;
		this.#known.delete(id);
		this.data.past = [...(this.data.past ?? []).filter((one) => one.id !== id), bot];
		this.data.bots = this.data.bots.filter((one) => one.id !== id);
		for (const talk of this.data.talks) if (talk.who === id) talk.who = 'yo';
		for (const deal of this.data.deals) if (deal.owner === id) deal.owner = 'yo';
		this.data.proposals = this.data.proposals.filter((one) => one.bot !== id);
		this.data.jobs = (this.data.jobs ?? []).filter((one) => one.bot !== id);
		for (const one of this.data.campaigns ?? []) if (one.owner === id) one.owner = 'yo';
		// Sus cuentas de anuncios se van con su navegador; los anuncios siguen donde están.
		this.data.adAccounts = (this.data.adAccounts ?? []).filter((one) => one.bot !== id);
		for (const one of this.data.chores ?? []) if (one.bot === id && one.does === 'enviar') this.#fail(one, 'El bot por el que salía ya no está');
		this.data.chores = (this.data.chores ?? []).filter((one) => one.bot !== id);
		// Sus chats a solas se van con él; de los grupos solo sale, y uno que se queda sin nadie se va también.
		this.data.rooms = (this.data.rooms ?? []).filter((one) => one.id !== id).map((one) => ({ ...one, bots: one.bots.filter((bot) => bot !== id) })).filter((one) => one.bots.length);
	}

	/** Las tareas programadas que aún tienen que hacerse, la que toca antes primero; y las que ya no, la última primero. */
	readonly planned = $derived((this.data.jobs ?? []).filter((one) => !one.done).sort((a, b) => Number(!!a.paused) - Number(!!b.paused) || a.at - b.at));
	readonly ended = $derived((this.data.jobs ?? []).filter((one) => one.done).sort((a, b) => (b.runs.at(-1)?.at ?? b.at) - (a.runs.at(-1)?.at ?? a.at)));
	/** La última que se hizo y de la que se pidió aviso. */
	ran = $state.raw<{ bot: string; task: string }>();
	job = (id?: string) => this.data.jobs?.find((one) => one.id === id);

	/** Programa una tarea, o cambia la que se dice: vuelve entonces a estar por hacerse. */
	plan(what: Pick<Job, 'bot' | 'task' | 'rhythm' | 'at' | 'minutes' | 'until' | 'contact' | 'notify'>, id?: string) {
		this.data.jobs ??= [];
		const had = this.job(id);
		if (had) Object.assign(had, { ...what, done: false, paused: false, missed: undefined });
		else this.data.jobs.push({ ...what, id: fresh(), runs: [] });
	}
	unplan(id: string) {
		if (this.job(id)) this.#act('Se eliminó la tarea programada', () => (this.data.jobs = this.data.jobs!.filter((one) => one.id !== id)));
	}
	hold(id: string, paused: boolean) {
		const job = this.job(id);
		if (!job) return;
		job.paused = paused;
		if (!paused && job.at <= Date.now()) this.forward(job);
	}
	/** Pasa una tarea a su próxima vez, o la da por terminada si no hay otra. */
	forward(job: Job) {
		const now = Date.now();
		if (job.rhythm === 'once') return void (job.done = true);
		const when = new Date(job.at);
		if (job.rhythm === 'interval') {
			const step = Math.max(job.minutes ?? 60, 15) * 60_000;
			when.setTime(job.at + Math.max(1, Math.floor((now - job.at) / step) + 1) * step);
		} else do when.setDate(when.getDate() + (job.rhythm === 'weekly' ? 7 : 1)); while (when.getTime() <= now);
		if (job.until && when.getTime() > job.until) job.done = true;
		else job.at = when.getTime();
	}
	/** Le encarga que la haga ahora, sin mover cuándo le toca. */
	run(id: string) {
		const job = this.job(id);
		if (job && !this.running(id)) this.#give({ bot: job.bot, does: 'tarea', job: id });
	}
	/** Si se está haciendo, o está a punto. */
	running = (id: string) => !!this.job(id)?.doing || !!this.data.chores?.some((one) => one.does === 'tarea' && one.job === id);
	/** Lo que dejó una tarea al hacerse: queda en el chat del bot. */
	ranJob(id: string, text: string, at = Date.now()) {
		const job = this.job(id);
		if (!job) return;
		job.runs = [...job.runs.slice(-19), { at, text }];
		job.missed = undefined;
		this.bring(job.bot, `${job.task}\n\n${text}`, at);
		if (job.notify) this.ran = { bot: job.bot, task: job.task };
	}
	/** Deja en el chat de un bot algo que dijo por su cuenta. */
	bring(bot: string, text: string, at = Date.now()) {
		const room = this.#room(bot);
		room.said.push({ id: fresh(), at, by: bot, text });
		room.unread = (room.unread ?? 0) + 1;
	}
	/** Encarga lo que ya toca: tareas programadas y publicaciones. Lo de hace más de tres horas, o de un bot en pausa, se deja pasar y se dice. */
	due() {
		const now = Date.now();
		for (const post of this.data.posts ?? []) {
			if (post.done || post.trouble || post.at > now || (post.campaign && this.campaign(post.campaign)?.phase !== 'marcha')) continue;
			if (this.data.chores?.some((one) => one.does === 'publicar' && one.post === post.id)) continue;
			const bot = this.#publisher(post);
			if (!bot) post.trouble = 'Ningún bot tiene cómo publicarla';
			else if (now - post.at > 12 * 3_600_000) post.trouble = 'El CRM estaba cerrado a su hora';
			else this.#give({ bot, does: 'publicar', post: post.id });
		}
		for (const job of this.data.jobs ?? []) {
			// Lo que está en la agenda de botzcore lo hace él a su hora.
			if (job.version || job.done || job.paused || job.at > now) continue;
			if (now - job.at > 3 * 3_600_000 || this.bot(job.bot)?.paused) job.missed = job.at;
			else this.run(job.id);
			this.forward(job);
		}
	}
	/** Quién publica algo: quien lo propuso, quien lleva su campaña, el que tiene esa red abierta, o uno de marketing. */
	#publisher(post: Post): string | undefined {
		const able = this.data.bots.filter((one) => !one.paused && this.can(one.id, 'publicar') !== 'no');
		const web = outletOf(post.outlet).mark;
		return (able.find((one) => one.id === post.by) ?? able.find((one) => one.id === this.campaign(post.campaign)?.owner) ?? able.find((one) => one.links?.some((link) => link.channel === web && link.inside)) ?? able.find((one) => areaOf(one) === 'marketing'))?.id;
	}
	/** Intenta otra vez una publicación que no salió, ahora. */
	republish(id: string) {
		const post = this.post(id);
		if (post) Object.assign(post, { trouble: undefined, at: Date.now() });
	}
	/** Da por hecho lo que hizo un bot, o dice por qué no se pudo. */
	settle(chore: Chore, out: { did: boolean; why?: string; unsure?: boolean }) {
		const left = !this.data.chores?.some((one) => one.id === chore.id);
		if (!out.did && !left && (chore.does === 'listar' || chore.does === 'historial')) this.wrong = `${chore.does === 'listar' ? 'No se pudo traer la lista' : 'No se pudo traer el historial'}: ${out.why ?? 'el bot no lo consiguió'}`;
		this.data.chores = (this.data.chores ?? []).filter((one) => one.id !== chore.id);
		if (chore.does === 'enviar') {
			const one = this.talkOf(chore.contact)?.said.findLast((it) => it.id === chore.said);
			if (out.did && one) Object.assign(one, { state: undefined, trouble: undefined });
			else if (!out.did) this.#fail(chore, out.why, out.unsure);
			this.#touch(chore.contact);
		}
		if (chore.does === 'reaccionar' && !out.did) this.wrong = `No se pudo reaccionar: ${out.why ?? 'la página no dejó'}`;
		if (chore.does === 'publicar') {
			const post = this.post(chore.post);
			if (post) Object.assign(post, out.did ? { done: true, trouble: undefined } : { trouble: out.unsure ? 'No se sabe si salió: míralo en la red' : (out.why ?? 'El bot no lo consiguió') });
		}
		if (chore.does === 'anuncio') {
			const ad = this.ad(chore.ad);
			if (ad) Object.assign(ad, out.did ? { ...chore.change, trouble: undefined } : { trouble: out.unsure ? 'No se sabe si se cambió: míralo en su página' : (out.why ?? 'El bot no lo consiguió') });
		}
	}
	/** Pone a lo que se le dijo a un cliente si ya le llegó o lo leyó. */
	arrive(contact: string, see: Parameters<typeof arrived>[1]) {
		const news = arrived(this.talkOf(contact)?.said ?? [], see);
		for (const [one, got] of news) one.got = got;
		if (news.length) this.#touch(contact);
	}
	#touch(contact: string) {
		const talk = this.talkOf(contact);
		if (talk) talk.touched = Math.max(Date.now(), (talk.touched ?? 0) + 1);
	}
	#fail(chore: Extract<Chore, { does: 'enviar' }>, why = 'El bot no lo consiguió', unsure = false) {
		const one = this.talkOf(chore.contact)?.said.findLast((it) => it.id === chore.said);
		if (one) Object.assign(one, { state: unsure ? 'duda' : 'fallo', trouble: why });
		this.#touch(chore.contact);
	}

	/** Las conversaciones del equipo: los grupos y, de cada bot, la suya, se haya empezado o no; la que se movió la última, primero. */
	readonly rooms = $derived.by((): Room[] => {
		const all = this.data.rooms ?? [];
		const alone = this.data.bots.filter((bot) => !all.some((one) => one.id === bot.id)).map((bot): Room => ({ id: bot.id, bots: [bot.id], said: [] }));
		return [...all, ...alone].sort((a, b) => (b.said.at(-1)?.at ?? 0) - (a.said.at(-1)?.at ?? 0));
	});
	/** Quién está contestando en una conversación del equipo, y en qué va: lee, repasa, consulta a otro, escribe. */
	typing = $state.raw<{ room: string; bot: string } & Doing>();
	/** Lo que hace ahora un bot, esté donde esté: contestando al equipo o en su navegador. Nada, si no hace nada. */
	/** Quién habla, o a quién se le habla, en la llamada que hay (ui/call.svelte.ts). */
	voicing = $state.raw<{ bots: string[] } & Doing>();
	doingOf = (id: string): Doing | undefined => {
		if (this.voicing?.bots.includes(id) && this.voicing.mood === 'conferring') return this.voicing;
		if (this.typing?.bot === id) return this.typing;
		if (this.voicing?.bots.includes(id)) return this.voicing;
		const one = this.#choreOf(id);
		return one && this.#wordsOf(one);
	};
	#room(id: string): Room {
		this.data.rooms ??= [];
		if (!this.data.rooms.some((one) => one.id === id)) this.data.rooms.push({ id, bots: [id], said: [] });
		return this.data.rooms.find((one) => one.id === id)!;
	}
	/** Cambia un grupo, o hace uno si no se dice cuál. Su id. */
	gather(name: string, bots: string[], id?: string): string {
		this.data.rooms ??= [];
		const had = this.data.rooms.find((one) => one.id === id);
		if (had) Object.assign(had, { name, bots });
		else this.data.rooms.push({ id: (id = fresh()), name, bots, said: [] });
		return id!;
	}
	/** Quita un grupo, o vacía la conversación con un bot. */
	leave(id: string) {
		const room = this.data.rooms?.find((one) => one.id === id);
		if (room) this.#act(room.name ? `Se eliminó «${room.name}»` : 'Se vació la conversación', () => (this.data.rooms = this.data.rooms!.filter((one) => one.id !== id)));
	}
	looked(id: string) {
		const room = this.data.rooms?.find((one) => one.id === id);
		if (room?.unread) room.unread = 0;
	}
	/** Cómo se llama en botzcore la conversación de cada bot en una del equipo. */
	#where = (room: Room) => (room.name ? `Grupo · ${room.name}`.slice(0, 80) : 'Equipo');
	/** Lo que alguien pregunta en una conversación a mitad de lo que hace: no sigue hasta que se le conteste. */
	askedIn = (id: string): { bot: string; id: string } | undefined => {
		const room = this.data.rooms?.find((one) => one.id === id);
		for (const bot of room?.bots ?? []) {
			const one = room && heart.askedIn(bot, this.#where(room));
			if (one) return { bot, id: one.id };
		}
	};
	/** Lo mismo, contado como lo que hace: para lo que se quedó esperando desde antes de abrir Plus. */
	asksIn = (room: string): ({ room: string; bot: string } & Doing) | undefined => {
		const open = this.askedIn(room);
		return open && { room, bot: open.bot, mood: 'waiting', words: 'Espera tu respuesta' };
	};
	/** Mira cómo está en botzcore una conversación que se abre: puede haber quedado una pregunta sin contestar, o haber llegado la respuesta con Plus cerrado. */
	wake(id: string) {
		const room = this.data.rooms?.find((one) => one.id === id);
		if (room) for (const bot of room.bots) void heart.peek(bot, this.#where(room)).then(() => this.#caught(id, bot), () => undefined);
	}
	/** Lo que un bot contestó, o está contestando, sin que nadie de aquí lo esperara: se deja en su sitio. */
	#caught(id: string, bot: string) {
		const room = this.data.rooms?.find((one) => one.id === id);
		const line = room?.said.at(-1);
		if (!room || this.typing || line?.by !== 'yo' || line.call) return;
		const where = this.#where(room);
		const last = heart.lately(bot, where);
		const answered = last && last.at > line.at - 3000 && !room.said.some((one) => one.id === last.id || (one.by === bot && one.text === shown(last.text)));
		if (answered || heart.talkOf(bot, where)?.replying !== undefined) void this.#replies(id, [bot], '', line.spoken, undefined, undefined, false, true);
		// Se cortó a medias, y nadie lo dijo: se dice, y se le puede volver a pedir.
		const lost = room.name ? undefined : heart.lost(bot, where);
		if (lost && Date.now() - line.at > 10_000) room.said.push({ id: `${lost.id}-x`, at: Date.now(), by: bot, text: `No pude contestar. ${lost.why ?? 'Se cortó antes de terminar.'}`, failed: line.id });
	}
	/** Deja en la conversación lo que preguntan los suyos, si aún no está. */
	heed(id: string) {
		const room = this.data.rooms?.find((one) => one.id === id);
		for (const bot of room?.bots ?? []) {
			const one = heart.askedIn(bot, this.#where(room!));
			if (!one || room!.said.some((line) => line.id === one.id)) continue;
			room!.said.push({ id: one.id, at: Date.now(), by: bot, text: shown(one.text), ...(one.choices && { choices: one.choices }) });
			room!.unread = (room!.unread ?? 0) + 1;
		}
	}
	/** Si alguien de ahí espera una respuesta, lo que hay que saber antes de pedirle otra cosa. */
	unheard = (id: string): string | undefined => {
		const open = this.askedIn(id);
		return open && `${this.nameOf(open.bot)} te preguntó algo y espera tu respuesta. Contéstale primero.`;
	};
	/** Le habla la persona al equipo. Contestan los que nombra; si no nombra a nadie, el del chat, o todos los del grupo. */
	ask(id: string, text: string, spoken = false, about?: About, media?: Media[]) {
		// Una nota de voz no se le puede dar como respuesta.
		if (media && this.unheard(id)) return void (this.wrong = 'Contéstale primero con palabras: la nota de voz, en el siguiente mensaje');
		const room = this.#room(id);
		const named = [...new Set(mentionsIn(text).map((one) => one.ref))].filter((one) => this.data.bots.some((bot) => bot.id === one));
		room.bots = [...new Set([...room.bots, ...named])];
		room.said.push({ id: fresh(), at: Date.now(), by: 'yo', text, ...(media?.length && { media }), ...(spoken && { spoken }), ...(about && { about }) });
		// Si uno preguntó algo y espera, lo que se le diga es la respuesta.
		const open = this.askedIn(id);
		if (open && text.trim() && !media) {
			const [room, bot, where] = [id, open.bot, this.#where(this.#room(id))];
			if (this.typing?.room === room) this.typing = { room, bot, mood: 'thinking', words: 'Pensando' };
			// Con la página recién abierta nadie esperaba lo que conteste: se le sigue desde aquí.
			else void this.#replies(id, [bot], '', spoken, undefined, undefined, false, true);
			return void heart.guide(bot, where, text.replace(/@\[([^\]]+)\]\([^)]*\)/g, '@$1').trim()).catch((error: Error) => (this.wrong = error.message));
		}
		void this.#replies(id, named.length ? named : room.name ? [...room.bots] : [id], text, spoken, about, media ? room.said.at(-1)!.id : undefined);
	}
	/** Algo que dice un bot en una llamada sin que se le pregunte: el saludo. */
	greet(id: string, bot: string, text: string) {
		this.#room(id).said.push({ id: fresh(), at: Date.now(), by: bot, text, spoken: true });
	}
	/** Le da su navegador al bot que lo pidió, y que siga con lo que estaba. Por qué no, si no se pudo. */
	async lend(id: string, line: string): Promise<string | undefined> {
		const one = this.data.rooms?.find((room) => room.id === id)?.said.findLast((it) => it.id === line);
		if (!one || one.by === 'yo') return;
		const now = await heart.power(one.by, true);
		if (typeof now !== 'string') return now.why;
		one.screen = undefined;
		this.#room(id).said.push({ id: fresh(), at: Date.now(), by: 'yo', text: 'Ya tienes tu navegador. Sigue con lo que te pedí.' });
		void this.#replies(id, [one.by], given);
	}
	tick = () => (this.now = Date.now());
	/** Deja dicho en la conversación que hubo una llamada, y cuánto duró. */
	called(id: string, seconds: number) {
		this.#room(id).said.push({ id: fresh(), at: Date.now(), by: 'yo', text: '', call: seconds });
	}
	/**
	 * Contestan por turnos: cada uno lee lo que dijeron los demás desde la última vez que habló. Si uno nombra a otro del grupo, a
	 * ese le toca después, y así se ponen de acuerdo entre ellos; hasta un tope, para que no sigan solos sin fin.
	 */
	/** Le vuelve a pedir que conteste a lo que no pudo. */
	again(id: string, line: string) {
		const room = this.data.rooms?.find((one) => one.id === id);
		const wrong = room?.said.find((one) => one.id === line);
		const to = room?.said.find((one) => one.id === wrong?.failed);
		if (!room || !wrong || !to || this.typing) return;
		room.said = room.said.filter((one) => one.id !== line);
		void this.#replies(id, [wrong.by], to.text, false, to.about, to.media && to.id, true);
	}
	/** `voiced` es lo que se dijo con una nota de voz: se les da a oír, y el primero que la oye la deja escrita. */
	async #replies(id: string, bots: string[], asked: string, spoken = false, about?: About, voiced?: string, again = false, follow = false) {
		const turns = [...bots];
		const to = this.data.rooms?.find((other) => other.id === id)?.said.findLast((line) => line.by === 'yo' && !line.call)?.id;
		const most = bots.length + 4;
		for (let at = 0; at < turns.length && at < most; at++) {
			const one = turns[at];
			const room = this.data.rooms?.find((other) => other.id === id);
			if (!room || !this.data.bots.some((bot) => bot.id === one)) continue;
			const where = this.#where(room);
			const told = heart.told(one, where);
			const before = told.length - 1 - told.findLastIndex((text) => text.includes('<como_usar_el_crm>'));
			// Lo que se dijo en el grupo desde la última vez que él habló.
			const from = room.said.findLastIndex((line) => line.by === one) + 1;
			const others = room.name ? room.said.slice(Math.max(from, room.said.length - 20)).filter((line) => line.text || line.media) : [];
			const note = voiced ? room.said.find((line) => line.id === voiced)?.media?.find((it) => it.kind === 'audio') : undefined;
			const text = [
				...(!told.length || before >= 12 || !told.some((text) => text.includes('<como_usar_el_crm>')) ? [guide] : []),
				`<crm>\n${brief(this.data, one)}\n</crm>`,
				...(about ? [`<cliente_del_que_se_habla>\n${aboutClient(this.data, about)}\n</cliente_del_que_se_habla>`] : []),
				...(room.name
					? [`Estás en el grupo «${room.name}» con ${new Intl.ListFormat('es').format(room.bots.filter((bot) => bot !== one).map((bot) => `@[${this.nameOf(bot)}](bot:${bot})`))} y la persona del negocio. Si necesitas algo de otro bot, nómbralo así. Si ya está todo dicho, contesta en una frase.`, `<grupo>\n${others.map((line) => `${line.by === 'yo' ? 'La persona' : this.nameOf(line.by)}: ${line.text || wordsOf(line) || '(nota de voz)'}`).join('\n')}\n</grupo>`]
					: [asked].filter(Boolean)),
				...(note ? [hearing(note.words)] : []),
				...(spoken ? ['Esto es una llamada: contesta en una o dos frases, para decirse en voz alta, sin listas ni símbolos.'] : [])
			].join('\n\n');
			this.typing = { room: id, bot: one, mood: 'thinking', words: 'Pensando' };
			const watching = setInterval(() => {
				if (heart.askedIn(one, where)) {
					this.heed(id);
					if (this.typing?.bot === one && this.typing.mood !== 'waiting') this.typing = { room: id, bot: one, mood: 'waiting', words: 'Espera tu respuesta' };
					return;
				}
				if (this.typing?.bot === one && heart.talkOf(one, where)?.replying && this.typing.mood !== 'talking') this.typing = { room: id, bot: one, mood: 'talking', words: 'Escribiendo' };
			}, 300);
			let said: string;
			let rule: string | undefined;
			let failed: string | undefined;
			let screen = false;
			let choices: Choices | undefined;
			/** Las señas que tiene en botzcore: si dos equipos lo recogen, es lo mismo. */
			let its: string | undefined;
			try {
				const file = note ? await fileOf(note.src, 'nota-de-voz') : undefined;
				if (note && !file && !note.words) throw new Error('Esa nota de voz está en el equipo desde el que la grabaste.');
				const answer = await heart.turn(one, where, text, { files: file ? [file] : [], again: again && !at, follow });
				// Si otro equipo lo estaba esperando, es él quien lo deja, con lo que proponga: se le da un momento.
				if (follow) {
					await new Promise((done) => setTimeout(done, 3000));
					const there = heart.lately(one, where)?.id;
					if (there && this.data.rooms?.find((other) => other.id === id)?.said.some((line) => line.id === there)) return;
				}
				screen = wantsScreen(answer);
				const got = report(answer);
				its = heart.lately(one, where)?.id;
				const spokenIn = got?.heard && voiced ? this.data.rooms?.find((other) => other.id === id) : undefined;
				const heard = spokenIn?.said.find((line) => line.id === voiced)?.media?.find((it) => it.kind === 'audio');
				if (spokenIn && heard && heard.words === undefined) {
					heard.words = got!.heard;
					// La transcripción se guarda incluso si la respuesta ya la dejó otra pestaña.
					spokenIn.said = spokenIn.said.slice();
				}
				const lost = (got?.wishes ?? []).filter((wish) => wish.does !== 'regla' && this.wish(one, wish) === 'perdida').length;
				const wanted = got?.wishes.find((wish) => wish.does === 'regla');
				rule = wanted?.does === 'regla' ? wanted.text : undefined;
				const asks = choicesIn(undressed(answer));
				choices = asks.choices;
				said = shown(asks.text) || (got?.wishes.length ? 'Te lo dejé propuesto en «Hoy».' : 'No tengo nada que añadir.');
				if (lost) said += `\n\n(${lost === 1 ? 'Una de sus propuestas no se pudo registrar' : `${lost} de sus propuestas no se pudieron registrar`}: nombra a alguien que no está en el CRM ni entre tus chats recientes, o algo que no existe o ya estaba.)`;
			} catch (wrong) {
				said = `No pude contestar. ${wrong instanceof Error ? wrong.message : ''}`.trim();
				if (!spoken && (wrong instanceof Unanswered || !(wrong instanceof Unsure))) failed = to;
			} finally {
				clearInterval(watching);
				this.typing = undefined;
			}
			const now = this.data.rooms?.find((other) => other.id === id);
			if (!now || (follow && failed)) return;
			// Si otra pestaña también lo esperaba, puede haberlo dejado ya.
			if (its && now.said.some((line) => line.id === its)) continue;
			now.said.push({ id: its ?? fresh(), at: Date.now(), by: one, text: said, ...(choices && { choices }), ...(spoken && { spoken }), ...(rule && { rule }), ...(screen && { screen }), ...(failed && { failed }) });
			now.unread = (now.unread ?? 0) + 1;
			if (now.name) for (const { ref } of mentionsIn(said)) if (ref !== one && now.bots.includes(ref) && !turns.slice(at + 1).includes(ref)) turns.push(ref);
		}
	}
	/** Si unos bots ya siguen una regla. */
	knows = (bots: string[], rule: string) => bots.every((id) => this.bot(id)?.rules?.includes(rule));
	/** Le da una regla a unos bots, a los que no la tengan. */
	teach(bots: string[], rule: string) {
		const who = this.data.bots.filter((one) => bots.includes(one.id) && !one.rules?.includes(rule));
		if (who.length) this.#act(`Nueva regla de ${who.map((one) => one.name).join(' y ')}`, () => who.forEach((one) => (one.rules = [...(one.rules ?? []), rule])));
	}

	/** Alguien de quien se sabe el nombre y el teléfono: el contacto que ya es, o uno nuevo. Su id. */
	meet(name: string, phone: string): string {
		const digits = phone.replace(/\D/g, '');
		const had = this.data.contacts.find((one) => digits && one.phone.replace(/\D/g, '') === digits);
		if (had) return had.id;
		const id = fresh();
		this.data.contacts.push({ id, name, company: '', channel: 'WhatsApp', phone, email: '', since: Date.now() });
		return id;
	}
	/** La conversación con un contacto, que empieza con lo primero que se dice o se decide de ella. */
	#talk(contact: string): Talk {
		if (!this.talkOf(contact)) this.data.talks.push({ contact, who: this.#answering(this.contact(contact)?.channel)?.id ?? 'yo', unread: 0, said: [] });
		return this.talkOf(contact)!;
	}
	/** Dice algo a un cliente. Por un canal que va en un navegador, sale cuando el bot que lo lleva lo envía. */
	#say(contact: string, by: Owner, text: string, to?: string, media?: Media[], wait = 8000): string {
		const talk = this.#talk(contact);
		const who = this.contact(contact);
		const id = fresh();
		const web = isWeb(who?.channel);
		const way = web && who ? this.wayOf(who) : undefined;
		const out = !web ? {} : way?.link.inside ? { state: 'saliendo' as const } : { state: 'fallo' as const, trouble: way ? `Falta entrar en ${who!.channel}` : `Ningún bot lleva ${who!.channel}` };
		talk.said.push({ id, at: Date.now(), by, text, ...(to && { to }), ...(media?.length && { media }), ...out });
		if (out.state === 'saliendo') this.#give({ bot: way!.bot.id, does: 'enviar', contact, said: id }, Math.min(wait, by === 'yo' ? 200 : 3000));
		return id;
	}
	/** Vuelve a enviar algo que no salió; o, si se vio que sí había salido, lo da por enviado. */
	resend(contact: string, id: string, did = false) {
		const who = this.contact(contact);
		const one = this.talkOf(contact)?.said.findLast((it) => it.id === id);
		if (!who || !one) return;
		const way = this.wayOf(who);
		if (did) Object.assign(one, { state: undefined, trouble: undefined });
		else if (!way) this.wrong = `Ningún bot lleva ${who.channel}. Conéctalo en Bots.`;
		else {
			Object.assign(one, { state: 'saliendo', trouble: undefined });
			// Si está en este equipo y no llegó al que envía, se lleva ahora.
			for (const it of one.media ?? []) if ('src' in it) void carry(it.src);
			this.#give({ bot: way.bot.id, does: 'enviar', contact, said: id });
		}
		this.#touch(contact);
	}
	/** Le escribe la persona: desde entonces responde ella, y el bot no habla por encima. */
	/** Reacciona a un mensaje, cambia la reacción o, si es la misma, la quita. */
	react(contact: string, id: string, emoji: string) {
		const talk = this.#talk(contact);
		const one = talk.said.findLast((said) => said.id === id);
		if (!one) return;
		const had = one.reactions?.find((it) => it.by !== 'cliente');
		const rest = one.reactions?.filter((it) => it.by === 'cliente') ?? [];
		const off = had?.emoji === emoji;
		one.reactions = off ? rest : [...rest, { by: 'yo', emoji }];
		this.#touch(contact);
		const who = this.contact(contact);
		const way = who && this.wayOf(who);
		if (!way?.link.inside) return;
		// Si cambia de idea antes de que salga, solo sale lo último.
		this.data.chores = (this.data.chores ?? []).filter((it) => !(it.does === 'reaccionar' && it.said === id && !it.since));
		this.#give({ bot: way.bot.id, does: 'reaccionar', contact, said: id, emoji, off }, 3000);
	}
	write(contact: string, text: string, to?: string, media?: Media[]) {
		const talk = this.#talk(contact);
		const bot = talk.who === 'yo' ? undefined : this.nameOf(talk.who);
		const send = () => {
			this.#say(contact, 'yo', text, to, media, bot ? 8000 : 500);
			talk.who = 'yo';
		};
		if (bot) this.#act(`Ahora respondes tú, y ${bot} no escribirá aquí`, send);
		else send();
	}
	answers(contact: string, who: Owner) {
		const talk = this.#talk(contact);
		if (talk.who === who) return;
		talk.who = who;
		this.#touch(contact);
		// Lo que otro tenía preparado para este chat ya no toca.
		this.data.proposals = this.data.proposals.filter((one) => !((one.does === 'mensaje' || one.does === 'tomar') && one.contact === contact && one.bot !== who));
		const channel = this.contact(contact)?.channel;
		// Si el cliente ya espera, quien lo toma empieza por contestarle.
		if (who !== 'yo' && isWeb(channel) && !this.bot(who)?.paused && talk.said.at(-1)?.by === 'cliente') this.ponder(who, channel, [contact]);
	}
	/** Si ese bot contesta por ese canal sin que se lo aprueben. */
	freely = (id: string, channel: Channel) => !!this.bot(id)?.links?.find((one) => one.channel === channel)?.alone;
	/** De quién son los chats nuevos de un canal: de la persona, o de un bot. */
	newOnes = (channel: Web): Owner => this.data.bots.find((bot) => bot.links?.some((one) => one.channel === channel && one.inside && one.on && !one.test))?.id ?? 'yo';
	giveNew(channel: Web, who: Owner) {
		for (const bot of this.data.bots) for (const link of bot.links ?? []) if (link.channel === channel) {
			link.test = bot.id !== who;
			if (bot.id === who) link.on = true;
		}
	}
	/** Lo que hace un bot con los chats que lleva: solo leerlos, preparar la respuesta para que se la aprueben, o contestar él. */
	mannerOf = (link: Link): 'lee' | 'prepara' | 'responde' => (!link.on ? 'lee' : link.alone ? 'responde' : 'prepara');
	manage(id: string, channel: Web, how: 'lee' | 'prepara' | 'responde') {
		const link = this.data.bots.find((one) => one.id === id)?.links?.find((one) => one.channel === channel);
		if (!link) return;
		Object.assign(link, { on: how !== 'lee', alone: how === 'responde' });
		if (link.on) return;
		// Quien solo lee no lleva ningún chat: los suyos vuelven a la persona.
		link.test = true;
		for (const talk of this.data.talks) if (talk.who === id && this.contact(talk.contact)?.channel === channel) this.answers(talk.contact, 'yo');
	}
	seen(contact: string) {
		const talk = this.talkOf(contact);
		if (talk?.unread) talk.unread = 0;
		if (talk?.marked) talk.marked = false;
	}
	/** La deja como no leída, para volver a ella. */
	mark(contact: string) {
		this.#talk(contact).marked = true;
	}
	favor(contact: string) {
		const talk = this.#talk(contact);
		talk.favorite = !talk.favorite;
	}
	/** Quita lo que se dijo, y la conversación queda; o la quita entera. El contacto y sus ventas no se tocan. */
	empty(contact: string) {
		this.#act('Se vació la conversación', () => (this.#talk(contact).said = []));
	}
	drop(contact: string) {
		this.#act('Se eliminó la conversación', () => (this.data.talks = this.data.talks.filter((one) => one.contact !== contact)));
	}
	/** Guarda en una venta algo que se dijo: como tarea para hoy, o como nota. */
	keep(as: 'tarea' | 'nota', id: string, text: string) {
		const deal = this.deal(id);
		if (!deal) return;
		this.#act(`${as === 'tarea' ? 'Tarea para hoy' : 'Nota'} en «${deal.title}»`, () => (as === 'tarea' ? this.addTask(id, text.slice(0, 140), new Date().setHours(17, 0, 0, 0)) : this.note(id, text)));
	}

	/** La da por hecha, o deja de darla. No hace falta deshacerlo aparte: se vuelve a tocar su casilla. */
	finish(id: string, done: boolean) {
		const task = this.data.tasks.find((one) => one.id === id);
		if (!task || task.done === done) return;
		this.last = undefined;
		task.done = done;
		task.doneAt = done ? Date.now() : undefined;
		if (!this.deal(task.deal)) return;
		const text = `Hecho: ${task.text}`;
		if (done) return this.#log(task.deal, 'yo', 'tarea', text);
		const at = this.data.events.findLastIndex((one) => one.deal === task.deal && one.kind === 'tarea' && one.text === text);
		if (at >= 0) this.data.events.splice(at, 1);
	}
	/** Pasa una tarea a otro día. */
	delay(id: string, to: number) {
		const task = this.data.tasks.find((one) => one.id === id);
		if (task) this.#act(`Tarea para ${daysTo(to) > 1 ? `el ${dueOn(to)}` : dueOn(to).toLowerCase()}`, () => (task.due = to));
	}
	/** La marca como urgente, o deja de marcarla. */
	press(id: string) {
		const task = this.data.tasks.find((one) => one.id === id);
		if (task) task.urgent = !task.urgent;
	}
	dropTask(id: string) {
		this.#act('Se eliminó la tarea', () => (this.data.tasks = this.data.tasks.filter((one) => one.id !== id)));
	}
	/** Sin venta (`deal` vacío), es una tarea suelta de la persona. */
	addTask(deal: string, text: string, due: number) {
		this.data.tasks.push({ id: fresh(), deal, text, due, done: false });
	}
	note(deal: string, text: string) {
		this.#log(deal, 'yo', 'nota', text);
	}

	/** Crea una venta, y a su cliente si es nuevo. Su id. */
	create(what: Pick<Deal, 'title' | 'amount' | 'stage' | 'owner'>, who: string | Pick<Contact, 'name' | 'company' | 'channel' | 'phone' | 'email'>): string {
		const now = Date.now();
		let contact = who;
		if (typeof contact !== 'string') {
			const id = fresh();
			this.data.contacts.push({ ...contact, id, since: now });
			contact = id;
		}
		const id = fresh();
		this.data.deals.push({ ...what, id, contact, since: now });
		this.#log(id, 'yo', 'creado', 'La creaste tú');
		return id;
	}
	edit(id: string, what: Pick<Deal, 'title' | 'amount'>) {
		const deal = this.deal(id);
		if (deal) Object.assign(deal, what);
	}
}

export const crm = new Crm();
