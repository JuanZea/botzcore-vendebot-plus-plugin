import { untrack } from 'svelte';
import { SvelteMap, SvelteSet } from 'svelte/reactivity';
import { heart, owing, type Chat, type Note, type Word } from '../shell/heart.svelte';
import { outbox } from '../shell/outbox.svelte';
import { factsIn, hintOf, plainOf, questionIn, sideOf, tight, type Fact } from './asking';
import { clipped, mentionsOf, partsAbout, subjectOf, tells, type Brief, type Mention, type Subject } from './context';
import { crm } from './crm.svelte';
import { clarified, isStale, limitOf, redated, timingOf, type Timing } from './dated';
import { gistIn, isShared, isVague, told, type Gist } from './front';
import { answersOf, cleared, clearingOf, explained, explainingOf, listed, listingOf, nameOf, recentOf, remembers } from './listing';
import { alike, citeOf, duesIn, latestIn, passedIn, settled, sidesOf, stepsOf, type Due } from './passed';
import { brief, daysTo, due, firstOf, moment, money } from './said';
import { outletOf, stageName, totalOf, type Proposal, type Task } from './types';

// Lo que espera a la persona, venga de donde venga, en una sola fila: lo que preguntan los bots en sus conversaciones de botzcore, lo que
// piden hacer aquí, lo que proponen recordar y las tareas propias. Lo que se resuelve sale de la fila al momento. A un bot no se le dice
// hasta pasados unos segundos, por si fue sin querer: detrás de su respuesta puede haber un cliente.

export type Side = 'yes' | 'no';
export type Pend = {
	id: string;
	kind: 'pregunta' | 'visto' | 'memoria' | 'tarea';
	bot?: string;
	at: number;
	/** Qué se decide, y lo de antes para entenderlo. */
	ask: string;
	lead: string;
	/** De qué va, si se preguntó junto a otras. */
	title?: string;
	/** La frase que la explica, si sola no se entiende. */
	hint?: string;
	/** Lo que se va a decir o a cambiar, si se decide sobre un texto. */
	quote?: string;
	/** Lo suelto que hace falta para decidir. */
	facts: Fact[];
	/** Si basta un gesto. Si no, hay que elegir o escribir. */
	binary: boolean;
	/** Lo que pasa con cada gesto; en una pregunta, lo que se le dice al bot. */
	yes: string;
	no: string;
	options: string[];
	/** Un ofrecimiento: si no se quiere, no se le contesta. */
	offer: boolean;
	/** El bot está parado hasta que se le conteste. */
	stopped: boolean;
	/** Corre prisa, según el bot. */
	urgent?: boolean;
	/** Si es para hoy o si ya pasó, y hasta cuándo servía contestarlo. */
	timing?: Timing;
	limit?: number;
	/** Tal como se dijo, si desde entonces cambió el día: es lo que se cita al contestar. */
	raw?: Pend;
	/** El caso, contado por el bot; lo que dijo de cada opción, y cuál recomienda. */
	brief?: Brief;
	details?: Record<string, string>;
	best?: string;
	/** Dónde lo preguntó, y tras qué mensaje. */
	place?: { due: string; from?: From; /** De dónde sale una que se dejó atrás. */ home?: Due['from'] } | { session: string; after: string } | { session: string; turn: string; question: string } | { room: string };
	proposal?: Proposal;
	note?: Note;
	task?: Task;
};
/** De qué mensaje sale una pregunta hecha junto a otras, y dónde se contesta. */
type From = { session: string; message: string; guide?: { turn: string; question: string } };
type Going = { pend: Pend; said: string; until: number; send: () => Promise<void> };

/** Cuánto se espera antes de decírselo a un bot, y desde cuándo una pregunta ya no cuenta. */
export const grace = 5000;
const stale = 7 * 86_400_000;
const written = 'vendebot-plus:respuestas';
/** Hasta dónde se repasó ya lo que dijo cada bot. */
const seenTo = 'vendebot-plus:repasado';
/** Por cuáles se preguntó ya qué son: si el bot no lo sabe, no se le insiste. */
const askedOf = 'vendebot-plus:aclarado';
/** Las que Plus usa para lo suyo no son conversaciones de la persona. */
const own = /^(Clientes|Programadas|Pendientes|Equipo\b.*|Grupo\b.*|Vendebot Plus\b.*)$/;

