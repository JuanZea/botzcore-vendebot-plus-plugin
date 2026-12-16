import type { Copies, Engine, Engines, Installed, Refused } from './botzcore';
import type { Data, DataCard, DataPlace, DataSign } from '../kit.ts';
import { heart } from './heart.svelte.ts';

// Where a person's data are kept, and the copies there are of them, as vendebot tells whoever draws its settings: what
// botzcore's own settings show (botzcore: app/src/ui/settings/DataSection.svelte), found the same way, of the engines
// and of what the cloud wrote down, and said in the shape @botzcore/ui's view of them takes (`FeatureCard`, `DataCopies`).
//
// What is done from here is what an engine does on its own word: making a copy, putting one back, taking one away,
// opening their folder, and clearing the data. Moving them, whole or a part, is asked first of botzcore's door, which
// takes that from its own page alone (botzcore: cloud/worker.ts, `/door/data/move`): so here it is said where they
// could go, and that it is done there.

/** How a place that is a store of one's own is written, before its id (botzcore: cloud/placed.ts). */
const store = 'store:';
/** What their bots are, as a part. */
const hub = 'botzcore';
/** The apps made on botzcore, each with a base of its own (botzcore: app/src/ui/settings/apps.ts). */
const catalog = ['osz', 'vendebot'];
/** From which protocol on an engine keeps copies, clears the data whole, and opens the folder of its copies (botzcore: moving.ts). */
const [backs, clears, reveals] = [17, 19, 20];
/** Why nothing is moved from here, said where it would be. */
const elsewhere = 'Se muda desde botzcore.';

const causes: Record<string, string> = { asked: 'La pediste tú', move: 'Antes de mudar', restore: 'Antes de restaurar otra', leftover: 'De lo que quedaba en esta máquina' };
const systems: Record<string, string> = { linux: 'Linux', macos: 'macOS', windows: 'Windows' };
const systemOf = (os: string) => systems[os] ?? os;
const upper = (said: string) => said.charAt(0).toUpperCase() + said.slice(1);
const tenths = (amount: number) => amount.toLocaleString('es', { maximumFractionDigits: 1 });
/** How much something weighs, in the unit it is said in at that size. */
function weight(bytes: number): string {
	const kilo = 1024;
	if (bytes < kilo ** 2) return `${Math.max(1, Math.round(bytes / kilo))} kB`;
	if (bytes < kilo ** 3) return `${tenths(bytes / kilo ** 2)} MB`;
	if (bytes < 1000 * kilo ** 3) return `${tenths(bytes / kilo ** 3)} GB`;
	return `${tenths(bytes / kilo ** 4)} TB`;
}

/** Why a copy was not made, put back or taken away, in the person's words. */
function uncopied(why: Refused): string {
	switch (why) {
		case 'away':
			return 'Se perdió la conexión con esa máquina.';
		case 'moving':
			return 'Tus datos se están mudando ahora. Espera a que termine.';
		case 'elsewhere':
			return 'Esa máquina no guarda tus datos ahora: pídelo desde la que los guarda.';
		case 'behind':
			return 'Esa copia la hizo un motor más nuevo que el de esta máquina. Se actualiza solo en unos minutos: prueba entonces.';
		case 'missing':
			return 'Esa copia ya no está en la máquina.';
		case 'unfit':
			return 'Ese archivo no es una copia de botzcore.';
		case 'passless':
			return 'El motor de esa máquina no tiene un pase vigente.';
		case 'unreached':
			return 'La máquina no alcanzó tu almacén. Mira que tenga conexión y prueba otra vez.';
		case 'screenless':
			return 'Este equipo no tiene un explorador de archivos en el que abrirla.';
		default:
			return 'No se pudo. El motivo quedó en lo que escribe el motor de esa máquina.';
	}
}

/** Why their data were not cleared, or not all of them, in the person's words. */
function uncleared(why: Refused): string {
	switch (why) {
		case 'away':
			return 'Se perdió la conexión con esa máquina. Vuelve a mirar tus datos cuando esté en línea.';
		case 'moving':
			return 'Tus datos se están mudando ahora. Espera a que termine.';
		case 'elsewhere':
			return 'Esa máquina no guarda tus datos ahora: pídelo desde la que los guarda.';
		case 'unreached':
			return 'La máquina no alcanzó tu almacén. Mira que tenga conexión y prueba otra vez.';
		default:
			return 'No se pudieron borrar del todo. El motivo quedó en lo que escribe el motor de esa máquina.';
	}
}

