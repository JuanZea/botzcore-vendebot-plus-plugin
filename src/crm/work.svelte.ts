import { untrack } from 'svelte';
import { plain } from '../ui/plain';
import { desk, heart, planned, Unsure } from '../shell/heart.svelte';
import { selling } from '../shell/selling';
import { aboutClient, brief } from './brief';
import { crm } from './crm.svelte';
import { fileOf } from './files';
import { gistOf, named } from './gist';
import { places } from './places.svelte';
import { quick, Refused, Shut, unsent } from './quick.svelte';
import type { Sent } from './quick.svelte';
import { asRead, heardIn, keyOf, same, seenIn, sorting } from './skim';
import { aboutBusiness, aboutCatalog, answering, checking, guide, lately, lookingAds, marks, posting, reacting, report, reviewing, sending, spoken, tuning, type Report, given, listing, recalling, wantsScreen, within } from './protocol';
import { siteOf, webs, type Bot, type Chore, type Link, type Said, type Web } from './types';
import { Shift, type Kept } from './vault';

// Lo que hacen los bots de verdad mientras el CRM está abierto: leer sus canales, enviar lo aprobado, publicar, mirar los anuncios y las
// tareas programadas. Sale de `chores`, de una en una por bot, porque cada uno tiene un solo navegador. Con el CRM abierto en varios
// sitios trabaja uno solo (vault.ts, `Shift`), y lo que toca a un cliente nunca se repite por su cuenta: antes de pedirlo queda guardado
// que se pidió, y si se corta a la mitad no se vuelve a enviar, se le dice a la persona que lo mire.

/** Lo que un bot cobra por leer de más se nota: la guía de venta va con la primera lectura y cada tantas. */
const reminded = 12;
const most = 30 * 60_000;

/** Este navegador. Entre sus pestañas ya trabaja una sola. */
function browser(): string {
	const key = 'vendebot-plus:navegador';
	try {
		const had = localStorage.getItem(key) ?? crypto.randomUUID();
		localStorage.setItem(key, had);
		return had;
	} catch {
		return crypto.randomUUID();
	}
}

class Work {
	/** Si es aquí donde se trabaja ahora. */
	here = $state(false);
	#shift?: Shift;
	readonly #busy = new Set<string>();
	#stopped = true;

