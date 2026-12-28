import { untrack } from 'svelte';
import { heart, planned, words } from '../shell/heart.svelte';
import { crm } from './crm.svelte';
import { same } from './merge';
import { noteOf } from './note';
import { bare, jobOf, noted, noteMark, ours, planOf, writings, type Entry, type What } from './plans';
import type { Job } from './types';

// Las tareas programadas son las de la agenda de botzcore: allí se guardan, se ven y se hacen a su hora, también con Plus cerrado. Aquí se
// enseñan, se crean y se cambian, y se recoge lo que dejan. Donde botzcore no las acepta, las lleva Plus mientras está abierto, y pasan a él
// en cuanto las acepte. Hoy es así desde Vendebot: su motor solo programa a los bots que se abren en botzcore, y a los demás les dice que no
// están («missing», engine/src/server/mod.rs).

type View = { desktop: boolean; entries: Entry[] };
type Note = { key: string; revision: string; text: string; kind?: string };

/** Por qué botzcore no lo hizo, en palabras de la persona. */
const refusal = (why: string): string =>
	why === 'stale' ? 'Esta tarea acaba de cambiar en botzcore. Mírala y vuelve a intentarlo.'
	: why === 'unfit' ? 'Este bot ya tiene demasiadas tareas pendientes. Quita alguna antes.'
	: why === 'unsaid' ? 'botzcore no aceptó el texto o las fechas. Revísalos.'
	: why === 'denied' ? 'botzcore no deja programarle esto a este bot desde aquí. Mira en botzcore en qué máquina contesta y qué acceso tiene.'
	: why === 'busy' ? 'La está haciendo ahora: espera a que termine.'
	: words(why);

class Agenda {
	/** Si las lleva botzcore. Sin saberse aún, nada. */
	works = $state<boolean>();
	readonly #views = new Map<string, View>();
	readonly #looked = new Map<string, number>();
	/** Cuántas veces se le ha pedido algo a cada bot: lo que contesta una petición vieja no vale. */
	readonly #turns = new Map<string, number>();
	readonly #busy = new Set<string>();
	/** Lo eliminado aquí, por si se deshace. */
	readonly #dropped = new Map<string, Job>();
	/** Cuándo se miró la descripción de cada bot, y la que se está escribiendo. */
	readonly #described = new Map<string, number>();
	readonly #writing = new Map<string, { text: string; at: number }>();
	/** Mensajes que aún no se sabe de qué tarea son, y desde cuándo. */
	readonly #unclaimed = new Map<string, number>();
	readonly #notes = new Map<string, { note?: Note; text: string; at: number }>();
	#stopped = true;

