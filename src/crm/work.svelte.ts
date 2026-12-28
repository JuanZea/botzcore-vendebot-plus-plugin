import { untrack } from 'svelte';
import { plain } from '../ui/plain';
import { desk, heart, planned, Unsure } from '../shell/heart.svelte';
import { selling } from '../shell/selling';
import { aboutClient, brief } from './brief';
import { alerts } from '../shell/alerts.svelte';
import { crm } from './crm.svelte';
import { fileOf, onShelf, pictured } from './files';
import { gistOf, named } from './gist';
import { places } from './places.svelte';
import { onSchedule } from './plans';
import { faces } from './faces.svelte';
import { pause } from './pace';
import { lettersOf, quick, Refused, Shut, unsent, type Sent } from './quick.svelte';
import { asRead, heardIn, isNumber, keyOf, late, renamed, same, seenIn, sorting, unopened, type Row } from './skim';
import { aboutBusiness, aboutCatalog, answering, guide, lookingAds, marks, onAsking, posting, report, spoken, tuning, type Report, given, wantsScreen } from './protocol';
import { accountOf, carries, isWeb, ours, siteOf, webs, type Account, type Bot, type Chore, type Contact, type Link, type Said, type Skipped, type Web } from './types';
import { Shift, type Kept } from './vault';

