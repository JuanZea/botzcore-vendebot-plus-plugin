import { untrack } from 'svelte';
import { plain } from '../ui/plain';
import { desk, heart, planned, Unsure } from '../shell/heart.svelte';
import { selling } from '../shell/selling';
import { aboutClient, brief } from './brief';
import { crm } from './crm.svelte';
import { fileOf } from './files';
import { gistOf, named } from './gist';
import { places } from './places.svelte';
import { aboutBusiness, aboutCatalog, checking, guide, lately, lookingAds, marks, posting, reacting, report, reviewing, sending, spoken, tuning, type Report, given, listing, recalling, wantsScreen, within } from './protocol';
import { siteOf, webs, type Chore, type Link, type Web } from './types';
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
				if (!one.since || this.#busy.has(one.bot)) continue;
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
				if (!bot.paused) for (const link of bot.links ?? []) if (crm.reads(bot.id, link.channel) && now - (link.seen ?? 0) > every) crm.look(bot.id, link.channel);
				// En pausa no lee, y si estaba en ello, para.
				const under = bot.paused && crm.data.chores?.find((one) => one.bot === bot.id && one.since && reading.includes(one.does));
				if (under && this.#halted !== under.id) {
					this.#halted = under.id;
					crm.halt(bot.id);
				}
				if (this.#busy.has(bot.id) || crm.holds(bot.id)) continue;
				const its = (crm.data.chores ?? []).filter((one) => one.bot === bot.id && one.at <= now && !one.since && !(bot.paused && reading.includes(one.does)));
				// Lo que espera un cliente va antes que leer.
				const next = its.sort((a, b) => rank(a) - rank(b) || a.at - b.at)[0];
				if (next) void this.#do(next);
			}
			void this.#teach();
		});
	}

	/** Lo que ya se detuvo por estar el bot en pausa, para no pedirlo dos veces. */
	#halted = '';
	async #do(chore: Chore): Promise<void> {
		this.#busy.add(chore.bot);
		// Varios mensajes seguidos a la misma persona salen de una vez, en su orden.
		const now = Date.now();
		const all: Chore[] = chore.does === 'enviar' ? (crm.data.chores ?? []).filter((one) => one.does === 'enviar' && one.bot === chore.bot && one.contact === chore.contact && !one.since && one.at <= now) : [chore];
		const touches = !looks.includes(chore.does);
		try {
			for (const one of all) this.#mark(one, Date.now());
			// Sin haber guardado que se pidió, no se pide: otro equipo podría pedirlo también.
			if (touches) {
				await crm.sync();
				if (crm.unsaved || !(await this.#shift!.hold())) {
					for (const one of all) this.#mark(one, undefined);
					return;
				}
			}
			const out = await this.#ask(chore, all);
			for (const one of all) crm.settle(one, out);
		} catch (wrong) {
			const why = wrong instanceof Error ? wrong.message : 'El bot no lo consiguió';
			for (const one of all) crm.settle(one, { did: false, why, unsure: touches && wrong instanceof Unsure });
			if (chore.does === 'tarea') crm.ranJob(chore.job, `No se pudo hacer. ${why}`);
			this.#stumble(chore, why, wrong instanceof Unfinished);
		} finally {
			this.#busy.delete(chore.bot);
			void crm.sync();
		}
	}
	#mark(chore: Chore, since?: number) {
		const one = crm.data.chores?.find((it) => it.id === chore.id);
		if (one) one.since = since;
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
			if (link) Object.assign(link, { inside: false, trouble: undefined });
			return { did: false, why: 'La sesión está cerrada en su navegador' };
		}
		return got.did === undefined ? { did: false, unsure: true, why: got.why ?? 'El bot no dijo si lo hizo' } : { did: got.did, why: got.why };
	}

	async #ask(chore: Chore, all: Chore[]): Promise<{ did: boolean; why?: string; unsure?: boolean }> {
		// Pudo quedar encargado antes de una pausa, o de que se dijera qué puede abrir.
		if (chore.does === 'revisar' && !crm.reads(chore.bot, chore.channel)) return { did: true };
		if (chore.does !== 'tarea') await this.#ready(chore.bot, ['entrar', 'leer', 'listar', 'historial'].includes(chore.does));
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
					const words = [one.text];
					let its = 0;
					for (const media of one.media ?? []) {
						if (media.kind === 'producto') {
							const product = crm.product(media.id);
							if (!product) continue;
							words.push(`${product.name}\n$ ${product.price.toLocaleString('es-CO')}${product.about ? `\n${product.about}` : ''}`);
							const photo = await fileOf(product.photos[0], product.name);
							if (photo) files.push(photo), its++;
						} else if (media.kind === 'contacto') words.push(`${media.name}\n${media.phone}`);
						else if (media.kind === 'lugar') words.push(`${media.name}\n${media.place}`);
						else {
							const file = await fileOf(media.src, media.kind === 'archivo' ? media.name : media.kind === 'audio' ? 'nota-de-voz' : media.kind);
							if (!file) return { did: false, why: `${named(media)}: ese archivo está en el equipo desde el que lo elegiste` };
							files.push(file);
							its++;
						}
					}
					const to = one.to ? talk.said.find((said) => said.id === one.to) : undefined;
					messages.push({ text: words.filter(Boolean).join('\n\n'), files: its, ...(one.media?.some((it) => it.kind === 'audio') && { voice: true }), ...(to && { reply: gistOf(to) }) });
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
				if (link) Object.assign(link, { inside: !!got.inside, trouble: undefined, ...(got.account && { account: got.account }) });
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
	async #review(id: string, channel: Web) {
		const bot = crm.data.bots.find((one) => one.id === id);
		const link = bot?.links?.find((one) => one.channel === channel);
		const web = webs.find((one) => one.channel === channel)!;
		if (!bot || !link?.reads) return;
		if (link.clean === false) await this.#clean(id, link);
		const reads = link.reads;
		const known = crm.talks.filter((talk) => crm.contact(talk.contact)?.channel === channel).slice(0, 40).map((talk) => ({ name: crm.contact(talk.contact)!.name, last: talk.said.length ? `${talk.said.at(-1)!.by === 'cliente' ? 'cliente' : 'negocio'}: ${gistOf(talk.said.at(-1)!)}` : 'nada' }));
		const held = crm.data.talks.filter((talk) => talk.who !== id).map((talk) => crm.contact(talk.contact)).filter((one) => one?.channel === channel).map((one) => one!.name);
		const answers = bot.paused || !link.on ? ('nadie' as const) : link.test ? (link.only.length ? link.only : ('nadie' as const)) : ('todos' as const);
		const told = heart.told(id, desk);
		const since = told.length - 1 - told.findLastIndex((text) => text.includes('<como_vendes>'));
		const lead = answers !== 'nadie' && (since >= reminded || !told.some((text) => text.includes('<como_vendes>'))) ? `<como_vendes>\n${selling.map((one) => `- ${one}`).join('\n')}\n</como_vendes>` : undefined;
		const got = await this.#turn(id, reviewing({ reads, channel, name: web.name, url: web.url, known, answers, ...(link.ignored?.length && { ignored: link.ignored.slice(-40) }), ...(held.length && answers === 'todos' && { except: held.slice(0, 40) }), guide: lead }));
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

/** Terminó sin dar el resultado: suele ser que alguien lo detuvo. */
class Unfinished extends Unsure {}
const unlit = 'Su navegador está sin activar: ábrelo en Bots y actívalo';
/** Lo que solo mira: si se corta, se puede volver a hacer sin más. */
const looks: Chore['does'][] = ['revisar', 'leer', 'entrar', 'listar', 'historial'];
/** Lo que lee de los chats: en pausa, nada de esto. */
const reading: Chore['does'][] = ['revisar', 'listar', 'historial'];
const order: Chore['does'][] = ['enviar', 'entrar', 'listar', 'historial', 'reaccionar', 'anuncio', 'publicar', 'tarea', 'leer', 'revisar'];
const rank = (one: Chore) => order.indexOf(one.does);
export const work = new Work();