/** Lo ya leído de cada mensaje: mientras un bot escribe se vuelve a mirar todo con cada palabra, y esos no cambian. */
const read = new Map<string, ReturnType<typeof questionIn>>();
function asking(id: string, text: string) {
	if (!read.has(id)) {
		if (read.size > 300) read.clear();
		read.set(id, questionIn(text));
	}
	return read.get(id);
}
/** Lo que se ve de una pregunta por delante. El dato que ya está en la frase no se repite. */
function face(got: NonNullable<ReturnType<typeof questionIn>>): Pick<Pend, 'ask' | 'hint' | 'facts'> {
	const hint = hintOf(got.lead, got.ask);
	return { ask: tight(got.ask), hint, facts: factsIn(got.lead, `${hint} ${got.ask}`) };
}
/** Las de un mensaje que trae varias, cada una por su lado: con un Sí para todas no se sabría a cuál va. */
function several(bot: string, text: string, from: From, more: Pick<Pend, 'at' | 'stopped'>): Pend[] | undefined {
	return stepsOf(bot, text)?.map(({ id, title, ask, lead, options, multiple, details, best }) => {
		const sides = multiple ? undefined : sidesOf(options);
		return { id: `d:${id}`, kind: 'pregunta' as const, bot, ...more, title, ask, hint: title, lead, facts: factsIn(lead, ask), binary: !!sides, yes: sides?.yes ?? '', no: sides?.no ?? '', options, details, best, offer: false, place: { due: id, from } };
	});
}
/** Con qué nombre está en la fila lo que se guardó: la que se hizo sola conserva el que tenía mientras era lo último que se dijo. */
const markOf = (id: string) => (id.startsWith('m:') ? id : `d:${id}`);
/** Una de las guardadas, puesta en la fila. */
function keptAs(one: Due): Pend {
	const sides = sidesOf(one.options);
	return { id: markOf(one.id), kind: 'pregunta', bot: one.bot, at: one.at, title: one.title, ask: one.ask, hint: one.hint, lead: one.lead ?? '', facts: factsIn(one.lead ?? '', `${one.hint} ${one.ask}`), binary: !!sides || (!one.options.length && !one.open), yes: sides?.yes ?? 'Sí, adelante.', no: sides?.no ?? 'No, por ahora no.', options: one.options, offer: false, stopped: false, urgent: one.urgent, limit: one.limit, brief: one.brief, details: one.details, best: one.best, place: { due: one.id, home: one.from } };
}
/** Hasta cuándo sirve cada una, según lo que dice: no cambia, y se mira muchas veces. */
const limits = new Map<string, number | undefined>();
function limitIn(one: Pend): number | undefined {
	if (one.limit) return one.limit;
	const key = `${one.id} ${new Date(one.at).toDateString()}`;
	if (!limits.has(key)) {
		if (limits.size > 400) limits.clear();
		// El día puede estar en la pregunta o en la frase que la explica.
		limits.set(key, limitOf(one.ask, one.at) ?? limitOf(one.hint || (one.lead.split(/\n+/).at(-1) ?? ''), one.at, false));
	}
	return limits.get(key);
}
/** Una pregunta puesta al día: lo que era «mañana» y ya es hoy, y si se le pasó la fecha. */
function timely(one: Pend, now: number): Pend {
	// Lo que se va a decir a un cliente sale tal cual: no se cambia, se avisa.
	if (one.quote && one.proposal?.does === 'mensaje') return isStale(one.quote, one.at, now) ? { ...one, facts: [...one.facts, { kind: 'dia', text: `Escrito ${moment(one.at).split(',')[0]!.toLowerCase()}` }] } : one;
	if (one.kind !== 'pregunta') return one;
	const timing = timingOf(limitIn(one), now);
	const say = (text: string) => redated(text, one.at, now, true);
	const [ask, hint] = [say(one.ask), one.hint && say(one.hint)];
	const facts = one.facts.map((it) => (it.kind === 'dia' ? { ...it, text: say(it.text).replace(/^el /i, '').replace(/^\p{Ll}/u, (letter) => letter.toUpperCase()) } : it)).filter((it) => it.kind !== 'dia' || !`${hint} ${ask}`.toLowerCase().includes(it.text.toLowerCase()));
	const details = one.details && Object.fromEntries(Object.entries(one.details).map(([label, text]) => [say(label), say(text)]));
	const fresh = { ...one, ask, hint, facts, lead: redated(one.lead, one.at, now), options: one.options.map(say), yes: say(one.yes), no: say(one.no), details, best: one.best && say(one.best), timing };
	return ask === one.ask && hint === one.hint && fresh.options.join() === one.options.join() ? fresh : { ...fresh, raw: one };
}
/** Lo que se cita y lo que se guarda: lo que dijo el bot, no cómo se lee hoy. */
const rawOf = (one: Pend) => one.raw ?? one;
/** Lo que pide un bot hacer aquí, en dos o tres palabras, y lo que hay que ver antes de decir que sí. */
function gist(one: Proposal): Pick<Pend, 'ask' | 'quote' | 'facts'> {
	const who = firstOf(crm.aboutOf(one)?.name ?? 'un cliente');
	const day = (at?: number): Fact[] => (at ? [{ kind: 'dia', text: due(at) }] : []);
	switch (one.does) {
		case 'mensaje':
			return { ask: `Mensaje para ${who}`, quote: one.draft, facts: [] };
		case 'consulta':
			return { ask: `Preguntar en ${crm.contact(one.group)?.name ?? 'un grupo'}`, quote: one.draft, facts: [] };
		case 'tomar':
			return { ask: `Dejarle el chat de ${who}`, facts: [] };
		case 'mover':
			return { ask: `${who}, a ${stageName(one.to)}`, facts: [] };
		case 'pedido':
			return { ask: `${crm.sayOf(one).fresh} de ${who}`, quote: one.items.map((it) => `${it.many} × ${it.name}`).join('\n'), facts: [...(totalOf(one.items) ? [{ kind: 'dinero' as const, text: brief(totalOf(one.items)) }] : []), ...day(one.due)] };
		case 'catalogo': {
			const { price, stock, photos } = one.change;
			const name = crm.product(one.product)?.name ?? 'un producto';
			return { ask: price !== undefined ? `${name}, a ${money(price)}` : stock !== undefined ? `${name}: quedan ${stock}` : photos ? `Fotos nuevas de ${name}` : `Cambiar ${name}`, facts: [] };
		}
		case 'negocio':
			return { ask: crm.data.business?.facts.find((it) => it.id === one.fact)?.title ?? 'Información', quote: one.text, facts: [] };
		case 'publicar':
			return { ask: `Publicar en ${outletOf(one.post.outlet).label}`, quote: one.post.text, facts: [{ kind: 'dia', text: moment(one.post.at) }] };
		case 'anuncios': {
			const name = crm.ad(one.ad)?.name ?? 'un anuncio';
			return { ask: one.change.on === false ? `Pausar «${name}»` : one.change.on ? `Encender «${name}»` : `«${name}», a ${money(one.change.daily ?? 0)} al día`, facts: [] };
		}
		default:
			return { ask: one.task, facts: day(one.due) };
	}
}
const tomorrow = () => new Date(new Date().setDate(new Date().getDate() + 1)).setHours(17, 0, 0, 0);

class Pending {
	/** Lo resuelto que aún no se fue solo de donde estaba. */
	readonly #gone = new SvelteSet<string>();
	/** Lo que propone recordar cada bot. */
	readonly #notes = new SvelteMap<string, Note[]>();
	/** Lo que la persona diría, según botzcore, tras cada mensaje. */
	readonly #hints = new SvelteMap<string, string[]>();
	readonly #asking = new Set<string>();
	/** Lo último que se contestó, mientras se puede deshacer. */
	going = $state.raw<Going>();
	#timer?: ReturnType<typeof setTimeout>;
	/** Cómo se avisa de algo: lo dice App. */
	tell: (what: string) => void = () => {};

	/** Las conversaciones de la persona con un bot: su Home, y las que tiene abiertas en botzcore. */
	placesOf = (bot: string): string[] => [bot, ...heart.placesOf(bot).filter((one) => one.focus && !own.test(one.name ?? '')).slice(-3).map(({ id }) => id)];

	/** En cuáles está contestando alguno ahora. En un texto: cambia al empezar y al acabar, y no con cada palabra que escribe. */
	readonly #working: string = $derived(heart.bots.flatMap(({ id }) => this.placesOf(id).filter((session) => heart.chat(id, session)?.replying !== undefined)).join(' '));