	begin(kept: Kept, place: string): () => void {
		this.#stopped = false;
		this.#shift = new Shift(kept, browser());
		const over = new AbortController();
		// En un mismo navegador, una pestaña; entre equipos, uno.
		const work = async () => {
			while (!this.#stopped) {
				const mine = heart.standing === 'open' && (await this.#shift!.hold().catch(() => false));
				if (mine && !this.here) this.#resume();
				this.here = mine;
				// Sin línea se vuelve a mirar enseguida; con el turno en otro equipo, cada diez segundos; siendo de aquí, se renueva cada treinta.
				const rounds = mine ? 20 : heart.standing === 'open' ? 7 : 1;
				for (let nth = 0; nth < rounds && !this.#stopped; nth++) {
					if (this.here) this.#step();
					await new Promise((done) => setTimeout(done, 1500));
				}
			}
		};
		if ('locks' in navigator) void navigator.locks.request(`vendebot-plus:${place}`, { signal: over.signal }, work).catch(() => undefined);
		else void work();
		// Lo que cambió en otro equipo, y lo que falte por guardar.
		const following = setInterval(() => document.visibilityState === 'visible' || this.here ? void crm.sync() : undefined, 8000);
		return () => {
			this.#stopped = true;
			this.here = false;
			over.abort();
			clearInterval(following);
			void this.#shift?.leave().catch(() => undefined);
		};
	}

	/** Lo que alguien dejó a medias. Leer se vuelve a hacer; de lo que cambia algo fuera no se sabe si llegó a salir. */
	#resume() {
		untrack(() => {
			for (const one of [...(crm.data.chores ?? [])]) {
				if (!one.since || this.#busy.has(laneOf(one.bot, one.quick))) continue;
				if (looks.includes(one.does)) one.since = undefined;
				else crm.settle(one, { did: false, unsure: true, why: 'El CRM se cerró mientras salía: míralo en su chat' });
			}
		});
	}

	#step() {
		untrack(() => {
			if (heart.standing !== 'open' || !crm.ready) return;
			crm.due();
			const now = Date.now();
			const every = (crm.data.pace ?? 5) * 60_000;
			for (const bot of crm.data.bots) {
				if (!bot.paused) for (const link of bot.links ?? []) {
					if (!crm.reads(bot.id, link.channel)) continue;
					// El navegador automatizado mira la lista a menudo, que no le cuesta nada a nadie.
					if (link.quick?.on) this.#watch(bot.id, link);
					else if (now - (link.seen ?? 0) > every) crm.look(bot.id, link.channel);
				}
				// En pausa no lee, y si estaba en ello, para.
				const under = bot.paused && crm.data.chores?.find((one) => one.bot === bot.id && one.since && reading.includes(one.does));
				if (under && this.#halted !== under.id) {
					this.#halted = under.id;
					crm.halt(bot.id);
				}
				const its = (crm.data.chores ?? []).filter((one) => one.bot === bot.id && one.at <= now && !one.since && !(bot.paused && reading.includes(one.does)));
				// Lo que espera un cliente va antes que leer. Lo del navegador automatizado no espera al bot, ni a quien tenga su pantalla.
				its.sort((a, b) => rank(a) - rank(b) || a.at - b.at);
				for (const swift of [true, false]) {
					if (this.#busy.has(laneOf(bot.id, swift)) || (!swift && crm.holds(bot.id))) continue;
					const next = its.find((one) => this.#swift(one) === swift);
					if (next) void this.#do(next, swift);
				}
			}
			void this.#teach();
		});
	}

	/** Lo que ya se detuvo por estar el bot en pausa, para no pedirlo dos veces. */
	#halted = '';
	/** Lo que el navegador automatizado no pudo, sin haber mandado nada: lo hace el bot. */
	readonly #slow = new Set<string>();
	/** Si algo lo hace el navegador automatizado: todo lo de WhatsApp, si está encendido. Lo que no pudo pasa al bot, y con ello lo demás para esa persona, para que llegue en su orden. */
	#swift(chore: Chore): boolean {
		if (!crm.data.seat || !this.#linkOf(chore)?.quick?.on || this.#slow.has(chore.id)) return false;
		if (chore.does === 'reaccionar') return !!crm.talkOf(chore.contact)?.said.find((one) => one.id === chore.said)?.wa;
		if (chore.does === 'enviar') return !crm.data.chores?.some((one) => one.does === 'enviar' && one.contact === chore.contact && (this.#slow.has(one.id) || (one.since && !one.quick)));
		return chore.does === 'revisar' || chore.does === 'listar' || chore.does === 'historial';
	}
	async #do(chore: Chore, swift = false): Promise<void> {
		const lane = laneOf(chore.bot, swift);
		this.#busy.add(lane);
		// Varios mensajes seguidos a la misma persona salen de una vez, en su orden.
		const now = Date.now();
		const all: Chore[] = chore.does === 'enviar' ? (crm.data.chores ?? []).filter((one) => one.does === 'enviar' && one.bot === chore.bot && one.contact === chore.contact && !one.since && one.at <= now) : [chore];
		const touches = !looks.includes(chore.does);
		try {
			for (const one of all) this.#mark(one, Date.now(), swift);
			// Sin haber guardado que se pidió, no se pide: otro equipo podría pedirlo también.
			if (touches) {
				await crm.sync();
				if (crm.unsaved || !(await this.#shift!.hold())) {
					for (const one of all) this.#mark(one, undefined);
					return;
				}
			}
			const out = swift ? await this.#hurry(chore, all) : await this.#ask(chore, all);
			if (!out) {
				// No salió nada: que lo haga el bot.
				for (const one of all) this.#slow.add(one.id), this.#mark(one, undefined);
				return;
			}
			for (const one of all) crm.settle(one, out);
		} catch (wrong) {
			const why = wrong instanceof Error ? wrong.message : 'El bot no lo consiguió';
			for (const one of all) crm.settle(one, { did: false, why, unsure: touches && wrong instanceof Unsure });
			if (chore.does === 'tarea') crm.ranJob(chore.job, `No se pudo hacer. ${why}`);
			this.#stumble(chore, why, wrong instanceof Unfinished);
		} finally {
			this.#busy.delete(lane);
			void crm.sync();
		}
	}
	#mark(chore: Chore, since?: number, swift?: boolean) {
		const one = crm.data.chores?.find((it) => it.id === chore.id);
		if (one) Object.assign(one, { since, quick: (since && swift) || undefined });
	}
	#linkOf = (chore: Chore) => {
		const bot = crm.data.bots.find((one) => one.id === chore.bot);
		const channel = 'channel' in chore ? chore.channel : 'contact' in chore ? crm.contact(chore.contact)?.channel : undefined;
		return bot?.links?.find((one) => one.channel === channel);
	};
	#stumble(chore: Chore, why: string, halted: boolean) {
		const link = this.#linkOf(chore);
		// Si se le detuvo a media lectura, aquí o en botzcore, no se vuelve a empezar por su cuenta.
		if (chore.does === 'revisar' && link && (halted || link.hold)) return void Object.assign(link, { seen: Date.now(), trouble: undefined, hold: true });
		if ((chore.does === 'revisar' || chore.does === 'entrar') && link) Object.assign(link, { seen: Date.now(), trouble: why });
		if (chore.does === 'leer') {
			const its = crm.adAccount(chore.site);
			if (its) Object.assign(its, { seen: Date.now(), trouble: why });
		}
	}

	async #turn(bot: string, text: string, files: File[] = []): Promise<Report> {
		let said = await heart.turn(bot, desk, text, { files, most });
		// Se le acaba de dar y él aún no lo sabe: se le dice, como hace botzcore.
		if (wantsScreen(said)) {
			if ((await heart.power(bot)) === 'none') throw new Error(unlit);
			said = await heart.turn(bot, desk, given, { most });
			if (wantsScreen(said)) throw new Error('No encuentra su navegador. Míralo en botzcore, en el chat «Clientes»');
		}
		const got = report(said);
		if (!got) throw new Unfinished('El bot paró sin decir cómo le fue');
		return got;
	}
	/**
	 * Que tenga su navegador antes de pedirle algo que se hace en él: sin él no puede, y contesta pidiéndolo. `asked`, si la persona
	 * acaba de pedir que se abra; en lo que se hace solo no se le da, por si se lo quitó.
	 */
	async #ready(bot: string, asked: boolean): Promise<void> {
		const now = await heart.power(bot);
		if (now === 'on' || (now === 'off' && !asked)) return;
		if (now === 'none' && !asked) throw new Error(unlit);
		const then = typeof now === 'string' ? await heart.power(bot, true) : now;
		if (typeof then !== 'string') throw new Error(then.why.replace(/\.$/, ''));
	}
	/** Cómo le fue con algo que cambia lo de fuera. */
	#outcome(chore: Chore, got: Report): { did: boolean; why?: string; unsure?: boolean } {
		const link = this.#linkOf(chore);
		if (got.inside === false) {
			if (link && !link.quick?.on) Object.assign(link, { inside: false, trouble: undefined });
			return { did: false, why: 'La sesión está cerrada en su navegador' };
		}
		return got.did === undefined ? { did: false, unsure: true, why: got.why ?? 'El bot no dijo si lo hizo' } : { did: got.did, why: got.why };
	}

	async #ask(chore: Chore, all: Chore[]): Promise<{ did: boolean; why?: string; unsure?: boolean }> {
		// Pudo quedar encargado antes de una pausa, o de que se dijera qué puede abrir.
		if (chore.does === 'revisar' && !crm.reads(chore.bot, chore.channel)) return { did: true };
		if (chore.does !== 'tarea' && chore.does !== 'contestar') await this.#ready(chore.bot, ['entrar', 'leer', 'listar', 'historial'].includes(chore.does));
		switch (chore.does) {
			case 'enviar': {
				const who = crm.contact(chore.contact);
				const talk = crm.talkOf(chore.contact);
				const web = webs.find((one) => one.channel === who?.channel);
				if (!who || !talk || !web) return { did: false, why: 'Ese chat ya no está' };
				const files: File[] = [];
				const messages = [];
				for (const it of all) {
					const one = it.does === 'enviar' ? talk.said.findLast((said) => said.id === it.said) : undefined;
					if (!one) continue;
					let its = 0;
					for (const media of one.media ?? []) {
						if (media.kind === 'producto') {
							const product = crm.product(media.id);
							const photo = await fileOf(product?.photos[0], product?.name ?? '');
							if (photo) files.push(photo), its++;
						} else if (media.kind !== 'contacto' && media.kind !== 'lugar') {
							const file = await fileOf(media.src, media.kind === 'archivo' ? media.name : media.kind === 'audio' ? 'nota-de-voz' : media.kind);
							if (!file) return { did: false, why: `${named(media)}: ese archivo está en el equipo desde el que lo elegiste` };
							files.push(file);
							its++;
						}
					}
					const to = one.to ? talk.said.find((said) => said.id === one.to) : undefined;
					messages.push({ text: textOf(one), files: its, ...(one.media?.some((it) => it.kind === 'audio') && { voice: true }), ...(to && { reply: gistOf(to) }) });
				}
				if (!messages.length) return { did: false, why: 'El mensaje ya no está' };
				return this.#outcome(chore, await this.#turn(chore.bot, sending({ name: web.name, url: web.url, to: who.name, phone: who.phone, messages }), files));
			}
			case 'reaccionar': {
				const who = crm.contact(chore.contact);
				const web = webs.find((one) => one.channel === who?.channel);
				const said = crm.talkOf(chore.contact)?.said.find((one) => one.id === chore.said);
				if (!who || !web || !said) return { did: false, why: 'Ese mensaje ya no está' };
				return this.#outcome(chore, await this.#turn(chore.bot, reacting({ name: web.name, url: web.url, to: who.name, emoji: chore.emoji, off: chore.off, text: gistOf(said) })));
			}
			case 'entrar': {
				const web = webs.find((one) => one.channel === chore.channel)!;
				const got = await this.#turn(chore.bot, checking({ name: web.name, url: web.url }));
				const link = this.#linkOf(chore);
				if (link) Object.assign(link, { inside: !!got.inside || !!link.quick?.on, trouble: undefined, ...(got.account && { account: got.account }) });
				if (got.inside && crm.reads(chore.bot, chore.channel)) crm.look(chore.bot, chore.channel);
				return { did: true };
			}
			case 'listar': {
				const web = webs.find((one) => one.channel === chore.channel)!;
				const its = this.#linkOf(chore);
				if (its && !its.reads) await this.#clean(chore.bot, its);
				const got = await this.#turn(chore.bot, listing({ name: web.name, url: web.url }));
				const link = this.#linkOf(chore);
				if (link) Object.assign(link, got.inside === false ? { inside: false } : { late: got.late, pending: { at: Date.now(), chats: got.pending ?? [] } });
				return { did: true };
			}
			case 'historial': {
				const who = crm.contact(chore.contact);
				const [first] = crm.talkOf(chore.contact)?.said ?? [];
				const web = webs.find((one) => one.channel === who?.channel);
				if (!who || !first || !web) return { did: false, why: 'Ese chat ya no está' };
				const got = await this.#turn(chore.bot, recalling({ name: web.name, url: web.url, to: who.name, phone: who.phone, first: gistOf(first), at: first.at }));
				if (got.inside === false) return { did: false, why: `La sesión de ${web.name} está cerrada` };
				if (!got.chats[0]) return { did: false, why: got.why ?? 'No encontró ese chat' };
				crm.recalled(who.id, got.chats[0]);
				return { did: true };
			}
			case 'contestar':
				await this.#ponder(chore.bot, chore.channel, chore.contacts);
				return { did: true };
			case 'revisar':
				await this.#review(chore.bot, chore.channel);
				return { did: true };
			case 'leer': {
				const site = siteOf(chore.site);
				const got = await this.#turn(chore.bot, lookingAds({ name: site.name, url: site.url }));
				crm.tookAds(chore.site, got);
				return { did: true };
			}
			case 'anuncio': {
				const ad = crm.ad(chore.ad);
				if (!ad) return { did: false, why: 'Ese anuncio ya no está' };
				const site = siteOf(ad.site);
				return this.#outcome(chore, await this.#turn(chore.bot, tuning({ name: site.name, url: site.url, ad: ad.name, ...chore.change })));
			}
			case 'publicar': {
				const post = crm.post(chore.post);
				if (!post) return { did: false, why: 'Esa publicación ya no está' };
				const product = post.product ? crm.product(post.product) : undefined;
				const src = post.photo ?? product?.photos[0];
				const photo = await fileOf(src, 'publicacion');
				if (src && !photo) return { did: false, why: 'Su foto está en el equipo desde el que la elegiste' };
				const where = post.outlet === 'WhatsApp' ? 'los estados de WhatsApp (https://web.whatsapp.com)' : post.outlet;
				return this.#outcome(chore, await this.#turn(chore.bot, posting({ outlet: where, text: post.text, photo: !!photo, product: product && `${product.name}, $ ${product.price.toLocaleString('es-CO')}` }), photo ? [photo] : []));
			}
			case 'tarea': {
				const job = crm.job(chore.job);
				if (!job) return { did: false };
				const who = job.contact ? crm.contact(job.contact) : undefined;
				const text = [
					guide,
					`<crm>\n${brief(crm.data, job.bot)}\n</crm>`,
					...(who ? [`<cliente_del_que_se_habla>\n${aboutClient(crm.data, { contact: who.id, name: who.name, said: [] })}\n</cliente_del_que_se_habla>`] : []),
					`Tarea programada: ${job.task}`,
					who ? `Es de ${who.name}: si hay que escribirle, propón el mensaje, no lo envíes.` : 'Haz la tarea y cuenta el resultado en pocas líneas.'
				].join('\n\n');
				const said = await heart.turn(job.bot, planned, text, { most });
				const got = report(said);
				for (const wish of got?.wishes ?? []) crm.wish(job.bot, wish);
				crm.ranJob(job.id, wantsScreen(said) ? `No se pudo hacer. ${unlit}.` : spoken(said) || (got?.wishes.length ? 'Te dejé lo que propongo en «Hoy».' : 'Hecho, sin nada que contar.'));
				return { did: true };
			}
		}
	}

	/** Lo que se le encargó antes en ese chat, a medias o no, no debe contar: podría seguir con ello. Si no se puede limpiar, no se lee. */
	async #clean(bot: string, link: Link): Promise<void> {
		if (link.clean) return;
		await heart.afresh(bot, desk);
		link.clean = true;
	}
	/** A quiénes contesta por ese canal, y la guía de venta cuando toca recordársela. */
	#manner(bot: Bot, link: Link) {
		const held = crm.data.talks.filter((talk) => talk.who !== bot.id).map((talk) => crm.contact(talk.contact)).filter((one) => one?.channel === link.channel).map((one) => one!.name);
		const answers = bot.paused || !link.on ? ('nadie' as const) : link.test ? (link.only.length ? link.only : ('nadie' as const)) : ('todos' as const);
		const told = heart.told(bot.id, desk);
		const since = told.length - 1 - told.findLastIndex((text) => text.includes('<como_vendes>'));
		const guide = answers !== 'nadie' && (since >= reminded || !told.some((text) => text.includes('<como_vendes>'))) ? `<como_vendes>\n${selling.map((one) => `- ${one}`).join('\n')}\n</como_vendes>` : undefined;
		return { answers, guide, ...(held.length && answers === 'todos' && { except: held.slice(0, 40) }) };
	}

	/** Lo que hace el navegador automatizado. Nada, si no pudo y no mandó nada: entonces lo hace el bot. */
	async #hurry(chore: Chore, all: Chore[]): Promise<{ did: boolean; why?: string; unsure?: boolean } | undefined> {
		const seat = $state.snapshot(crm.data.seat);
		if (!seat) return;
		if (chore.does === 'listar') {
			await quick.ready(seat);
			const rows = await quick.chats(seat);
			const link = this.#linkOf(chore);
			if (link) Object.assign(link, { late: undefined, pending: { at: Date.now(), chats: rows.filter((one) => one.unread && !one.muted).map((one) => ({ name: one.name, unread: one.unread, when: one.time })) } });
			return { did: true };
		}
		if (chore.does === 'revisar') {
			if (crm.reads(chore.bot, chore.channel)) await this.#skim(chore.bot, chore.channel);
			return { did: true };
		}
		if (chore.does !== 'enviar' && chore.does !== 'historial' && chore.does !== 'reaccionar') return;
		const who = crm.contact(chore.contact);
		const talk = crm.talkOf(chore.contact);
		if (!who || !talk) return { did: false, why: 'Ese chat ya no está' };
		let name: string;
		try {
			await quick.ready(seat);
			// Con dos chats que se llaman igual no se adivina a cuál va.
			const its = (await quick.chats(seat)).filter((one) => same(one.name, who));
			if (its.length > 1) return;
			// Si no está entre los que se ven, el programa baja a buscarlo por su nombre.
			name = its[0]?.name ?? who.name;
		} catch (wrong) {
			if (wrong instanceof Shut) this.#shut(wrong.message);
			return;
		}
		if (chore.does === 'historial') {
			const chat = await quick.past(seat, name);
			crm.recalled(who.id, { name: who.name, phone: who.phone, heard: heardIn(chat.messages), older: chat.more });
			return { did: true };
		}
		if (chore.does === 'reaccionar') {
			const wa = talk.said.find((one) => one.id === chore.said)?.wa;
			if (!wa) return;
			try {
				await quick.react(seat, name, wa, chore.emoji);
				return { did: true };
			} catch (wrong) {
				if (wrong instanceof Refused) return;
				throw new Unsure(wrong instanceof Error ? wrong.message : undefined);
			}
		}
		// Cada mensaje queda apuntado en cuanto sale: si el siguiente falla, este no se repite.
		while (all.length) {
			const [one] = all;
			const said = one.does === 'enviar' ? talk.said.findLast((it) => it.id === one.said) : undefined;
			let part = 0;
			try {
				const parts = said ? await partsOf(said) : [];
				if (!parts) return;
				let wa: string | undefined;
				const to = said?.to ? talk.said.find((it) => it.id === said.to)?.wa : undefined;
				for (const each of parts) {
					wa = await quick.send(seat, name, { ...each, ...(to && !part && !each.file && { to }) });
					part++;
				}
				const now = crm.talkOf(chore.contact)?.said.findLast((it) => it.id === said?.id);
				if (now && wa) now.wa = wa;
			} catch (wrong) {
				if (!part && unsent(wrong)) return;
				const why = wrong instanceof Error ? wrong.message : undefined;
				crm.settle(one, { did: false, unsure: true, why: part ? 'Salió solo una parte' : why });
				all.shift();
				// Lo que iba detrás tampoco se manda a ciegas.
				return { did: false, why: 'No salió el mensaje anterior' };
			}
			crm.settle(one, said ? { did: true } : { did: false, why: 'El mensaje ya no está' });
			all.shift();
		}
		return { did: true };
	}
	#shut(why: string) {
		for (const bot of crm.data.bots) for (const link of bot.links ?? []) if (link.quick?.on) link.trouble = why;
	}

	/** Cuándo se miró por última vez la lista de cada bot, y el chat que quedó abierto ahí: lo que llega a ese no sale como sin leer. */
	readonly #looked = new Map<string, { at: number; open?: string; read: number }>();
	#watch(id: string, link: Link) {
		const lane = laneOf(id, true);
		const last = this.#looked.get(id);
		if (this.#busy.has(lane) || Date.now() - (last?.at ?? 0) < (link.trouble ? 60_000 : 8000)) return;
		this.#busy.add(lane);
		void this.#skim(id, link.channel)
			.catch((wrong) => {
				const now = crm.data.bots.find((one) => one.id === id)?.links?.find((one) => one.channel === link.channel);
				const why = wrong instanceof Error ? wrong.message : 'El modo rápido no contestó';
				if (now && now.trouble !== why) now.trouble = why;
			})
			.finally(() => {
				this.#looked.set(id, { read: 0, ...this.#looked.get(id), at: Date.now() });
				this.#busy.delete(lane);
			});
	}
	/** Mira la lista, abre lo que toca, lo registra y le deja al bot solo lo de pensar. */
	async #skim(id: string, channel: Web) {
		const linkNow = () => crm.data.bots.find((one) => one.id === id)?.links?.find((one) => one.channel === channel);
		const link = linkNow();
		const seat = $state.snapshot(crm.data.seat);
		if (!link?.quick?.on || !link.reads || !seat) return;
		const { quick: had, reads } = link;
		await quick.ready(seat);
		// Con varios bots en la misma cuenta, el chat que ya lleva otro lo lee ese.
		const theirs = crm.data.bots.filter((one) => one.id !== id && !one.paused && one.links?.some((it) => it.channel === channel && it.quick?.on && it.reads));
		const others = crm.data.contacts.filter((one) => one.channel === channel && theirs.some((bot) => bot.id === crm.talkOf(one.id)?.via));
		const rows = (await quick.chats(seat)).filter((row) => !others.some((one) => same(row.name, one)));
		const whose = crm.data.contacts.filter((one) => one.channel === channel && crm.talkOf(one.id));
		const knows = (name: string) => whose.some((one) => same(name, one));
		// Uno que se eligió y no asoma en la lista: se busca una vez.
		const far = reads.chats.filter((name) => !rows.some((row) => plain(row.name) === plain(name)) && !knows(name) && !had.seen?.[keyOf(name)]);
		const { open, skipped } = sorting({ rows, reads, seen: had.seen, knows, ignored: link.ignored });
		const last = this.#looked.get(id);
		if (last?.open && !open.includes(last.open) && rows.some((one) => one.name === last.open) && knows(last.open) && Date.now() - last.read > 30_000) open.push(last.open);
		open.push(...far);
		const waits: string[] = [];
		const lost: string[] = [];
		const read: string[] = [];
		for (const name of open.slice(0, 12)) {
			// Un mensaje que espera salir va primero, y si la persona lo detuvo o cambió qué se abre, no se sigue.
			if (!crm.reads(id, channel) || linkNow()?.reads?.since !== reads.since || (crm.data.chores ?? []).some((one) => one.bot === id && one.does === 'enviar' && one.at <= Date.now() && !one.since && this.#swift(one))) break;
			const known = knows(name);
			let chat: Awaited<ReturnType<typeof quick.read>>;
			try {
				chat = await quick.read(seat, name, known ? 20 : 30);
			} catch (wrong) {
				if (!far.includes(name) || !(wrong instanceof Refused)) throw wrong;
				lost.push(name);
				continue;
			}
			read.push(name);
			this.#looked.set(id, { at: Date.now(), open: name, read: Date.now() });
			if (chat.group) continue;
			const who = whose.find((one) => same(name, one));
			const heard = heardIn(chat.messages);
			const said = crm.hear(id, channel, { name: who?.name ?? name, phone: who?.phone || (/[a-z]/i.test(name) ? '' : name), heard, older: known ? undefined : chat.messages.length >= 30 });
			if (said) waits.push(said);
		}
		const now = linkNow();
		if (!now?.quick || now.reads?.since !== reads.since) return;
		const left = open.filter((one) => !read.includes(one));
		const seen = { ...seenIn(asRead(rows, read), left, had.seen), ...Object.fromEntries(lost.map((name) => [keyOf(name), 'no'])) };
		// Solo se guarda si cambió algo: la lista se mira cada pocos segundos.
		if (JSON.stringify(seen) !== JSON.stringify(now.quick.seen)) now.quick.seen = seen;
		if (now.trouble || now.late || read.length || Date.now() - (now.seen ?? 0) > 120_000) Object.assign(now, { seen: Date.now(), trouble: undefined, late: undefined });
		if (skipped.length || read.length) now.skipped = [...skipped, ...(now.skipped ?? []).filter((one) => !skipped.some((it) => plain(it.name) === plain(one.name)))].filter((one) => !read.some((it) => plain(it) === plain(one.name))).slice(0, 15);
		if (waits.length) crm.ponder(id, channel, waits);
	}
	/** Con los mensajes ya registrados, el bot solo piensa: ni abre el navegador ni envía nada. */
	async #ponder(id: string, channel: Web, contacts: string[]) {
		const bot = crm.data.bots.find((one) => one.id === id);
		const link = bot?.links?.find((one) => one.channel === channel);
		if (!bot || !link || bot.paused) return;
		if (link.clean === false) await this.#clean(id, link);
		const chats = contacts.flatMap((one) => {
			const who = crm.contact(one);
			const said = crm.talkOf(one)?.said.slice(-14) ?? [];
			return who && said.at(-1)?.by === 'cliente' ? [{ who, name: who.name, lines: said.map((it) => `${it.by === 'cliente' ? 'Cliente' : 'Negocio'}: ${gistOf(it)}`) }] : [];
		});
		if (!chats.length) return;
		const { answers, except, guide } = this.#manner(bot, link);
		const got = await this.#turn(id, answering({ name: webs.find((one) => one.channel === channel)!.name, chats: chats.map(({ name, lines }) => ({ name, lines })), answers, except, guide }));
		for (const chat of got.chats) {
			const its = chats.find((one) => plain(one.name) === plain(chat.name));
			if (its) crm.hear(id, channel, { ...chat, name: its.who.name, phone: its.who.phone, heard: [] });
		}
		for (const wish of got.wishes) crm.wish(id, wish);
	}

	async #review(id: string, channel: Web) {
		const bot = crm.data.bots.find((one) => one.id === id);
		const link = bot?.links?.find((one) => one.channel === channel);
		const web = webs.find((one) => one.channel === channel)!;
		if (!bot || !link?.reads) return;
		if (link.clean === false) await this.#clean(id, link);
		const reads = link.reads;
		const known = crm.talks.filter((talk) => crm.contact(talk.contact)?.channel === channel).slice(0, 40).map((talk) => ({ name: crm.contact(talk.contact)!.name, last: talk.said.length ? `${talk.said.at(-1)!.by === 'cliente' ? 'cliente' : 'negocio'}: ${gistOf(talk.said.at(-1)!)}` : 'nada' }));
		const got = await this.#turn(id, reviewing({ reads, channel, name: web.name, url: web.url, known, ...this.#manner(bot, link), ...(link.ignored?.length && { ignored: link.ignored.slice(-40) }) }));
		const now = crm.data.bots.find((one) => one.id === id)?.links?.find((one) => one.channel === channel);
		if (!now) return;
		Object.assign(now, { seen: Date.now(), trouble: undefined, late: got.inside === false ? undefined : got.late, ...(got.account && { account: got.account }), ...(got.inside !== undefined && { inside: got.inside }) });
		if (got.inside === false) return;
		// Lo que dejó sin abrir, menos lo que ya se trajo o la persona no quiere ver.
		const seen = [...got.chats.map((one) => one.name), ...(now.ignored ?? [])].map(plain);
		now.skipped = lately(reads, got.skipped ?? []).filter((one) => !seen.includes(plain(one.name)));
		for (const chat of got.chats) if (within(reads, chat)) crm.hear(id, channel, chat);
		for (const wish of got.wishes) crm.wish(id, wish);
	}

	/** Lo del negocio y el catálogo, en las reglas de cada bot: así lo saben también cuando se les habla desde Vendebot. */
	#taught = new Map<string, string>();
	#teaching = false;
	#wanted?: { text: string; since: number };
	async #teach() {
		if (this.#teaching) return;
		const business = crm.data.business ? aboutBusiness(places.here.name, crm.data.business) : [];
		const catalogs = aboutCatalog(crm.trade.catalog.title, crm.data.products ?? []);
		// Se espera a que se deje de escribir.
		const text = JSON.stringify([business, catalogs[0]]);
		if (this.#wanted?.text !== text) return void (this.#wanted = { text, since: Date.now() });
		if (Date.now() - this.#wanted.since < 6000) return;
		this.#teaching = true;
		try {
			for (const bot of heart.bots) {
				const lines = bot.rules.split('\n').filter((one) => one.trim());
				const isOurs = (line: string) => line.startsWith(`[${marks.business}] `) || (catalogs[0].length > 0 && line.startsWith(`[${marks.catalog}] `));
				const theirs = lines.filter((one) => !isOurs(one));
				const wanted = (catalog: string[]) => [...theirs, ...business.map((one) => `[${marks.business}] ${one}`), ...catalog.map((one) => `[${marks.catalog}] ${one}`)].join('\n').replace(/\r/g, '');
				const rules = catalogs.map(wanted).find((one) => one.length < 19_500);
				if (!rules || rules === lines.join('\n') || this.#taught.get(bot.id) === rules) continue;
				this.#taught.set(bot.id, rules);
				await heart.rule(bot.id, rules).catch(() => undefined);
			}
		} finally {
			this.#teaching = false;
		}
	}
}

/** Lo más que pesa un archivo que se le pasa al programa: lo que pase de ahí lo lleva el bot. */
const heaviest = 8 * 1024 * 1024;
const base64 = (file: Blob) =>
	new Promise<string>((done, fail) => {
		const reader = new FileReader();
		reader.onload = () => done(String(reader.result).split(',', 2)[1] ?? '');
		reader.onerror = () => fail(reader.error);
		reader.readAsDataURL(file);
	});
/** WhatsApp toma una foto en WebP por un sticker: se le da en JPEG. */
async function asPhoto(file: File): Promise<File> {
	if (file.type === 'image/jpeg' || file.type === 'image/png') return file;
	const picture = await createImageBitmap(file);
	const canvas = Object.assign(document.createElement('canvas'), { width: picture.width, height: picture.height });
	const brush = canvas.getContext('2d')!;
	brush.fillStyle = '#fff';
	brush.fillRect(0, 0, canvas.width, canvas.height);
	brush.drawImage(picture, 0, 0);
	const made = await new Promise<Blob | null>((done) => canvas.toBlob(done, 'image/jpeg', 0.88));
	return made ? new File([made], `${file.name.replace(/\.[^.]+$/, '')}.jpg`, { type: 'image/jpeg' }) : file;
}
/** Un mensaje, en lo que sale por separado: su texto, o sus archivos con el texto de pie. Nada, si alguno no está en este equipo o pesa de más. */
async function partsOf(one: Said): Promise<Sent[] | undefined> {
	const files: { file: File; mute: boolean }[] = [];
	for (const media of one.media ?? []) {
		if (media.kind === 'contacto' || media.kind === 'lugar') continue;
		const photo = media.kind === 'producto' ? crm.product(media.id)?.photos[0] : undefined;
		if (media.kind === 'producto' && !photo) continue;
		const file = await fileOf(media.kind === 'producto' ? photo : media.src, media.kind === 'archivo' ? media.name : media.kind === 'audio' ? 'nota-de-voz' : media.kind);
		if (!file || file.size > heaviest) return;
		files.push({ file: media.kind === 'foto' || media.kind === 'producto' ? await asPhoto(file) : file, mute: media.kind === 'audio' || media.kind === 'sticker' });
	}
	const text = textOf(one);
	const titled = files.findIndex((it) => !it.mute);
	const sent: Sent[] = [];
	for (const [nth, { file }] of files.entries()) sent.push({ text: nth === titled ? text : '', file: { name: file.name, type: file.type.split(';')[0], data: await base64(file) } });
	return text && titled < 0 ? [{ text }, ...sent] : sent;
}
/** Lo que dice un mensaje al salir, con lo que lleva que también son palabras. */
function textOf(one: Said): string {
	const more = (one.media ?? []).map((media) => {
		if (media.kind === 'contacto') return `${media.name}\n${media.phone}`;
		if (media.kind === 'lugar') return `${media.name}\n${media.place}`;
		const product = media.kind === 'producto' ? crm.product(media.id) : undefined;
		return product && `${product.name}\n$ ${product.price.toLocaleString('es-CO')}${product.about ? `\n${product.about}` : ''}`;
	});
	return [one.text, ...more].filter(Boolean).join('\n\n');
}
/** Un bot hace una cosa a la vez en su navegador. El automatizado es uno solo, para todos. */
const laneOf = (bot: string, swift?: boolean) => (swift ? 'rapido' : bot);
/** Terminó sin dar el resultado: suele ser que alguien lo detuvo. */
class Unfinished extends Unsure {}
const unlit = 'Su navegador está sin activar: ábrelo en Bots y actívalo';
/** Lo que solo mira: si se corta, se puede volver a hacer sin más. */
const looks: Chore['does'][] = ['revisar', 'leer', 'entrar', 'listar', 'historial', 'contestar'];
/** Lo que lee de los chats: en pausa, nada de esto. */
const reading: Chore['does'][] = ['revisar', 'listar', 'historial', 'contestar'];
const order: Chore['does'][] = ['enviar', 'contestar', 'entrar', 'listar', 'historial', 'reaccionar', 'anuncio', 'publicar', 'tarea', 'leer', 'revisar'];
const rank = (one: Chore) => order.indexOf(one.does);
export const work = new Work();