/** The copies there are on one of their machines, as its engine says. */
type Shelf = { engine: Engine; id: string; host: string } & Copies;

class Kept {
	/** The copies on each of their machines in line, as last asked. */
	#shelves = $state.raw<Shelf[]>([]);
	/** Whether what follows the engines was begun: once, by the first that asks. */
	#begun = false;

	/** The engines of whoever came in, as botzcore's client has them: none until the heart reached for them. */
	get #engines(): Engines | undefined {
		return heart.lines as Engines | undefined;
	}

	/** Their machines that are in line and keep copies: each is asked for its own. */
	get #keepers(): { id: string; host: string; engine: Engine }[] {
		const engines = this.#engines;
		if (!engines) return [];
		const able = (engine?: Engine): engine is Engine => engine?.link === 'open' && (engine.protocol ?? 0) >= backs;
		const known = (engines.installed ?? []).filter((one) => one.own).map((one) => ({ id: one.id, host: this.#calledAs(one), engine: engines.of(one.id) }));
		// One put down nowhere is known to no cloud: it is the one of this machine, and all there is.
		const all = known.length ? known : [{ id: 'own', host: 'Este equipo', engine: engines.own as Engine | undefined }];
		return all.filter((kept): kept is { id: string; host: string; engine: Engine } => able(kept.engine));
	}

	#calledAs(one: Installed): string {
		return one.id === this.#engines?.ownId ? 'Este equipo' : (one.host ?? 'Equipo sin nombre');
	}

	async #shelve(): Promise<void> {
		const found = await Promise.all(
			this.#keepers.map(async ({ id, host, engine }) => {
				const said = await engine.copies().catch(() => ({ refused: 'away' as const }));
				return 'given' in said ? [{ engine, id, host, ...said.given }] : [];
			})
		);
		this.#shelves = found.flat();
	}

	/** Follows the engines from now on: how much the data weigh once they are reached, and the copies of whichever machines are in line. */
	begin(): void {
		if (this.#begun) return;
		this.#begun = true;
		void heart.start();
		$effect.root(() => {
			// How much they weigh, and the apps their bots are of, is what that engine says once it is reached.
			$effect(() => {
				const engine = this.#engines?.data;
				if (engine?.link === 'open') void engine.look().catch(() => {});
			});
			// Asked again whenever which of their machines are in line changes.
			$effect(() => {
				void this.#keepers.map(({ id }) => id).join();
				void this.#shelve();
			});
		});
	}

	/** All that is shown of where their data are, as it stands now. */
	get seen(): Data {
		const engines = this.#engines;
		const empty: Data = { others: [], parts: [], told: false, shelves: [], empty: 'Preguntando a botzcore por tus máquinas…', copyable: false };
		if (!engines) return empty;
		const { placing, installed, keeper, stored, dataId } = engines;
		const data = engines.data as Engine | undefined;
		const reached = data?.link === 'open';
		const here = !stored && data !== undefined && data === engines.own;
		const isStore = (place?: string) => !!place?.startsWith(store);
		const placeOf = (part: string) => placing?.places[part] ?? placing?.places[hub];
		const storeOf = (place?: string) => (isStore(place) ? placing?.stores.find(({ id }) => `${store}${id}` === place) : undefined);
		const facts = (one: { name: string; at: string }) => [
			{ label: 'Plugin', value: one.name },
			{ label: 'Almacén', value: one.at }
		];
		const weighed = (part: string) => {
			const weighs = data?.standing?.bases?.[part];
			return reached && weighs !== undefined ? [{ value: weight(weighs), label: 'ocupan' }] : [];
		};

		// The machine they are on, as every card of a machine says it (botzcore: carded.ts).
		const os = keeper?.os ?? data?.standing?.os ?? data?.machine?.os;
		const family = os && systemOf(os);
		const named = data?.machine?.system;
		const system = named && family && !named.toLowerCase().includes(family.toLowerCase()) ? `${family} · ${named}` : (named ?? family);
		const onMachine = {
			name: data?.standing?.host ?? keeper?.host ?? data?.machine?.host ?? (here ? 'Este equipo' : 'Equipo sin nombre'),
			state: { on: reached, reaching: data?.link === 'reaching', seen: here ? undefined : keeper?.seen },
			facts: system ? [{ label: 'Sistema', value: system }] : []
		};

		const ids = (() => {
			const apps = new Set<string>(catalog);
			for (const part of Object.keys(placing?.places ?? {})) if (part !== hub && part !== 'files') apps.add(part);
			for (const bot of data?.bots ?? []) if (bot.app && bot.app !== hub) apps.add(bot.app);
			return [...apps].sort();
		})();
		const bots = data?.bots.length ?? 0;
		const beside = ids.filter((part) => placeOf(part) === placeOf(hub)).length;

		const card: DataCard | undefined = (() => {
			if (!stored && !keeper && !data) return undefined;
			const stats = reached ? [{ value: String(bots), label: bots === 1 ? 'bot' : 'bots' }, { value: String(beside), label: beside === 1 ? 'app' : 'apps' }, ...weighed(hub)] : [];
			if (stored) return { name: stored.name, here, sign: { plugin: stored.plugin }, state: { on: reached }, stats, facts: facts(stored) };
			const folder = reached && data?.standing ? [{ label: 'Carpeta', value: data.standing.folder, code: true }] : [];
			return { name: onMachine.name, here, sign: { os }, state: onMachine.state, stats, facts: [...onMachine.facts, ...folder] };
		})();

		const missing =
			card || !installed
				? undefined
				: installed.some((one) => one.own)
					? 'Están en una máquina de la que se quitó el motor. Instálalo de nuevo en ella y vuelven como estaban.'
					: 'Aún no tienes motor en ninguna máquina. Al instalar el primero, tus datos se guardan ahí.';

		const nameOf = (place?: string): string => {
			if (!place) return 'Sin sitio aún';
			if (isStore(place)) return storeOf(place)?.name ?? 'Un almacén que ya no está';
			if (place === engines.ownId) return 'este equipo';
			return installed?.find(({ id }) => id === place)?.host ?? 'Equipo sin nombre';
		};
		const signOf = (place?: string): DataSign => {
			const kept = storeOf(place);
			if (kept) return { plugin: kept.plugin };
			return { os: installed?.find(({ id }) => id === place)?.os ?? (place === engines.ownId ? data?.standing?.os : undefined) };
		};
		const machine = (one: Installed): DataPlace => ({ id: one.id, name: this.#calledAs(one), sign: { os: one.os }, system: one.os ? systemOf(one.os) : undefined, on: engines.of(one.id)?.link === 'open', hinders: elsewhere });
		const stores = (but?: string): DataPlace[] =>
			(placing?.stores ?? [])
				.filter((one) => one.kind === 'libsql' && `${store}${one.id}` !== but)
				.map((one) => ({ id: `${store}${one.id}`, name: one.name, sign: { plugin: one.plugin }, system: 'Almacén', on: reached, hinders: elsewhere }));

		// Where their bots could go: said, and that it is done at botzcore.
		const others: DataPlace[] = stored
			? (installed ?? []).filter((one) => one.own).map(machine)
			: keeper || data
				? [...(installed ?? []).filter((one) => one.own && one.id !== keeper?.id).map(machine), ...stores()]
				: [];

		const cardOf = (part: string): DataCard => {
			const place = placeOf(part);
			const kept = storeOf(place);
			const of = (data?.bots ?? []).filter((bot) => bot.app === part).length;
			const stats = reached ? [{ value: String(of), label: of === 1 ? 'bot' : 'bots' }, ...weighed(part)] : [];
			if (kept) return { name: kept.name, here: false, sign: { plugin: kept.plugin }, state: { on: reached }, stats, facts: facts(kept) };
			// The machine their bots are on: its base is kept in the same folder as theirs, so its card says what theirs says.
			const same = card && !stored && place === (dataId ?? keeper?.id) ? card : undefined;
			return { name: same?.name ?? upper(nameOf(place)), here: same?.here ?? place === engines.ownId, sign: signOf(place), state: same?.state ?? { on: false }, stats, facts: same?.facts ?? [] };
		};
		const going = (part: string): DataPlace[] => {
			const now = placeOf(part);
			const all: DataPlace[] = [];
			if (dataId && now !== dataId && placeOf(hub) === dataId) {
				const os = installed?.find(({ id }) => id === dataId)?.os;
				all.push({ id: 'here', name: upper(nameOf(dataId)), sign: signOf(dataId), system: os ? systemOf(os) : undefined, on: reached });
			}
			return [...all, ...stores(now)];
		};

		const shelves = this.#shelves.map((shelf) => ({
			id: shelf.id,
			host: shelf.host,
			folder: shelf.folder,
			// A copy is put back by the engine of the machine it is on: where the data are on a machine, only that one's.
			restorable: shelf.engine === data,
			// Opened only on the machine this page is on: on another, it would open where no one is looking.
			revealable: (shelf.id === engines.ownId || shelf.id === 'own') && (shelf.engine.protocol ?? 0) >= reveals,
			copies: shelf.backups.map((one) => ({
				name: one.name,
				made: one.made,
				about: `${causes[one.cause] ?? one.cause} · ${one.bots === 1 ? '1 bot' : `${one.bots} bots`}${one.files ? ` · ${one.files === 1 ? '1 archivo' : `${one.files} archivos`}` : ''} · ${weight(one.size)}`
			}))
		}));
		const old = (installed ?? []).some((one) => one.own && engines.of(one.id)?.link === 'open' && (engines.of(one.id)?.protocol ?? 0) < backs);

		return {
			keeper: card,
			missing,
			others,
			parts: ids.map((part) => ({ id: part, keeper: cardOf(part), going: going(part) })),
			hinders: 'Cada parte se muda desde botzcore.',
			told: !!placing?.stores.length,
			shelves,
			empty: this.#keepers.length ? 'Aún no hay ninguna.' : old ? 'El motor de tus máquinas aún no sabe de copias: se actualiza solo en unos minutos.' : 'Hace falta una de tus máquinas en línea para verlas.',
			copyable: !!data && reached && (data.protocol ?? 0) >= backs,
			unclearable: !reached ? 'Hace falta en línea la máquina que guarda tus datos.' : (data?.protocol ?? 0) < clears ? 'El motor de esa máquina aún no sabe borrarlos: se actualiza solo en unos minutos.' : undefined
		};
	}

	/** Does something with the copies, and asks for them again: why it was not done, in the person's words, where it was not. */
	async #copied(work: () => Promise<Refused | undefined | { refused: Refused } | { given: Copies }>): Promise<string | void> {
		const said = await work().catch(() => 'away' as const);
		const refused = typeof said === 'string' ? said : said && 'refused' in said ? said.refused : undefined;
		await this.#shelve();
		if (refused) return uncopied(refused);
	}

	/** Makes a copy of them now, on the machine that keeps them. */
	async copy(): Promise<string | void> {
		const data = this.#engines?.data as Engine | undefined;
		if (!data || data.link !== 'open') return 'Hace falta en línea la máquina que guarda tus datos.';
		return this.#copied(() => data.backup());
	}

	/** Puts a copy back in the place of what there is, of which the engine keeps a copy first. */
	async restore(id: string, name: string): Promise<string | void> {
		const shelf = this.#shelves.find((one) => one.id === id);
		if (!shelf) return 'Esa copia ya no está a la vista. Vuelve a mirar tus copias.';
		const wrong = await this.#copied(() => shelf.engine.restore(name));
		await this.#engines?.list().catch(() => {});
		return wrong;
	}

	/** Takes a copy away for good. */
	async uncopy(id: string, name: string): Promise<string | void> {
		const shelf = this.#shelves.find((one) => one.id === id);
		if (shelf) return this.#copied(() => shelf.engine.uncopy(name));
	}

	/** Opens the folder of a machine's copies in its file explorer. */
	async reveal(id: string): Promise<string | void> {
		const refused = await this.#shelves
			.find((one) => one.id === id)
			?.engine.reveal()
			.catch(() => 'away' as const);
		if (refused) return uncopied(refused);
	}

	/** Leaves nothing of their data, wherever they are kept, with no copy made first. */
	async clear(): Promise<string | void> {
		const data = this.#engines?.data as Engine | undefined;
		if (!data) return 'Hace falta en línea la máquina que guarda tus datos.';
		const refused = await data.clear().catch(() => 'away' as const);
		await this.#engines?.list().catch(() => {});
		void this.#shelve();
		if (refused) return uncleared(refused);
	}
}

/** Where their data are and the copies of them, as every part of this page is told: one, whoever asks. */
export const kept = new Kept();