	#questions(bot: string): Pend[] {
		const out: Pend[] = [];
		for (const session of this.placesOf(bot)) {
			const chat = heart.chat(bot, session);
			if (chat) out.push(...this.#asked(bot, session, chat));
		}
		return out;
	}
	#asked(bot: string, session: string, chat: Chat): Pend[] {
		const base = { kind: 'pregunta' as const, bot };
		const working = this.#working.includes(session);
		const now = working ? chat.report?.dialogue : undefined;
		const open = now && !now.closed ? now.entries.find((one) => one.prompt && one.answer === null) : undefined;
		if (open) {
			const guide = { turn: now!.turn, question: open.id };
			const all = several(bot, open.prompt!, { session, message: open.id, guide }, { at: Date.now(), stopped: true });
			if (all) return all;
			const got = asking(open.id, open.prompt!);
			return [{ ...base, id: `q:${open.id}`, at: Date.now(), ...(got ? face(got) : { ask: plainOf(open.prompt!), facts: [] }), lead: got?.lead ?? '', binary: got?.kind === 'sino', yes: got?.yes ?? '', no: got?.no ?? '', options: got?.options ?? [], offer: false, stopped: true, place: { session, ...guide } }];
		}
		const last = chat.spoken.at(-1);
		// Con la lista hecha después de ese mensaje, lo que pregunta ya está en ella.
		if (session === bot && last && crm.data.duesAt?.[bot]?.after === last.id) return [];
		// Si está con otra cosa, lo que preguntó no es menos: sigue esperando.
		if (last?.by !== 'bot' || Date.now() - last.at > stale) return [];
		const going = this.#going(session, chat);
		const its = duesIn(bot, session, last);
		if (its.length && going.length && its.every((one) => settled(one, [...chat.spoken, ...going]))) return [];
		const all = several(bot, last.text, { session, message: last.id }, { at: last.at, stopped: false });
		if (all) return going.length ? all.filter((one) => its.some((it) => markOf(it.id) === one.id && !settled(it, [...chat.spoken, ...going]))) : all;
		const got = asking(last.id, last.text);
		if (!got || ((working || going.length) && !its.length)) return [];
		return [{ ...base, id: `m:${last.id}`, at: last.at, ...face(got), lead: got.lead, binary: got.kind === 'sino', yes: got.yes, no: got.no, options: got.options, offer: got.offer, stopped: false, place: { session, after: last.id } }];
	}

	/** Lo que va de camino a una conversación, o en su cola, como si ya se hubiera dicho. */
	#going(session: string, chat: Chat): Word[] {
		const queued = chat.queued?.length && !outbox.parked(session, chat) ? chat.queued : [];
		return [...outbox.of(session), ...queued].map(({ id, text }) => ({ id, text, by: 'person', at: Date.now() }));
	}
	readonly all: Pend[] = $derived.by(() => {
		if (!crm.ready) return [];
		const out: Pend[] = [];
		for (const { id } of crm.data.bots) {
			if (heart.chats) out.push(...this.#questions(id));
			const shown = new Set(out.map((one) => one.id));
			for (const due of crm.data.dues ?? [])
				if (due.bot === id && !shown.has(markOf(due.id)) && !(remembers(due.ask) && this.#notes.get(id)?.length)) out.push(keptAs(due));
			for (const note of this.#notes.get(id) ?? [])
				out.push({ id: `r:${note.key}:${note.revision}`, kind: 'memoria', bot: id, at: note.at, facts: [], ask: plainOf(note.text), lead: note.replacement ? `Cambia lo que recordaba: ${plainOf(note.replacement.before)}` : plainOf(note.reason), binary: true, yes: 'Que lo recuerde', no: 'Descartar', options: [], offer: false, stopped: false, note });
		}
		for (const room of crm.rooms) {
			const asked = crm.askedIn(room.id);
			const line = asked && room.said.find((one) => one.id === asked.id);
			if (!asked || !line) continue;
			const got = questionIn(line.text);
			out.push({ id: `s:${asked.id}`, kind: 'pregunta', bot: asked.bot, at: line.at, ...(got ? face(got) : { ask: plainOf(line.text), facts: [] }), lead: got?.lead ?? '', binary: got?.kind === 'sino', yes: got?.yes ?? '', no: got?.no ?? '', options: line.choices?.options.map((one) => one.label) ?? got?.options ?? [], offer: false, stopped: true, place: { room: room.id } });
		}
		for (const proposal of crm.data.proposals) out.push({ id: `v:${proposal.id}`, kind: 'visto', bot: proposal.bot, at: proposal.at, ...gist(proposal), lead: proposal.said, binary: true, yes: 'Aprobar', no: 'Descartar', options: [], offer: false, stopped: false, proposal });
		for (const task of crm.data.tasks) if (!task.done && daysTo(task.due) <= 0) out.push({ id: `t:${task.id}`, kind: 'tarea', at: task.due, facts: daysTo(task.due) < 0 ? [{ kind: 'dia', text: due(task.due) }] : [], ask: task.text, lead: '', binary: true, yes: 'Hecha', no: 'Mañana', options: [], offer: false, stopped: false, task });
		return out.map((one) => timely(one, crm.now));
	});
	/** Por dónde empezar: quien está parado, lo que preguntan, lo que piden hacer, lo de hoy, lo que quieren recordar y lo que ofrecen. */
	#rank = (one: Pend) => (one.stopped || one.urgent || (one.timing && !one.offer) ? 0 : one.offer ? 5 : { pregunta: 1, visto: 2, tarea: 3, memoria: 4 }[one.kind]);
	readonly #ranked: Pend[] = $derived.by(() => {
		const later = new Map((crm.data.aside ?? []).map((one) => [one.id, one]));
		const waits = ({ id, at }: Pend) => {
			const put = later.get(id);
			return !!put && (put.until ? put.until > crm.now : at <= (put.at ?? Infinity));
		};
		return this.all.filter((one) => !this.#gone.has(one.id) && !waits(one)).sort((a, b) => this.#rank(a) - this.#rank(b) || (a.kind === 'tarea' ? a.at - b.at : b.at - a.at));
	});
	/** En el que se está escribiendo, y cómo estaban puestos: mientras tanto ninguno cambia de sitio, y ese no se va aunque el bot siga con lo suyo. */
	#held = $state.raw<{ pend: Pend; order: string[] }>();
	hold(pend?: Pend) {
		if (pend?.id === this.#held?.pend.id) return;
		this.#held = pend && { pend, order: this.items.map((one) => one.id) };
	}
	readonly items: Pend[] = $derived.by(() => {
		const held = this.#held;
		if (!held || this.#gone.has(held.pend.id)) return this.#ranked;
		const all = this.#ranked.some((one) => one.id === held.pend.id) ? this.#ranked : [...this.#ranked, held.pend];
		const at = new Map(held.order.map((id, nth) => [id, nth]));
		return [...all].sort((a, b) => (at.get(a.id) ?? Infinity) - (at.get(b.id) ?? Infinity) || 0);
	});
	/** Lo que se está escribiendo en cada uno. Se guarda en el equipo hasta que sale: cerrar la página o cambiar de tarjeta no lo borra. */
	readonly #written = new SvelteMap<string, string>(JSON.parse(localStorage.getItem(written) ?? '[]') as [string, string][]);
	draft = (id: string): string => this.#written.get(id) ?? '';
	jot(id: string, text: string) {
		if (text === this.draft(id)) return;
		if (text) this.#written.set(id, text);
		else this.#written.delete(id);
		try {
			localStorage.setItem(written, JSON.stringify([...this.#written].slice(-30)));
		} catch {
			// No cabe: sigue en la página.
		}
	}
	/** Lo que de verdad espera: un ofrecimiento no cuenta. */
	readonly many: number = $derived(this.items.filter((one) => !one.offer).length);
	/** Lo que pregunta un bot en una conversación, si algo. */
	in = (bot: string, session: string): Pend | undefined => this.items.find((one) => one.bot === bot && this.#where(one) === session);
	#where = (one: Pend) => (!one.place ? undefined : 'session' in one.place ? one.place.session : 'from' in one.place ? one.place.from?.session : undefined);
	of = (bot: string): number => this.items.filter((one) => one.bot === bot && !one.offer).length;

	/** Lo que se dice a un lado y a otro, siempre lo mismo o lo que propuso el bot, para no decir nada que no se haya leído; y lo demás que cabría contestar. */
	words(one: Pend): { yes: string; no: string; more: string[] } {
		if (one.kind !== 'pregunta') return { yes: one.yes, no: one.no, more: [] };
		const hints = one.place && 'after' in one.place && !one.options.length ? (this.#hints.get(one.place.after) ?? []) : [];
		return { yes: one.yes, no: one.no, more: [...one.options.filter((it) => !one.binary || (it !== one.yes && it !== one.no)), ...hints] };
	}
	/** Qué pasa exactamente con cada botón en este caso: a quién se le dice, y qué. */
	notes(one: Pend): { yes: string; no: string; later: string; reply: string } {
		const name = one.bot ? crm.nameOf(one.bot) : '';
		const who = firstOf(crm.aboutOf(one.proposal ?? ({} as Proposal))?.name ?? 'el cliente');
		const later = `Sale de aquí y vuelve en 3 horas.${name ? ` ${name} no se entera.` : ''}`;
		const reply = `Escríbele a ${name} lo que tú quieras.`;
		if (one.task) return { yes: 'La marca como hecha.', no: 'La pasa a mañana.', later, reply };
		if (one.note) return { yes: `${name} lo guarda en su memoria y lo tendrá en cuenta siempre.`, no: 'Descarta la propuesta. No lo recordará.', later, reply };
		if (one.proposal) {
			const { does } = one.proposal;
			const yes = { mensaje: `Le envía ese mensaje a ${who}.`, consulta: 'Hace esa pregunta en el grupo.', tomar: `${name} pasa a llevar el chat de ${who}.`, mover: `Cambia de etapa la venta de ${who}.`, tarea: 'La añade a tus tareas.', pedido: `Registra el pedido de ${who}.`, catalogo: 'Cambia tu catálogo ahora.', negocio: 'Cambia la información de tu negocio.', publicar: 'Deja la publicación programada.', anuncios: 'Cambia el anuncio en tu cuenta.' }[does];
			return { yes, no: 'Lo descarta. No se hace nada.', later, reply };
		}
		const { yes, no } = this.words(one);
		const more = !this.#noteOf(one, 'yes') ? '' : one.timing?.state === 'tarde' ? ' Como la fecha ya pasó, antes te propondrá otra.' : ' Y le aclara qué día es.';
		return { yes: `Le dice a ${name}: «${yes}»${more}`, no: one.offer ? `Lo quita. A ${name} no le dice nada.` : `Le dice a ${name}: «${no}»`, later, reply };
	}
	/** Lo más probable que se diga, para ofrecerlo en el campo. */
	likely(one: Pend): string {
		const hints = one.place && 'after' in one.place ? this.#hints.get(one.place.after) : undefined;
		return hints?.[0] ?? (one.binary && !one.offer ? one.yes : '');
	}
	/** Pide a botzcore qué se diría aquí. Una vez por mensaje: gasta un poco de la cuenta del bot. */
	hint(one?: Pend) {
		const place = one?.place;
		if (!one?.bot || !place || !('after' in place) || one.options.length || this.#hints.has(place.after)) return;
		this.#hints.set(place.after, []);
		void heart.foresee(one.bot, place.session).then((said) => said.length && this.#hints.set(place.after, said));
	}

	/** Lo que se le aclara al contestarle otro día, para que no se equivoque de fecha. */
	#noteOf(one: Pend, how: Side | string): string {
		const raw = rawOf(one);
		// La fecha está en la pregunta o, si no, en la frase que la explica.
		const said = !raw.limit && raw.hint && limitOf(raw.ask, raw.at) === undefined && limitOf(raw.hint, raw.at, false) !== undefined ? raw.hint : raw.ask;
		return clarified(said, raw.at, Date.now(), limitIn(raw), how === 'yes' || (how !== 'no' && one.options.includes(how) && sideOf(how) !== 'no'));
	}
	/** Lo resuelve con un gesto, o con lo que se elija o escriba. */
	answer(one: Pend, how: Side | string) {
		const side: Side | undefined = how === 'yes' || how === 'no' ? how : undefined;
		if (one.proposal) return side === 'yes' ? crm.approve(one.proposal.id) : crm.dismiss(one.proposal.id);
		if (one.task) return side === 'yes' ? this.#go(one, 'Hecha', () => crm.finish(one.task!.id, true)) : crm.delay(one.task.id, tomorrow());
		if (side === 'no' && one.offer) return this.drop(one);
		const { yes, no } = this.words(one);
		const text = side ? (side === 'yes' ? yes : no) : how.trim();
		if (!text) return;
		if (one.note) return this.#go(one, side === 'yes' ? 'Lo recordará' : 'Descartado', () => heart.judge(one.bot!, one.note!, side === 'yes').then(() => this.recall(one.bot!)));
		const place = one.place!;
		this.#go(one, text, async () => {
			const whole = [text, this.#noteOf(one, how)].filter(Boolean).join(' ');
			if ('due' in place) return this.#collect(one, place, whole);
			if ('room' in place) return crm.ask(place.room, whole);
			const { session } = place;
			outbox.say(one.bot!, session, whole, { ask: citeOf(rawOf(one)), spare: true, pend: one.id, ...('question' in place ? { guide: { turn: place.turn, question: place.question } } : { after: place.after }) });
		});
	}
	#go(pend: Pend, said: string, send: () => Promise<void> | void) {
		this.flush();
		this.hold();
		this.#gone.add(pend.id);
		this.going = { pend, said, until: Date.now() + grace, send: async () => send() };
		this.#timer = setTimeout(this.flush, grace);
	}
	/**
	 * Lo contestado de la lista, a la espera de lo siguiente: varias respuestas seguidas le llegan en un solo mensaje, y no lo interrumpen una
	 * por una.
	 */
	readonly #basket = new Map<string, { pend: Pend; due: string; text: string; from?: From }[]>();
	#handing?: ReturnType<typeof setTimeout>;
	/** Las guardadas que se contestaron, por si la respuesta no llega a salir. */
	readonly #taken = new Map<string, Due>();
	/** De qué mensaje eran las que se contestaron mientras era lo último: al dejar de serlo ya no hay que esconderlas. */
	readonly #goneOf = new Map<string, From>();
	#collect(pend: Pend, { due, from, home }: { due: string; from?: From; home?: Due['from'] }, text: string) {
		const session = (from ?? home)?.session ?? pend.bot!;
		this.#basket.set(session, [...(this.#basket.get(session) ?? []), { pend, due, text, from }]);
		clearTimeout(this.#handing);
		// Si no queda ninguna más suya, no hay a qué esperar.
		if (this.#leaving || !this.items.some((one) => one.bot === pend.bot && one.place && 'due' in one.place)) return this.#hand();
		this.#handing = setTimeout(() => this.#hand(), 12_000);
	}
	#leaving = false;
	#hand(): void {
		clearTimeout(this.#handing);
		const all = [...this.#basket];
		this.#basket.clear();
		for (const [session, its] of all) {
			const bot = its[0]!.pend.bot!;
			const done = new Set(its.map((one) => one.due));
			// De las que preguntó juntas, las que quedan sin contestar siguen en la lista: al contestarle algo ya no son lo último que dijo.
			const asked = new Set(its.flatMap((one) => one.from?.message ?? []));
			const rest = this.all.map(rawOf).flatMap(({ place, bot, at, title, ask, hint, lead, options, details, best }): Due[] => (place && 'from' in place && place.from && asked.has(place.from.message) && !done.has(place.due) ? [{ id: place.due, bot: bot!, at, title, ask, hint: hint ?? '', ...(lead && { lead }), options, ...(details && { details }), ...(best && { best }), urgent: false, ...(!place.from.guide && { from: { session: place.from.session, message: place.from.message } }) }] : []));
			const last = its.findLast((one) => one.from?.guide)?.from?.guide;
			for (const one of crm.data.dues ?? []) if (done.has(one.id)) this.#taken.set(markOf(one.id), $state.snapshot(one));
			for (const { pend, from } of its) if (from) this.#goneOf.set(pend.id, from);
			outbox.say(bot, session, answersOf(its.map(({ pend, text }) => ({ ask: citeOf(rawOf(pend)), text }))), { spare: true, ...(last && { guide: last }), pend: its.map((one) => one.pend.id).join(' ') });
			crm.data.dues = [...(crm.data.dues ?? []).filter((one) => !done.has(one.id) && !rest.some((it) => it.id === one.id)), ...rest];
			// Las de un mensaje no vuelven aunque siga siendo el último hasta que llegue la respuesta.
			for (const { pend, from } of its) if (!from) this.#gone.delete(pend.id);
		}
	}

	// Lo que preguntó un bot y dejó atrás para atender a otro. Se guarda en cuanto deja de ser lo último que dijo, y se quita al contestarlo,
	// también si se contesta en botzcore.
	#keep(bot: string, session: string): void {
		const chat = heart.chat(bot, session);
		const tip = chat?.spoken.at(-1);
		if (!chat || !tip) return;
		for (const [id, one] of this.#goneOf)
			if (one.session === session && one.message !== tip.id) {
				this.#goneOf.delete(id);
				this.#gone.delete(id);
			}
		const old = Date.now() - stale;
		const made = session === bot ? crm.data.duesAt?.[bot] : undefined;
		const since = Math.max(old, made ? (chat.spoken.find((one) => one.id === made.after)?.at ?? made.at) : 0);
		const had = crm.data.dues ?? [];
		// Si volvió a preguntar lo mismo, cuenta desde la última vez.
		const latest = latestIn(bot, session, chat.spoken, since);
		const isAgain = (one: Due) => latest.some((it) => it.at > one.at && it.from!.message !== one.from?.message && (it.id === one.id || alike(one, it)));
		const isOver = (one: Due) => (one.from ? one.at < old || (one.from.session === session && (settled(one, chat.spoken) || isAgain(one))) : session === bot && isAgain(one));
		const over = new Set(had.filter((one) => one.bot === bot && isOver(one)).map((one) => one.id));
		const fresh = passedIn(bot, session, chat.spoken, since, this.#going(session, chat)).filter((one) => over.has(one.id) || !had.some((it) => it.id === one.id));
		if (over.size || fresh.length) crm.data.dues = [...had.filter((one) => !over.has(one.id)), ...fresh];
	}
	/** Hasta dónde se repasó cada conversación en este equipo. */
	readonly #seenTo: Record<string, number> = JSON.parse(localStorage.getItem(seenTo) ?? '{}') as Record<string, number>;
	readonly #back = new Set<string>();
	/** Lo que dijo con Plus cerrado puede no caber en lo último que se trae: se va hacia atrás hasta donde se había visto, sin pasarse. */
	async #catchUp(bot: string, session: string): Promise<void> {
		if (this.#back.has(session)) return;
		this.#back.add(session);
		try {
			const until = Math.max(this.#seenTo[session] ?? 0, Date.now() - 86_400_000);
			for (let nth = 0; nth < 4; nth++) {
				const chat = heart.chat(bot, session);
				if (!chat?.older || !chat.spoken.length || chat.spoken[0]!.at <= until) break;
				await heart.before(bot, session);
			}
			this.#keep(bot, session);
			this.#seenTo[session] = heart.chat(bot, session)?.spoken.at(-1)?.at ?? until;
			localStorage.setItem(seenTo, JSON.stringify(this.#seenTo));
		} catch {
			// Sin conexión, o no cabe: se vuelve a mirar cuando diga algo más.
		} finally {
			this.#back.delete(session);
		}
	}

	/** Los bots que están haciendo su lista. */
	readonly listing = new SvelteSet<string>();
	/** Le pide a un bot todo lo que tiene pendiente de la persona, en una conversación aparte. */
	async gather(bot: string, quiet = false): Promise<boolean> {
		if (this.listing.has(bot)) return true;
		this.listing.add(bot);
		try {
			if (!heart.chat(bot)) await heart.visit(bot);
			const said = (heart.chat(bot)?.spoken ?? []).filter((one) => one.who !== 'botzcore:desktop');
			const after = heart.chat(bot)?.spoken.at(-1)?.id ?? '';
			// Lo que ya se sabe de su Home va con su fecha: lo que siga igual se queda, y a lo que se le pasó el día le pone otro.
			const had = this.all.map(rawOf).filter((one) => one.bot === bot && one.kind === 'pregunta' && !one.offer && (this.#where(one) ?? bot) === bot).map((one) => ({ ask: citeOf(one), at: one.at }));
			const got = listed(await heart.turn(bot, owing, listingOf(recentOf(said), { had }), { most: 8 * 60_000 }));
			if (!got) throw new Error(`${crm.nameOf(bot)} no supo hacer la lista. Inténtalo otra vez.`);
			this.#note(bot, got, Date.now(), after, true);
			return true;
		} catch (wrong) {
			if (!quiet) this.tell(wrong instanceof Error ? wrong.message : 'No se pudo traer la lista.');
			return false;
		} finally {
			this.listing.delete(bot);
		}
	}
	#note(bot: string, got: NonNullable<ReturnType<typeof listed>>, at: number, after: string, full = false) {
		// La lista es de su Home hasta ese momento: lo que preguntó después, o en otra conversación, sigue.
		const until = heart.chat(bot)?.spoken.find((one) => one.id === after)?.at ?? at;
		crm.data.dues = [...(crm.data.dues ?? []).filter((one) => one.bot !== bot || (one.from && (one.from.session !== bot || one.at > until))), ...got.map((one) => ({ id: nameOf(bot, one.ask), bot, at, ...one }))];
		crm.data.duesAt = { ...crm.data.duesAt, [bot]: { at, after, ...(full && { full }) } };
	}
	/** La lista que se quedó hecha con la página cerrada, o que se pidió desde otro equipo. */
	async #left(bot: string): Promise<void> {
		if (!heart.talkOf(bot, owing) || this.listing.has(bot)) return;
		const last = (await heart.spokenIn(bot, owing).catch(() => undefined))?.at(-1);
		if (last?.by !== 'bot' || last.at <= (crm.data.duesAt?.[bot]?.at ?? 0) || Date.now() - last.at > stale) return;
		const got = listed(last.text);
		const before = (heart.chat(bot)?.spoken ?? []).findLast((one) => one.at <= last.at);
		if (got) this.#note(bot, got, last.at, before?.id ?? '');
	}
	/**
	 * A cuáles se les pasó la fecha, de los que se preguntaron en el Home de cada uno, si ese bot está libre y ya se sabe qué dijo. En un texto:
	 * cambia solo cuando se le pasa a otra, o cuando uno queda libre.
	 */
	readonly overdue: string = $derived(this.all.filter((one) => one.timing?.state === 'tarde' && !one.offer && heart.chat(one.bot!) && !this.#working.split(' ').includes(one.bot!) && (this.#where(one) ?? one.bot) === one.bot).map((one) => one.id).join(' '));
	readonly #renewed = new Map<string, number>();
	/** Las veces que no pudo hacerla: se vuelve a intentar un par, y no más. */
	readonly #failed = new Map<string, number>();
	/**
	 * Le vuelve a pedir la lista a quien haga falta: a quien se le pasó la fecha de algo desde la última vez, y a quien ya se le pidió y dijo algo
	 * más. Lo segundo, no más de una vez por hora: cada lista es trabajo suyo.
	 */
	refresh() {
		for (const { id, paused } of crm.data.bots) {
			const was = crm.data.duesAt?.[id];
			const last = heart.chat(id)?.spoken.at(-1);
			if (paused || !last || heart.chat(id)?.replying !== undefined || this.listing.has(id)) continue;
			const since = Math.max(was?.at ?? 0, this.#renewed.get(id) ?? 0);
			const missed = this.all.some((one) => one.bot === id && this.overdue.split(' ').includes(one.id) && one.timing!.limit > since);
			const news = was && last.by === 'bot' && last.id !== was.after && Date.now() - was.at >= 3_600_000;
			if (!missed && !news) continue;
			this.#renewed.set(id, Date.now());
			void this.gather(id, true).then((done) => {
				const many = (this.#failed.get(id) ?? 0) + 1;
				if (done || many > 2) return;
				this.#failed.set(id, many);
				setTimeout(() => {
					this.#renewed.delete(id);
					this.refresh();
				}, 30_000);
			});
		}
	}

	/** Lo que se sabe del caso: lo que contó el bot de él, y lo que se había dicho antes. Es lo que se lee al girar la tarjeta. */
	context(one: Pend): { brief?: Brief; said: string; earlier: Mention[] } {
		const { raw, spoken, its, subject, said } = this.#saidOf(one);
		const now = crm.now;
		const earlier = subject.names.length ? mentionsOf(spoken, subject, its?.at ?? raw.at, `${said}\n${raw.ask}`) : [];
		return { brief: this.#briefOf(one), said: redated(said, raw.at, now), earlier: earlier.map((it) => ({ ...it, text: redated(it.text, it.at, now) })) };
	}
	/** El caso, si lo contó: lo último que se le preguntó, o lo que dijo al hacer su lista. */
	#briefOf = (one: Pend): Brief | undefined => crm.data.briefs?.find((it) => it.id === one.id) ?? one.brief;
	/** Lo que dijo de eso en el mensaje en que lo preguntó. */
	#saidOf(one: Pend): { raw: Pend; spoken: Word[]; its?: Word; subject: Subject; said: string } {
		const raw = rawOf(one);
		const home = one.place && ('session' in one.place ? one.place.session : 'due' in one.place ? ((one.place.from ?? one.place.home)?.session ?? one.bot) : undefined);
		const spoken = (home && one.bot && heart.chat(one.bot, home)?.spoken) || [];
		const message = one.place && ('after' in one.place ? one.place.after : 'due' in one.place ? (one.place.from ?? one.place.home)?.message : undefined);
		const its = spoken.find((it) => it.id === message);
		const subject = subjectOf({ ...raw, text: its?.text ?? raw.lead });
		// Del mensaje entero, lo que habla de eso y lo que dijo justo antes de preguntar; si no se sabe de quién va, lo último que contó.
		const parts = its ? partsAbout(its.text, subject, 1600) : '';
		const last = raw.lead.split(/\n+/).at(-1) ?? '';
		return { raw, spoken, its, subject, said: !parts ? raw.lead : parts.includes(last) ? parts : `${parts}\n${last}` };
	}

	/** Lo ya sacado de cada una: se mira para todas cada vez que cambia algo, y solo depende de lo que se dijo. */
	readonly #gists = new Map<string, Gist & { much?: string }>();
	/** Qué es, para dónde va y cuánto. Lo que diga el bot expresamente manda; si no, lo que contó al preguntarlo. */
	#gistOf(one: Pend): Gist & { much?: string } {
		const { raw, subject, said } = this.#saidOf(one);
		const brief = this.#briefOf(one);
		const key = [one.id, said, raw.hint, brief?.que, brief?.donde, brief?.pasa].join('\n');
		const had = this.#gists.get(key);
		if (had) return had;
		// De una hecha sola, solo lo que nombra a ese cliente: en el mismo mensaje puede haber otros.
		const own = raw.title ? said : (subject.names.length && partsAbout(said, subject, 1600)) || (said.split(/\n+/).at(-1) ?? '');
		// De varios a la vez, solo vale lo que diga el bot de todos ellos.
		const from = (isShared(raw) ? [] : [raw.hint === raw.title ? '' : raw.hint, own, brief?.pasa]).flatMap((text) => (text ? [text] : []));
		const all = from.map((text) => gistIn(text, subject.names));
		const pricesIn = (text = '') => [...new Set(text.match(/\$\s?\d[\d.,]*\d(?:\s?mil(?:lones)?)?/g))];
		const prices = isShared(raw) ? [] : pricesIn(own).length ? pricesIn(own) : pricesIn(brief?.pasa);
		const [what, where] = [brief?.que || all.find((it) => it.what)?.what, brief?.donde || all.find((it) => it.where)?.where];
		const out = { ...(what && { what }), ...(where && { where }), ...(prices.length === 1 && { much: prices[0]! }) };
		if (this.#gists.size > 300) this.#gists.clear();
		this.#gists.set(key, out);
		return out;
	}
	/** Lo que se lee por delante además de la pregunta: de quién, qué es, para dónde, cuándo y cuánto. Lo que ya dice ella no se repite. */
	front(one: Pend): { hint: string; facts: Fact[]; /** Está por saberse. */ seeking: boolean } {
		const hint = one.hint ?? '';
		if (one.kind !== 'pregunta') return { hint, facts: one.facts, seeking: false };
		const { what, where, much } = this.#gistOf(one);
		const says = [one.title, hint, one.ask].join(' ');
		const facts: Fact[] = [
			...(what && !told(says, what) ? [{ kind: 'cosa' as const, text: what }] : []),
			...(where && !told(says, where) ? [{ kind: 'lugar' as const, text: where }] : []),
			...one.facts,
			...(much && !says.includes('$') && !one.facts.some((it) => it.kind === 'dinero') ? [{ kind: 'dinero' as const, text: much }] : [])
		];
		return { hint, facts, seeking: this.explaining.has(one.id) && isVague(one, { what, where }) };
	}
	/** A cuáles les está buscando el bot más contexto. */
	readonly explaining = new SvelteSet<string>();
	/** Si se le puede pedir que cuente mejor el caso. */
	explains = (one: Pend): boolean => one.kind === 'pregunta' && !!one.bot && !one.stopped && !tells(this.#briefOf(one)) && !crm.data.bots.find((it) => it.id === one.bot)?.paused && heart.speaksHome;
	/** Le pide que lo cuente, en una conversación aparte: su Home no se llena con esto. */
	async explain(one: Pend): Promise<void> {
		const bot = one.bot!;
		if (this.explaining.has(one.id) || !this.explains(one)) return;
		this.explaining.add(one.id);
		try {
			const said = (heart.chat(bot)?.spoken ?? []).filter((it) => it.who !== 'botzcore:desktop');
			const raw = rawOf(one);
			const ask = [citeOf(raw), raw.lead && clipped(raw.lead, 400)].filter(Boolean).join('\n');
			const got = explained(await heart.turn(bot, owing, explainingOf(ask, recentOf(said, 9000)), { most: 4 * 60_000 }));
			if (!got) throw new Error(`${crm.nameOf(bot)} no supo contar más de esto.`);
			crm.data.briefs = [...(crm.data.briefs ?? []).filter((it) => it.id !== one.id).slice(-80), { ...one.brief, ...got, id: one.id, at: Date.now() }];
		} catch (wrong) {
			this.tell(wrong instanceof Error ? wrong.message : 'No se pudo pedir más contexto.');
		} finally {
			this.explaining.delete(one.id);
		}
	}
	readonly #cleared = new SvelteSet<string>(JSON.parse(localStorage.getItem(askedOf) ?? '[]') as string[]);
	readonly #tries = new Map<string, number>();
	/** Cuáles no dicen qué se decide o para dónde va, ni lo contó el bot al lado, de los que están libres. En un texto, para que cambie solo con ellas. */
	readonly unclear: string = $derived(this.all.filter((one) => one.kind === 'pregunta' && !!one.bot && !one.offer && !one.stopped && !this.#cleared.has(one.id) && !this.#briefOf(one)?.que && !this.#inFull(one) && heart.chat(one.bot) && !this.#working.split(' ').includes(one.bot) && isVague(one, this.#gistOf(one))).map((one) => one.id).join(' '));
	/** Viene de una lista en la que ya se le pidió: si no lo puso, no lo sabe. */
	#inFull = (one: Pend): boolean => !!one.place && 'due' in one.place && !one.place.from && !one.place.home && !!crm.data.duesAt?.[one.bot!]?.full;
	/** Le pregunta a cada uno por las suyas, todas en un mensaje y una sola vez. */
	clear() {
		if (!heart.speaksHome) return;
		const ids = new Set(this.unclear.split(' '));
		for (const { id, paused } of crm.data.bots) {
			const its = this.all.filter((one) => one.bot === id && ids.has(one.id) && !this.explaining.has(one.id)).slice(0, 12);
			// A quien se le pasó la fecha de algo se le va a pedir la lista entera, y en ella ya lo dice.
			const listing = this.listing.has(id) || ((this.#failed.get(id) ?? 0) < 3 && this.all.some((one) => one.bot === id && one.timing?.state === 'tarde' && !one.offer));
			if (!paused && its.length && !listing) void this.#clear(id, its);
		}
	}
	async #clear(bot: string, its: Pend[]): Promise<void> {
		for (const { id } of its) this.explaining.add(id);
		const said = (heart.chat(bot)?.spoken ?? []).filter((it) => it.who !== 'botzcore:desktop');
		const got = await heart.turn(bot, owing, clearingOf(its.map((one) => citeOf(rawOf(one))), recentOf(said, 9000)), { most: 5 * 60_000 }).then(cleared).catch(() => undefined);
		if (got?.size) {
			const fresh = its.flatMap((one, nth) => (got.has(nth + 1) ? [{ ...this.#briefOf(one), ...got.get(nth + 1), id: one.id, at: Date.now() }] : []));
			crm.data.briefs = [...(crm.data.briefs ?? []).filter((it) => !fresh.some((one) => one.id === it.id)).slice(-80), ...fresh];
		}
		let again = false;
		for (const { id } of its) {
			this.explaining.delete(id);
			const many = (this.#tries.get(id) ?? 0) + 1;
			this.#tries.set(id, many);
			if (got || many > 1) this.#cleared.add(id);
			else again = true;
		}
		localStorage.setItem(askedOf, JSON.stringify([...this.#cleared].slice(-120)));
		if (again) setTimeout(() => this.clear(), 30_000);
	}
	/** Al ir a leer el detalle: si con lo que hay no se entiende, se le pide sin esperar a que se lo digan. */
	look(one: Pend) {
		if (!this.explains(one)) return;
		const { brief, said, earlier } = this.context(one);
		if (!brief && said.length + earlier.reduce((sum, it) => sum + it.text.length, 0) < 80) void this.explain(one);
	}
	/** Lo dice ya, sin esperar más: al resolver otra cosa o al irse de la página. */
	flush = () => {
		const now = this.going;
		if (!now) return;
		clearTimeout(this.#timer);
		this.going = undefined;
		void now
			.send()
			.then(() => this.jot(now.pend.id, ''))
			.catch((wrong) => {
				this.#gone.delete(now.pend.id);
				this.tell(wrong instanceof Error ? wrong.message : 'No se pudo decir. Inténtalo otra vez.');
			});
	};
	/** Vuelve a esperar, si se quitó la respuesta antes de que llegara. */
	reopen(id?: string) {
		for (const one of id?.split(' ') ?? []) {
			this.#gone.delete(one);
			const was = this.#taken.get(one);
			if (was && !crm.data.dues?.some((it) => it.id === was.id)) crm.data.dues = [...(crm.data.dues ?? []), was];
		}
	}
	undo() {
		if (!this.going) return;
		clearTimeout(this.#timer);
		this.#gone.delete(this.going.pend.id);
		this.going = undefined;
	}
	/** La deja para dentro de unas horas. */
	later(one: Pend, until = Date.now() + 3 * 3_600_000) {
		this.#put(one.id, until);
	}
	/** La quita sin contestar. */
	drop(one: Pend) {
		this.#put(one.id, 0, one.at);
	}
	#put(id: string, until: number, at?: number) {
		this.hold();
		const now = Date.now();
		crm.data.aside = [...(crm.data.aside ?? []).filter((one) => one.id !== id && (!one.until || one.until > now)).slice(-200), { id, until, ...(at && { at }) }];
	}
	back(id: string) {
		crm.data.aside = (crm.data.aside ?? []).filter((one) => one.id !== id);
	}

	/** Lo que proponen recordar: se pregunta al empezar y cuando alguno propone algo más. */
	async recall(bot: string): Promise<void> {
		const notes = await heart.notes(bot);
		this.#notes.set(bot, notes.filter((one) => one.kind === 'proposal'));
	}
	/** Trae el Home de cada bot, y lo mantiene mientras se esté aquí. */
	begin(): () => void {
		const sent = outbox.begin();
		const wait = new Set<ReturnType<typeof setTimeout>>();
		const seen = new Map<string, string>();
		/** Lo último que se había dicho en cada una, y en cuáles hay que mirar más atrás. */
		const told = new Map<string, string>();
		const late = new Set<string>();
		let looking: ReturnType<typeof setTimeout> | undefined;
		const stop = $effect.root(() => {
			let again = $state(0);
			$effect(() => {
				void again;
				if (!crm.ready || !heart.chats) return;
				const missing = heart.bots.flatMap(({ id }) => this.placesOf(id).filter((session) => !heart.chat(id, session)).map((session) => ({ bot: id, session })));
				untrack(() => {
					for (const { bot, session } of missing) {
						if (this.#asking.has(session)) continue;
						this.#asking.add(session);
						void heart
							.visit(bot, session)
							.catch(() => {
								const timer = setTimeout(() => (wait.delete(timer), again++), 15_000);
								wait.add(timer);
							})
							.finally(() => this.#asking.delete(session));
					}
				});
			});
			$effect(() => {
				if (!crm.ready || !heart.chats) return;
				// Cambia cada vez que se dice algo en alguna.
				const tips = heart.bots.flatMap(({ id }) => this.placesOf(id).map((session) => [id, session, heart.chat(id, session)?.spoken.at(-1)?.id] as const));
				untrack(() => {
					for (const [bot, session, tip] of tips) {
						if (!tip || told.get(session) === tip) continue;
						told.set(session, tip);
						this.#keep(bot, session);
						late.add(session);
						clearTimeout(looking);
						looking = setTimeout(() => {
							for (const [bot, session] of tips) if (late.delete(session)) void this.#catchUp(bot, session);
						}, 1500);
					}
				});
			});
			$effect(() => {
				if (!crm.ready || !heart.chats) return;
				// Cambia cuando un turno trae propuestas nuevas.
				const marks = heart.bots.map(({ id }) => [id, String(Object.values(heart.chat(id)?.activities ?? {}).reduce((sum, one) => sum + (one.proposals ?? 0), 0))] as const);
				untrack(() => {
					for (const [id, mark] of marks) {
						if (seen.get(id) === mark) continue;
						if (!seen.has(id)) void this.#left(id);
						seen.set(id, mark);
						void this.recall(id);
					}
				});
			});
		});
		// Al irse no se deja nada a medio decir.
		const away = () => {
			this.#leaving = true;
			this.flush();
			this.#hand();
			this.#leaving = false;
		};
		const leave = () => document.visibilityState === 'hidden' && away();
		document.addEventListener('visibilitychange', leave);
		addEventListener('pagehide', away);
		return () => {
			stop();
			clearTimeout(looking);
			for (const timer of wait) clearTimeout(timer);
			document.removeEventListener('visibilitychange', leave);
			removeEventListener('pagehide', away);
			away();
			sent();
		};
	}
}
export const pending = new Pending();