// Lo que se hace de verdad mientras el CRM está abierto. Leer los canales y enviar lo aprobado va por las cuentas del negocio
// (quick.svelte.ts), sin que el bot toque nada: él solo piensa. Publicar, mirar los anuncios y las tareas programadas las hace él, de una
// en una, porque cada uno tiene una sola pantalla. Todo sale de `chores`. Con el CRM abierto en varios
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
		// Entre pestañas del mismo navegador, trabaja la que se ve: la escondida se lo deja en cuanto acaba lo que tenga a medias.
		const line = 'BroadcastChannel' in window ? new BroadcastChannel(`vendebot-plus:${place}`) : undefined;
		let wanted = false;
		let waiting = true;
		if (line) line.onmessage = () => (wanted = true);
		const yields = () => wanted && document.hidden && !this.#busy.size;
		// Un teléfono se duerme al salir de la app: deja el turno para que siga otro equipo sin esperar a que se le pase.
		const pocket = matchMedia('(pointer: coarse)').matches;
		const asleep = () => pocket && document.hidden;
		const hidden = () => {
			if (!asleep() || !this.here || this.#busy.size) return;
			this.here = crm.sender = false;
			void this.#shift?.leave().catch(() => undefined);
		};
		document.addEventListener('visibilitychange', hidden);
		// Al salir acaba lo de esta vez, aunque se vuelva a entrar enseguida.
		const gone = () => over.signal.aborted;
		const work = async () => {
			waiting = false;
			while (!gone()) {
				if (yields()) break;
				if (asleep() && !this.here) {
					await pause(1500);
					continue;
				}
				const mine = heart.standing === 'open' && (await this.#shift!.hold().catch(() => false));
				if (mine && !this.here) this.#resume();
				this.here = crm.sender = mine;
				// Sin línea se vuelve a mirar enseguida; con el turno en otro equipo, cada diez segundos; siendo de aquí, se renueva cada treinta.
				const rounds = mine ? 75 : heart.standing === 'open' ? 7 : 1;
				for (let nth = 0; nth < rounds && !gone() && !yields() && !(asleep() && !this.here); nth++) {
					if (this.here) this.#step();
					await pause(this.here ? 400 : 1500);
				}
			}
			this.here = crm.sender = false;
			wanted = false;
			waiting = true;
		};
		const turns = async () => {
			while (!gone()) {
				if ('locks' in navigator) await navigator.locks.request(`vendebot-plus:${place}`, { signal: over.signal }, work);
				else await work();
				// Lo acaba de dejar: que lo tome quien lo pidió.
				await pause(300);
			}
		};
		void turns().catch(() => undefined);
		// Lo que cambió en otro equipo, y lo que falte por guardar.
		const follow = async () => {
			while (!gone()) {
				if (waiting && !document.hidden) line?.postMessage('');
				// Quien trabaja se entera enseguida de lo que se envía desde otro equipo, y quien lo envió, de que salió.
				if (!document.hidden || this.here) void crm.sync().then(() => this.here && !gone() && this.#step());
				await pause(this.here ? 900 : crm.data.chores?.some((one) => one.does === 'enviar') ? 600 : 2500);
			}
		};
		void follow();
		return () => {
			this.#stopped = true;
			this.here = crm.sender = false;
			over.abort();
			line?.close();
			document.removeEventListener('visibilitychange', hidden);
			void this.#shift?.leave().catch(() => undefined);
		};
	}

	/** Lo que alguien dejó a medias. Leer se vuelve a hacer; de lo que cambia algo fuera no se sabe si llegó a salir. */
	#resume() {
		untrack(() => {
			for (const one of [...(crm.data.chores ?? [])]) {
				if (!one.since || this.#busy.has(laneOf(one))) continue;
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
			for (const bot of crm.data.bots) {
				// La lista se mira a menudo, que no le cuesta nada a nadie.
				if (!bot.paused) for (const link of bot.links ?? []) if (crm.reads(bot.id, link.channel)) this.#watch(bot.id, link);
				// En pausa no piensa, y si estaba en ello, para.
				const under = bot.paused && crm.data.chores?.find((one) => one.bot === bot.id && one.since && one.does === 'contestar');
				if (under && this.#halted !== under.id) {
					this.#halted = under.id;
					crm.halt(bot.id);
				}
				const its = (crm.data.chores ?? []).filter((one) => one.bot === bot.id && one.at <= now && !one.since && !(bot.paused && reading.includes(one.does)));
				// Lo que espera un cliente va antes que leer. Lo de las cuentas del negocio no espera al bot, ni a quien tenga su pantalla.
				its.sort((a, b) => rank(a) - rank(b) || a.at - b.at);
				for (const one of its) if (!this.#busy.has(laneOf(one)) && !(ours.includes(one.does) ? this.#taken(one) : crm.holds(bot.id))) void this.#do(one);
			}
			void this.#teach();
		});
	}

	/** Lo que ya se detuvo por estar el bot en pausa, para no pedirlo dos veces. */
	#halted = '';
	/** Si la persona tiene en la mano la página de esa cuenta: se espera a que la devuelva. */
	#taken(chore: Chore): boolean {
		const channel = channelOf(chore);
		const seat = channel && crm.seatOf(channel);
		return !!seat && quick.taken.has(seat.profile);
	}
	async #do(chore: Chore): Promise<void> {
		const lane = laneOf(chore);
		this.#busy.add(lane);
		// Varios mensajes seguidos a la misma persona salen de una vez, en su orden.
		const now = Date.now();
		const all: Chore[] = chore.does === 'enviar' ? (crm.data.chores ?? []).filter((one) => one.does === 'enviar' && one.bot === chore.bot && one.contact === chore.contact && !one.since && one.at <= now) : [chore];
		const touches = !looks.includes(chore.does);
		try {
			for (const one of all) this.#mark(one, Date.now());
			// Sin haber guardado que se pidió, no se pide: otro equipo podría pedirlo también.
			if (touches) {
				await crm.settled();
				if (crm.unsaved || !(await this.#shift!.hold())) {
					for (const one of all) this.#mark(one, undefined);
					return;
				}
			}
			const out = ours.includes(chore.does) ? await this.#hurry(chore, all) : await this.#ask(chore);
			for (const one of all) crm.settle(one, out);
			// Quien lo mandó desde otro equipo lo está esperando.
			if (chore.does === 'enviar') void crm.settled();
		} catch (wrong) {
			const why = wrong instanceof Error ? wrong.message : 'El bot no lo consiguió';
			for (const one of all) crm.settle(one, { did: false, why, unsure: touches && wrong instanceof Unsure });
			if (wrong instanceof Shut) this.#shut(channelOf(chore)!, why);
			if (chore.does === 'tarea') crm.ranJob(chore.job, `No se pudo hacer. ${why}`);
			this.#stumble(chore, why);
		} finally {
			this.#busy.delete(lane);
			void crm.sync();
		}
	}
	#mark(chore: Chore, since?: number) {
		const one = crm.data.chores?.find((it) => it.id === chore.id);
		if (one) one.since = since;
	}
	#linkOf = (chore: Chore) => {
		const channel = channelOf(chore);
		return crm.data.bots.find((one) => one.id === chore.bot)?.links?.find((one) => one.channel === channel);
	};
	#stumble(chore: Chore, why: string) {
		const link = this.#linkOf(chore);
		if (chore.does === 'revisar' && link) Object.assign(link, { seen: Date.now(), trouble: why });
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
	#outcome(got: Report): { did: boolean; why?: string; unsure?: boolean } {
		if (got.inside === false) return { did: false, why: 'La sesión está cerrada en su pantalla' };
		return got.did === undefined ? { did: false, unsure: true, why: got.why ?? 'El bot no dijo si lo hizo' } : { did: got.did, why: got.why };
	}

	/** Lo que hace el bot: pensar, y lo que va por su propia pantalla. */
	async #ask(chore: Chore): Promise<{ did: boolean; why?: string; unsure?: boolean }> {
		if (chore.does !== 'tarea' && chore.does !== 'contestar') await this.#ready(chore.bot, chore.does === 'leer');
		switch (chore.does) {
			case 'contestar':
				await this.#ponder(chore.bot, chore.channel, chore.contacts);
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
				return this.#outcome(await this.#turn(chore.bot, tuning({ name: site.name, url: site.url, ad: ad.name, ...chore.change })));
			}
			case 'publicar': {
				const post = crm.post(chore.post);
				if (!post) return { did: false, why: 'Esa publicación ya no está' };
				const product = post.product ? crm.product(post.product) : undefined;
				const src = post.photo ?? product?.photos[0];
				const photo = await fileOf(src, 'publicacion');
				if (src && !photo) return { did: false, why: 'Su foto está en el equipo desde el que la elegiste' };
				const where = post.outlet === 'WhatsApp' ? 'los estados de WhatsApp (https://web.whatsapp.com)' : post.outlet;
				return this.#outcome(await this.#turn(chore.bot, posting({ outlet: where, text: post.text, photo: !!photo, product: product && `${product.name}, $ ${product.price.toLocaleString('es-CO')}` }), photo ? [photo] : []));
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
			default:
				return { did: false };
		}
	}

	/** Lo que se le encargó antes en ese chat, a medias o no, no debe contar: podría seguir con ello. Si no se puede limpiar, no se lee. */
	async #clean(bot: string, link: Link): Promise<void> {
		if (link.clean) return;
		await heart.afresh(bot, desk);
		link.clean = true;
	}
	/** A quiénes contesta de los que acaban de escribir, que son los que lleva él, y la guía de venta cuando toca recordársela. */
	#manner(bot: Bot, link: Link | undefined, who: Contact[]) {
		const his = who.filter((one) => crm.owns(bot.id, one.id)).map((one) => one.name);
		const others = who.filter((one) => !crm.owns(bot.id, one.id)).map((one) => one.name);
		const answers = link?.on === false || !his.length ? ('nadie' as const) : others.length ? his : ('todos' as const);
		const told = heart.told(bot.id, desk);
		const since = told.length - 1 - told.findLastIndex((text) => text.includes('<como_vendes>'));
		const guide = answers !== 'nadie' && (since >= reminded || !told.some((text) => text.includes('<como_vendes>'))) ? `<como_vendes>\n${selling.map((one) => `- ${one}`).join('\n')}\n</como_vendes>` : undefined;
		return { answers, guide, others };
	}

	/** Lo que va por las cuentas del negocio, sin que el bot toque nada. */
	async #hurry(chore: Chore, all: Chore[]): Promise<{ did: boolean; why?: string; unsure?: boolean }> {
		const channel = channelOf(chore);
		const seat = channel && $state.snapshot(crm.seatOf(channel));
		if (!channel || !seat) return { did: false, why: channel ? `Falta entrar en ${accountOf(channel)}` : 'Ese chat ya no está' };
		if (chore.does === 'listar') {
			await quick.ready(seat, channel);
			const rows = await quick.chats(seat, channel);
			const link = this.#linkOf(chore);
			if (link) Object.assign(link, { trouble: undefined, pending: { at: Date.now(), chats: rows.filter((one) => one.unread && !one.muted).map((one) => ({ name: one.name, unread: one.unread, when: one.time })) } });
			return { did: true };
		}
		if (chore.does === 'revisar') {
			// Pudo quedar encargado antes de una pausa, o de que se dijera qué puede abrir.
			if (crm.reads(chore.bot, chore.channel)) await this.#skim(chore.bot, chore.channel);
			return { did: true };
		}
		if (chore.does !== 'enviar' && chore.does !== 'historial' && chore.does !== 'reaccionar') return { did: false };
		const who = crm.contact(chore.contact);
		const talk = crm.talkOf(chore.contact);
		if (!who || !talk) return { did: false, why: 'Ese chat ya no está' };
		await quick.ready(seat, channel);
		const its = (await quick.chats(seat, channel)).filter((one) => same(one.name, who));
		if (its.length > 1) return { did: false, why: `En ${channel} hay ${its.length} chats con ese nombre, y no se sabe cuál es: escríbele desde tu teléfono` };
		// Si no está entre los que se ven, el programa baja a buscarlo por su nombre.
		const name = its[0]?.name ?? who.name;
		if (chore.does === 'historial') {
			const chat = await quick.past(seat, channel, name);
			crm.recalled(who.id, { name: who.name, phone: who.phone, heard: heardIn(chat.messages), older: chat.more });
			return { did: true };
		}
		if (chore.does === 'reaccionar') {
			const wa = talk.said.find((one) => one.id === chore.said)?.wa;
			if (!wa) return { did: false, why: 'ese mensaje es de antes de conectar la cuenta' };
			try {
				await quick.react(seat, name, wa, chore.emoji);
				return { did: true };
			} catch (wrong) {
				if (wrong instanceof Refused) throw wrong;
				throw new Unsure(wrong instanceof Error ? wrong.message : undefined);
			}
		}
		// Cada mensaje queda apuntado en cuanto sale: si el siguiente falla, este no se repite.
		while (all.length) {
			const [one] = all;
			const said = one.does === 'enviar' ? talk.said.findLast((it) => it.id === one.said) : undefined;
			let part = 0;
			try {
				let wa: string | undefined;
				const to = said?.to ? talk.said.find((it) => it.id === said.to)?.wa : undefined;
				for (const each of said ? await partsOf(said, channel) : []) {
					const it = { ...each, ...(to && !part && !each.file && { to }) };
					wa = await quick.send(seat, channel, name, it).catch(async (wrong) => {
						// Sin haber salido nada, se intenta otra vez: la página a veces tarda en abrir el chat.
						if (!unsent(wrong) || /por este canal|solo se puede|varios chats|tienes el control/i.test(wrong.message)) throw wrong;
						await pause(1500);
						return quick.send(seat, channel, name, it);
					});
					part++;
				}
				const now = crm.talkOf(chore.contact)?.said.findLast((it) => it.id === said?.id);
				if (now && wa && !wa.startsWith('visible:')) now.wa = wa;
			} catch (wrong) {
				const why = wrong instanceof Error ? wrong.message : undefined;
				// La persona tomó la página justo ahora: sale cuando la devuelva.
				if (!part && wrong instanceof Refused && /tienes el control/i.test(wrong.message)) {
					for (const its of all.splice(0)) {
						const it = crm.data.chores?.find((had) => had.id === its.id);
						if (it) Object.assign(it, { since: undefined, at: Date.now() + 4000 });
					}
					return { did: false };
				}
				const none = !part && (unsent(wrong) || wrong instanceof Unready);
				crm.settle(one, { did: false, unsure: !none, why: part ? 'Salió solo una parte' : why });
				all.shift();
				// Lo que iba detrás tampoco se manda a ciegas.
				return { did: false, why: 'No salió el mensaje anterior' };
			}
			crm.settle(one, said ? { did: true } : { did: false, why: 'El mensaje ya no está' });
			all.shift();
		}
		return { did: true };
	}
	/** La cuenta se cerró: hasta que la persona vuelva a entrar, nadie lee ni envía por ella. */
	#shut(channel: Web, why: string) {
		for (const bot of crm.data.bots) for (const link of bot.links ?? []) if (accountOf(link.channel) === accountOf(channel)) Object.assign(link, { inside: false, trouble: why });
	}

	/** Cuándo se miró por última vez la lista de cada bot en cada canal, y el chat que quedó abierto ahí: lo que llega a ese no sale como sin leer. */
	readonly #looked = new Map<string, { at: number; open?: string; read: number }>();
	#watch(id: string, link: Link) {
		const lane = accountOf(link.channel);
		const key = `${id}|${link.channel}`;
		const last = this.#looked.get(key);
		const seat = crm.seatOf(link.channel);
		if (!seat || quick.taken.has(seat.profile) || this.#busy.has(lane) || (this.#posing && link.channel === 'WhatsApp') || Date.now() - (last?.at ?? 0) < (link.trouble ? 15_000 : link.channel === 'Zeller' ? 4000 : 2500)) return;
		this.#busy.add(lane);
		void this.#skim(id, link.channel)
			.catch((wrong) => {
				const now = crm.data.bots.find((one) => one.id === id)?.links?.find((one) => one.channel === link.channel);
				const why = wrong instanceof Error ? wrong.message : 'El navegador del negocio no contestó';
				if (wrong instanceof Shut) this.#shut(link.channel, why);
				else if (/tienes el control/i.test(why)) return;
				else if (now && now.trouble !== why) now.trouble = why;
			})
			.finally(() => {
				this.#looked.set(key, { read: 0, ...this.#looked.get(key), at: Date.now() });
				this.#busy.delete(lane);
				// En una pestaña escondida no hay ratos libres en que se guarde solo.
				if (document.hidden) void crm.sync();
			});
	}
	/** Los que no se dejaron abrir, y hasta cuándo no se vuelve a probar. */
	readonly #stuck = new Map<string, number>();
	/** Mira la lista, abre lo que toca, lo registra y le deja al bot solo lo de pensar. */
	async #skim(id: string, channel: Web) {
		const linkNow = () => crm.data.bots.find((one) => one.id === id)?.links?.find((one) => one.channel === channel);
		const link = linkNow();
		const seat = $state.snapshot(crm.seatOf(channel));
		if (!link?.quick || !link.reads || !seat) return;
		const { quick: had, reads } = link;
		const key = `${id}|${channel}`;
		await quick.ready(seat, channel);
		// Con varios bots en la misma cuenta, el chat que ya lleva otro lo lee ese.
		const theirs = crm.data.bots.filter((one) => one.id !== id && !one.paused && one.links?.some((it) => it.channel === channel && it.inside && it.reads));
		const others = crm.data.contacts.filter((one) => one.channel === channel && theirs.some((bot) => bot.id === crm.talkOf(one.id)?.via));
		const all = await quick.chats(seat, channel);
		const before = crm.around.get(channel) ?? [];
		crm.around.set(channel, all.map((row) => row.name));
		const rows = all.filter((row) => !others.some((one) => same(row.name, one)));
		const whose = crm.data.contacts.filter((one) => one.channel === channel && crm.talkOf(one.id));
		for (const one of whose) {
			const row = rows.find((it) => it.got && !it.typing && same(it.name, one));
			if (row) crm.arrive(one.id, { row });
		}
		const knows = (name: string) => whose.some((one) => same(name, one));
		// Uno que se eligió y no asoma en la lista: se busca una vez.
		const far = reads.chats.filter((name) => !rows.some((row) => plain(row.name) === plain(name)) && !knows(name) && !had.seen?.[keyOf(name)]);
		const { open, skipped } = sorting({ rows, reads, seen: had.seen, knows, ignored: link.ignored, all: channel !== 'WhatsApp', free: channel === 'Zeller', missed: !had.caught });
		const last = this.#looked.get(key);
		if (last?.open && !open.includes(last.open) && rows.some((one) => one.name === last.open && (one.tail === undefined || channel === 'WhatsApp' || channel === 'Zeller')) && knows(last.open) && Date.now() - last.read > 30_000) open.push(last.open);
		open.push(...far);
		if (channel === 'WhatsApp' && reads.what === 'nuevos') open.push(...renamed({ before, rows, seen: had.seen, mine: whose, ignored: link.ignored }).filter((name) => !open.includes(name)));
		// Los que se dejaron sin abrir y la persona pidió traer, primero.
		const asked = (link.skipped ?? []).filter((one) => one.wanted).map((one) => one.name);
		open.unshift(...asked.filter((name) => !open.includes(name)));
		const stuck = open.filter((name) => !asked.includes(name) && (this.#stuck.get(`${channel}|${name}`) ?? 0) > Date.now());
		const waits: string[] = [];
		const groups: string[] = [];
		const refused = new Map<string, string>();
		const lost: string[] = [];
		const read: string[] = [];
		for (const name of open.filter((one) => !stuck.includes(one)).slice(0, 12)) {
			// Un mensaje que espera salir va primero, y si la persona lo detuvo o cambió qué se abre, no se sigue.
			if (!crm.reads(id, channel) || linkNow()?.reads?.since !== reads.since || (crm.data.chores ?? []).some((one) => one.does === 'enviar' && one.at <= Date.now() && !one.since && laneOf(one) === accountOf(channel))) break;
			// La primera vez que se abre uno que acaba de escribir, solo cuenta lo nuevo.
			const known = knows(name) && !asked.includes(name);
			let chat: Awaited<ReturnType<typeof quick.read>>;
			try {
				chat = await quick.read(seat, channel, name, known ? 20 : 30);
			} catch (wrong) {
				if (!(wrong instanceof Refused)) throw wrong;
				if (!far.includes(name) && !asked.includes(name)) {
					// Uno que no se deja abrir no para a los demás: se vuelve a probar dentro de un rato.
					if (!unsent(wrong) || /tienes el control|inicia sesión|hay un aviso|la lista de chats no/i.test(wrong.message)) throw wrong;
					this.#stuck.set(`${channel}|${name}`, Date.now() + 60_000);
					continue;
				}
				if (asked.includes(name)) refused.set(name, `No se pudo traer. ${wrong.message}.`);
				else lost.push(name);
				continue;
			}
			read.push(name);
			this.#looked.set(key, { at: Date.now(), open: name, read: Date.now() });
			// Un grupo entra aquí solo si la persona lo abrió o lo eligió: los demás se quedan sin abrir.
			const chose = asked.includes(name) || knows(name) || reads.chats.some((one) => plain(one) === plain(name));
			if (chat.group && !(carries(channel).groups && chose)) {
				groups.push(name);
				crm.notOne(channel, name);
				continue;
			}
			const who = whose.find((one) => same(name, one));
			const all = heardIn(chat.messages);
			for (const one of all) {
				const picture = (one.kind === 'sticker' || one.kind === 'foto') && one.id ? chat.stickers?.[one.id] : undefined;
				if (picture) one.src = await pictured(`sticker-${one.id}`, picture);
			}
			const its = link.skipped?.find((one) => one.name === name);
			const heard = !known && (its || reads.what === 'nuevos') ? late(all, its?.from ?? its?.at ?? reads.since, rows.find((one) => one.name === name)?.unread) : all;
			const said = crm.hear(id, channel, { name: who?.name ?? name, phone: who?.phone || chat.phone || (isNumber(name) ? name : ''), heard, older: known || !carries(channel).past ? undefined : chat.messages.length >= 30 || heard.length < all.length, ids: all.flatMap((one) => one.id ?? []), ...(chat.group && { group: true }) });
			if (said) {
				waits.push(said);
				const last = crm.talkOf(said)?.said.at(-1);
				if (last) alerts.tell(channel, crm.contact(said)?.name ?? name, gistOf(last), last.at);
			}
			const now = crm.data.contacts.find((one) => one.channel === channel && same(name, one));
			if (now) crm.arrive(now.id, { raw: chat.messages });
			if (now && chat.photo) await faces.keep(now.id, chat.photo);
		}
		const now = linkNow();
		if (!now?.quick || now.reads?.since !== reads.since) return;
		// Las caras, sin prisa y de a pocas: se miran en la lista, sin abrir ningún chat.
		if (!open.length) await this.#faces(channel, rows, key);
		const left = open.filter((one) => !read.includes(one));
		const seen = { ...seenIn(asRead(rows, read), left, had.seen), ...Object.fromEntries(lost.map((name) => [keyOf(name), 'no'])) };
		// Solo se guarda si cambió algo: la lista se mira cada pocos segundos.
		if (JSON.stringify(seen) !== JSON.stringify(now.quick.seen)) now.quick.seen = seen;
		if (!now.quick.caught) now.quick.caught = true;
		if (now.trouble || read.length || Date.now() - (now.seen ?? 0) > 120_000) Object.assign(now, { seen: Date.now(), trouble: undefined });
		const shown = unopened({ had: $state.snapshot(now.skipped ?? []) as Skipped[], fresh: skipped, rows, read, groups, lost: refused });
		for (const one of shown) {
			const had = now.skipped?.find((it) => it.name === one.name);
			if (one.unread && !one.group && one.said && one.at && (had?.said !== one.said || (had.unread ?? 0) < one.unread)) alerts.tell(channel, one.name, one.said, one.at);
		}
		if (JSON.stringify(shown) !== JSON.stringify(now.skipped ?? [])) now.skipped = shown;
		// Piensa quien lleva cada chat. De los de la persona, quien los lee: ve si hay algo que proponerle.
		for (const one of waits) {
			const owner = crm.bot(crm.talkOf(one)?.who ?? 'yo');
			crm.ponder(owner && !owner.paused ? owner.id : id, channel, [one]);
		}
	}
	/** Cuándo se fue a por la última foto grande. */
	#posed = 0;
	/** Si se está sacando una ahora: mientras tanto no se mira la lista, que la haría esperar. */
	#posing = false;
	/** La foto de perfil de los clientes que ya están aquí, solo de quien la tiene. */
	async #faces(channel: Web, rows: Row[], key: string) {
		const seat = $state.snapshot(crm.seatOf(channel))!;
		// La grande está en la ficha de su chat: solo la de clientes sin nada por leer, y de una en una, que mientras tanto no se envía.
		if (channel === 'WhatsApp' && Date.now() - this.#posed > 15_000) {
			for (const row of rows) {
				const its = row.photo && !row.unread && !row.typing && crm.data.contacts.find((one) => one.channel === channel && same(row.name, one));
				if (!its || !crm.talkOf(its.id) || crm.coming(its) || !(await faces.wantsLarge(its.id))) continue;
				this.#posed = Date.now();
				this.#looked.set(key, { at: Date.now(), open: row.name, read: Date.now() });
				// Sin esperarla: si mientras tanto hay algo que mandar, el programa la deja para luego.
				this.#posing = true;
				void quick
					.portrait(seat, row.name)
					.then((got) => (got.later ? undefined : faces.keepLarge(its.id, got.photo ?? undefined)), () => faces.keepLarge(its.id))
					.finally(() => (this.#posing = false));
				return;
			}
		}
		let some = 0;
		for (const row of rows) {
			const who = crm.data.contacts.find((one) => one.channel === channel && same(row.name, one));
			if (!who || !crm.talkOf(who.id)) continue;
			if (!row.photo) {
				if (row.photo === false) await faces.drop(who.id);
				continue;
			}
			if (!faces.wants(who.id)) continue;
			await faces.keep(who.id, await quick.face(seat, channel, row.name).catch(() => undefined));
			if (++some >= 3) return;
		}
	}
	/** Con los mensajes ya registrados, el bot solo piensa: ni abre el navegador ni envía nada. */
	async #ponder(id: string, channel: Web, contacts: string[]) {
		const bot = crm.data.bots.find((one) => one.id === id);
		const link = bot?.links?.find((one) => one.channel === channel);
		if (!bot || bot.paused || link?.on === false) return;
		if (link?.clean === false) await this.#clean(id, link);
		const chats = contacts.flatMap((one) => {
			const who = crm.contact(one);
			const said = crm.talkOf(one)?.said.slice(-14) ?? [];
			// Lo que preguntó por él en un grupo, si ya le contestaron.
			const back = crm.askedFor(id, one);
			const asked = back?.after.length && back.group ? { group: back.group.name, lines: [`Tú preguntaste: ${gistOf(crm.talkOf(back.group.id)!.said.find((it) => it.id === back.its.said)!)}`, ...back.after.slice(-20).map((it) => `${it.from ?? 'Alguien'}: ${gistOf(it)}`)] } : undefined;
			return who && !who.group && (asked || said.at(-1)?.by === 'cliente') ? [{ who, name: who.name, asked, lines: said.map((it) => `${it.by === 'cliente' ? 'Cliente' : 'Negocio'}: ${gistOf(it)}`) }] : [];
		});
		if (!chats.length) return;
		const { answers, others, guide } = this.#manner(bot, link, chats.map((one) => one.who));
		const got = await this.#turn(id, answering({ name: webs.find((one) => one.channel === channel)!.name, chats: chats.map(({ name, lines, asked }) => ({ name, lines, asked })), groups: crm.groupsFor(id).map((one) => one.name), answers, others, guide }));
		for (const chat of got.chats) {
			const its = chats.find((one) => plain(one.name) === plain(chat.name));
			if (its) crm.hear(id, channel, { ...chat, name: its.who.name, phone: its.who.phone, heard: [], ...(its.asked && chat.reply && { settled: its.asked.group }) });
		}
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
				const isOurs = (line: string) => line.startsWith(`[${marks.business}] `) || line.startsWith(`[${marks.planned}] `) || line.startsWith(`[${marks.asks}] `) || (catalogs[0].length > 0 && line.startsWith(`[${marks.catalog}] `));
				const theirs = lines.filter((one) => !isOurs(one));
				const scheduled = (crm.data.jobs ?? []).some((one) => one.bot === bot.id && one.version && !one.done) ? [`[${marks.planned}] ${onSchedule}`] : [];
				const asks = crm.data.bots.find((one) => one.id === bot.id)?.waits ? [] : [`[${marks.asks}] ${onAsking}`];
				const wanted = (catalog: string[]) => [...theirs, ...asks, ...scheduled, ...business.map((one) => `[${marks.business}] ${one}`), ...catalog.map((one) => `[${marks.catalog}] ${one}`)].join('\n').replace(/\r/g, '');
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

/** Lo más que pesa un archivo que se le pasa al programa. */
const heaviest = 8 * 1024 * 1024;
/** WhatsApp toma una foto en WebP por un sticker, y los demás solo la toman en JPEG: se da en JPEG. */
async function asPhoto(file: File): Promise<File> {
	if (file.type === 'image/jpeg') return file;
	const picture = await createImageBitmap(file);
	const canvas = Object.assign(document.createElement('canvas'), { width: picture.width, height: picture.height });
	const brush = canvas.getContext('2d')!;
	brush.fillStyle = '#fff';
	brush.fillRect(0, 0, canvas.width, canvas.height);
	brush.drawImage(picture, 0, 0);
	const made = await new Promise<Blob | null>((done) => canvas.toBlob(done, 'image/jpeg', 0.88));
	return made ? new File([made], `${file.name.replace(/\.[^.]+$/, '')}.jpg`, { type: 'image/jpeg' }) : file;
}
/** No está listo para salir: no se intentó mandar nada. */
class Unready extends Error {}
/** Un mensaje, en lo que sale por separado: su texto, o sus archivos con el texto de pie. */
async function partsOf(one: Said, channel: Web): Promise<Sent[]> {
	const { files: any, photos } = carries(channel);
	const files: { file: File; mute: boolean; shelf?: string }[] = [];
	for (const media of one.media ?? []) {
		if (media.kind === 'contacto' || media.kind === 'lugar') continue;
		const photo = media.kind === 'producto' && photos ? crm.product(media.id)?.photos[0] : undefined;
		if (media.kind === 'producto' && !photo) continue;
		const src = media.kind === 'producto' ? photo : media.src;
		const called = media.kind === 'archivo' ? media.name : media.kind === 'audio' ? 'nota-de-voz' : media.kind;
		const pictures = media.kind === 'foto' || media.kind === 'producto';
		if (!any && !pictures) throw new Unready(`Por ${channel}, Plus solo envía texto y fotos`);
		if (!photos && media.kind !== 'audio' && media.kind !== 'archivo') throw new Unready(`Por ${channel}, Plus envía textos, audios y documentos: las fotos y los videos se mandan desde ${channel}`);
		// Lo que va tal cual ni pasa por aquí: ya está donde se envía, o viene de camino.
		const there = await onShelf(src);
		if (there && (!pictures || there.type === 'image/jpeg')) {
			const ending = there.type.startsWith('audio/mp4') ? 'm4a' : there.type === 'image/jpeg' ? 'jpg' : (there.type.split('/')[1]?.split(/[+;]/)[0] ?? 'bin');
			files.push({ file: new File([], called.includes('.') ? called : `${called}.${ending}`, { type: there.type }), mute: media.kind === 'audio' || media.kind === 'sticker', shelf: there.shelf });
			continue;
		}
		const file = await fileOf(src, called);
		if (!file) throw new Unready(`${named(media)} no llegó desde el equipo en que se eligió: abre Plus ahí y vuelve a enviarlo`);
		if (file.size > heaviest) throw new Unready(`${named(media)} pesa más de 8 MB: envíalo desde tu teléfono`);
		files.push({ file: pictures ? await asPhoto(file) : file, mute: media.kind === 'audio' || media.kind === 'sticker' });
	}
	const text = textOf(one);
	// Fuera de WhatsApp la foto y su texto son dos mensajes.
	const given = async ({ file, shelf }: (typeof files)[number]) => ({ name: file.name, type: file.type.split(';')[0], data: shelf ? '' : await lettersOf(file), ...(shelf && { shelf }) });
	if (!any) return [...(await Promise.all(files.map(async (one): Promise<Sent> => ({ text: '', file: await given(one) })))), ...(text ? [{ text }] : [])];
	const titled = files.findIndex((it) => !it.mute);
	const sent: Sent[] = [];
	for (const [nth, one] of files.entries()) sent.push({ text: nth === titled ? text : '', file: await given(one) });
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
const channelOf = (chore: Chore): Web | undefined => {
	const channel = 'channel' in chore ? chore.channel : 'contact' in chore ? crm.contact(chore.contact)?.channel : undefined;
	return isWeb(channel) ? channel : undefined;
};
/** Un bot hace una cosa a la vez, y con cada cuenta del negocio también se hace una. */
const laneOf = (chore: Chore): string | Account => (ours.includes(chore.does) ? accountOf(channelOf(chore) ?? 'WhatsApp') : chore.bot);
/** Terminó sin dar el resultado: suele ser que alguien lo detuvo. */
class Unfinished extends Unsure {}
const unlit = 'Su navegador está sin activar: ábrelo en Bots y actívalo';
/** Lo que solo mira: si se corta, se puede volver a hacer sin más. */
const looks: Chore['does'][] = ['revisar', 'leer', 'listar', 'historial', 'contestar'];
/** Lo que lee de los chats: en pausa, nada de esto. */
const reading: Chore['does'][] = ['revisar', 'listar', 'historial', 'contestar'];
const order: Chore['does'][] = ['enviar', 'contestar', 'listar', 'historial', 'reaccionar', 'anuncio', 'publicar', 'tarea', 'leer', 'revisar'];
const rank = (one: Chore) => order.indexOf(one.does);
export const work = new Work();