	begin(): () => void {
		this.#stopped = false;
		const stop = heart.onAgenda((bot) => void this.#look(bot).catch(() => undefined));
		const timer = setInterval(() => untrack(() => this.#step()), 1500);
		return () => {
			this.#stopped = true;
			clearInterval(timer);
			stop();
		};
	}

	#step() {
		if (this.#stopped || heart.standing !== 'open' || !crm.ready) return;
		if (!heart.hasAgenda) this.works = false;
		if (!heart.hasAgenda && !heart.hasMind) return;
		for (const { id } of crm.data.bots) {
			if (this.#busy.has(id)) continue;
			this.#busy.add(id);
			void this.#tend(id)
				.catch(() => undefined)
				.finally(() => this.#busy.delete(id));
		}
	}

	async #ask(bot: string, change: { kind: string; [more: string]: unknown }): Promise<View> {
		const turn = (this.#turns.get(bot) ?? 0) + 1;
		this.#turns.set(bot, turn);
		const got = await heart.agenda<View>(bot, change);
		if ('refused' in got) {
			// Que el bot «no está», estando en la lista, es que aquí no se le puede programar. Un corte de la línea no dice nada de eso.
			const here = got.refused === 'missing' && heart.bots.some((one) => one.id === bot);
			if (change.kind === 'list' && (got.refused === 'elsewhere' || here || (got.refused === 'denied' && this.works === undefined))) this.works = false;
			throw new Error(refusal(got.refused));
		}
		this.works = true;
		if (this.#turns.get(bot) === turn && !this.#stopped) this.#take(bot, got.said);
		return got.said;
	}
	async #look(bot: string): Promise<View> {
		this.#looked.set(bot, Date.now());
		return this.#ask(bot, { kind: 'list' });
	}

	/** Pone aquí lo que hay en botzcore. */
	#take(bot: string, view: View) {
		untrack(() => {
			this.#views.set(bot, view);
			const jobs = (crm.data.jobs ??= []);
			const there = new Map(view.entries.filter(ours).map((one) => [one.id, one]));
			for (const [id, one] of there) {
				const at = jobs.findIndex((it) => it.id === id);
				// Lo cancelado que aquí no estaba no se trae: se quitó.
				if (this.#dropped.has(id) || (at < 0 && one.phase === 'cancelled')) continue;
				const now = jobOf(bot, one, heart.me, jobs[at]);
				if (at < 0) jobs.push(now);
				else if (!same($state.snapshot(jobs[at]), now)) jobs[at] = now;
			}
			// Lo que se quitó en botzcore. De lo terminado se guarda lo que dejó.
			const gone = (one: Job) => one.bot === bot && !!one.version && one.by === heart.me && !one.done && !there.has(one.id);
			if (jobs.some(gone)) crm.data.jobs = jobs.filter((one) => !gone(one));
		});
	}

	#entry = (job: Job): Entry | undefined => this.#views.get(job.bot)?.entries.find((one) => one.id === job.id);
	/** Si la programó quien está aquí: en botzcore cada persona lleva las suyas. */
	mine = (job: Job): boolean => !job.version || job.by === heart.me;

	/** La registra, o cambia la que se dice. Con lo que sabe Plus y botzcore no. */
	async #put(what: What, had?: Job): Promise<void> {
		const view = this.#views.get(what.bot) ?? (await this.#look(what.bot));
		const entry = had?.version && had.bot === what.bot ? view.entries.find((one) => one.id === had.id) : undefined;
		// Con escritorio y sin él son trabajos distintos: no se cambia uno por otro, se hace de nuevo.
		const keeps = entry && entry.desktop === view.desktop ? entry : undefined;
		const before = new Set(view.entries.map((one) => one.id));
		const session = keeps?.session ?? (await heart.session(what.bot, planned));
		const now = await this.#ask(what.bot, { kind: view.desktop ? 'desktop' : 'save', session, version: keeps?.version ?? null, plan: planOf(what, crm.contact(what.contact)?.name) });
		const made = keeps ? now.entries.find((one) => one.id === keeps.id) : now.entries.find((one) => !before.has(one.id) && bare(one.plan.task) === what.task.trim().slice(0, 2000));
		if (!made) throw new Error('botzcore no confirmó la tarea. Mira si quedó antes de repetirla.');
		const kept: Job = { ...what, id: made.id, runs: $state.snapshot(had?.runs) ?? [] };
		crm.data.jobs = [...(crm.data.jobs ?? []).filter((one) => one.id !== made.id && one.id !== had?.id), jobOf(what.bot, made, heart.me, kept)];
		if (entry && !keeps) await this.#ask(what.bot, { kind: 'cancel', version: entry.version });
		else if (had?.version && had.bot !== what.bot) {
			const old = this.#views.get(had.bot)?.entries.find((one) => one.id === had.id);
			if (old) await this.#ask(had.bot, { kind: 'cancel', version: old.version });
		}
	}

	/** Programa una tarea, o cambia la que se dice. */
	async plan(what: What, id?: string): Promise<void> {
		if (heart.standing !== 'open') throw new Error(words('away'));
		if (heart.hasAgenda && this.works === undefined) await this.#look(what.bot).catch(() => undefined);
		if (!heart.hasAgenda || this.works === false) return crm.plan(what, id);
		await this.#put(what, crm.job(id));
	}
	async hold(id: string, paused: boolean): Promise<void> {
		const job = crm.job(id);
		if (!job?.version) return crm.hold(id, paused);
		await this.#act(job, paused ? 'pause' : 'resume');
	}
	/** Que la haga ahora, sin mover cuándo le toca. */
	async run(id: string): Promise<void> {
		const job = crm.job(id);
		if (!job || job.doing) return;
		const phase = this.#entry(job)?.phase;
		// Lo que se hace en un escritorio, o está parado, botzcore no lo adelanta: se le pide al bot desde aquí.
		if (!job.version || job.desktop || !phase || !['active', 'done', 'failed'].includes(phase)) return crm.run(id);
		await this.#act(job, 'run');
	}
	async drop(id: string): Promise<void> {
		const job = crm.job(id);
		if (!job) return;
		const entry = job.version ? this.#entry(job) : undefined;
		if (entry) {
			this.#dropped.set(id, $state.snapshot(job) as Job);
			try {
				await this.#ask(job.bot, { kind: job.done ? 'remove' : 'cancel', version: entry.version });
			} catch (wrong) {
				this.#dropped.delete(id);
				throw wrong;
			}
		}
		crm.unplan(id);
	}
	async #act(job: Job, kind: string): Promise<void> {
		const entry = this.#entry(job) ?? (await this.#look(job.bot)).entries.find((one) => one.id === job.id);
		if (!entry) throw new Error('Esta tarea ya no está en botzcore.');
		await this.#ask(job.bot, { kind, version: entry.version });
	}

	/** Lo que hay que hacer de vez en cuando con lo de un bot. */
	async #tend(bot: string) {
		if (crm.sender && !this.#stopped) await this.#describe(bot);
		if (heart.hasAgenda && Date.now() - (this.#looked.get(bot) ?? 0) > 45_000) await this.#look(bot);
		if (!this.works) return;
		// Se deshizo lo de eliminarla: vuelve a la agenda.
		for (const [id, was] of this.#dropped) {
			const back = was.bot === bot ? crm.job(id) : undefined;
			if (!back) continue;
			this.#dropped.delete(id);
			if (was.done) continue;
			while (back.at <= Date.now() + 1000 && !back.done) crm.forward(back);
			if (back.done) continue;
			await this.#put($state.snapshot(back) as Job, $state.snapshot(back) as Job);
			if (was.paused) await this.hold(id, true);
		}
		// Lo que sigue lo hace uno solo de los equipos que tengan Plus abierto.
		if (!crm.sender || this.#stopped) return;
		await this.#bring(bot);
		await this.#rest(bot);
		await this.#gather(bot);
		await this.#remember(bot);
	}

	/**
	 * A qué se dedica un bot es su descripción en botzcore: la misma que se ve y se cambia allí, y por la que otros bots saben cuándo
	 * consultarle. Lo que se cambie aquí se le dice, y lo que se cambie allí se trae.
	 */
	async #describe(id: string) {
		const bot = crm.data.bots.find((one) => one.id === id);
		if (!bot || !heart.hasMind) return;
		const [now, does] = [Date.now(), bot.does.trim().slice(0, 600)];
		const changed = bot.described !== undefined && does !== bot.described;
		if (changed) {
			// Mientras se escribe, se espera.
			const was = this.#writing.get(id);
			if (was?.text !== does) return void this.#writing.set(id, { text: does, at: now + 2500 });
			if (now < was.at) return;
		} else if (now - (this.#described.get(id) ?? 0) < 45_000) return;
		this.#described.set(id, now);
		const got = await heart.mind<{ notes: Note[]; replica?: boolean }>(id, { kind: 'list' });
		if ('refused' in got || bot.does.trim().slice(0, 600) !== does) return;
		const note = got.said.notes.find((one) => one.kind === 'profile');
		const there = note?.text ?? '';
		if (!changed && (there || bot.described !== undefined || !does)) {
			if (there !== does) bot.does = there;
			bot.described = there;
			return;
		}
		if (got.said.replica) return;
		if (there !== does) {
			const refused = await heart.mind(id, does ? { kind: 'save', mode: 'profile', key: note?.key ?? '', revision: note?.revision ?? '', text: does } : { kind: 'remove', key: note!.key, revision: note!.revision });
			if ('refused' in refused) return void this.#writing.set(id, { text: does, at: Date.now() + 60_000 });
		}
		bot.described = does;
	}

	/** Las que Plus llevaba por su cuenta pasan a botzcore, una vez. Las de un negocio ajeno, cuando entre quien lo lleva. */
	async #bring(bot: string) {
		if (!heart.owns) return;
		for (const one of (crm.data.jobs ?? []).filter((it) => it.bot === bot && !it.version && !it.done)) {
			if (crm.running(one.id)) continue;
			// Si ya se registró y no dio tiempo a apuntarlo, es esa.
			const linked = new Set((crm.data.jobs ?? []).filter((it) => it.version && it.runs.length).map((it) => it.id));
			const twin = this.#views.get(bot)?.entries.find((it) => ours(it) && (it.phase === 'active' || it.phase === 'paused') && !linked.has(it.id) && bare(it.plan.task) === one.task.trim() && it.plan.rhythm === one.rhythm);
			if (twin) {
				crm.data.jobs = [...crm.data.jobs!.filter((it) => it.id !== one.id && it.id !== twin.id), jobOf(bot, twin, heart.me, $state.snapshot(one) as Job)];
				continue;
			}
			if (one.at <= Date.now() + 1000) crm.forward(one);
			if (one.done) continue;
			const was = $state.snapshot(one) as Job;
			await this.#put(was, was);
			const now = (crm.data.jobs ?? []).find((it) => it.version && it.bot === bot && it.task === was.task.trim() && it.at === was.at);
			if (was.paused && now) await this.hold(now.id, true);
		}
	}

	/** Un bot en pausa no hace lo programado: se para también en botzcore, y sigue al reanudarlo. */
	async #rest(bot: string) {
		const resting = !!crm.bot(bot)?.paused;
		for (const one of (crm.data.jobs ?? []).filter((it) => it.bot === bot && it.version && this.mine(it) && !it.done)) {
			const phase = this.#entry(one)?.phase;
			if (resting && phase === 'active') {
				one.rested = true;
				await this.#act(one, 'pause');
			} else if (!resting && one.rested) {
				one.rested = undefined;
				if (phase === 'paused') await this.#act(one, 'resume');
			}
		}
	}

	/** Lo que dejó lo programado, también con Plus cerrado: va al chat del bot, y lo que escribió para un cliente, a que se apruebe. */
	async #gather(bot: string) {
		const said = await heart.spokenIn(bot, planned);
		if (!said) return;
		const seen = (crm.data.gathered ??= {});
		const entries = this.#views.get(bot)?.entries ?? [];
		// La primera vez se empieza desde aquí, sin saltarse lo que dejó una tarea antes de mirar: lo demás ya se contó.
		if (seen[bot] === undefined) {
			const first = said.find((one) => entries.some((it) => it.message === one.id));
			seen[bot] = first ? first.at - 1 : (said.at(-1)?.at ?? 0);
			if (!first) return;
		}
		for (const [nth, one] of said.entries()) {
			if (one.at <= seen[bot]) continue;
			if (one.by === 'bot') {
				const its = entries.find((it) => it.message === one.id);
				const asked = said.slice(0, nth).findLast((it) => it.by === 'person');
				// Lo que le contesta a Plus en ese mismo chat no es de la agenda.
				if (its || !asked || one.at - asked.at > 35 * 60_000) {
					// El mensaje puede llegar antes de que la agenda diga de qué tarea es: se le da un momento, y se vuelve a mirar.
					if (!its) {
						const since = this.#unclaimed.get(one.id) ?? Date.now();
						this.#unclaimed.set(one.id, since);
						if (Date.now() - since < 12_000) return void (await this.#look(bot));
					}
					this.#unclaimed.delete(one.id);
					const job = its && crm.job(its.id);
					if (job) crm.ranJob(job.id, one.text, one.at);
					else crm.bring(bot, one.text, one.at);
					for (const it of writings(one.text)) crm.wish(bot, { does: 'mensaje', who: it.who, text: it.text, by: job ? `Lo preparó en «${job.task.slice(0, 80)}».` : 'Lo preparó en una tarea programada.' });
				}
			}
			seen[bot] = one.at;
		}
	}

	/** Le lleva al bot, en una memoria suya, cómo va el negocio: es lo que tiene cuando le toca y Plus está cerrado. */
	async #remember(bot: string) {
		if (!heart.hasMind) return;
		const needs = (crm.data.jobs ?? []).some((one) => one.bot === bot && one.version && !one.done);
		let had = this.#notes.get(bot);
		// Mientras aún no se puede actualizar, basta con saber si sigue haciendo falta. Al terminar la última tarea se quita enseguida.
		if (needs && had?.text && Date.now() - had.at < 90_000) return;
		const text = needs ? noteOf(crm.data, bot) : '';
		if (had && had.text === text && (!text || Date.now() - had.at < 60 * 60_000)) return;
		if (!had) {
			const got = await heart.mind<{ notes: Note[] }>(bot, { kind: 'list' });
			if ('refused' in got) return;
			this.#notes.set(bot, (had = { note: got.said.notes.find((one) => one.text.startsWith(noteMark)), text: '', at: 0 }));
			if (!text && !had.note) return;
		}
		const { note } = had;
		if (!text && !note) return void (had.text = '');
		const now = Date.now();
		const got = await heart.mind<{ notes: Note[] }>(bot, text ? { kind: 'save', key: note?.key ?? '', revision: note?.revision ?? '', mode: 'reference', text: noted(text, now) } : { kind: 'remove', key: note!.key, revision: note!.revision });
		// Otro la cambió: se mira de nuevo.
		if ('refused' in got) return void (got.refused === 'stale' ? this.#notes.delete(bot) : Object.assign(had, { text, at: now }));
		this.#notes.set(bot, { note: got.said.notes.find((one) => one.text.startsWith(noteMark)), text, at: now });
	}
}

export const agenda = new Agenda();
