import { getContext, setContext } from 'svelte';
import { SvelteMap } from 'svelte/reactivity';
import type { Body, Effort, Harness } from '../kit.ts';
import type { Offered } from '../shell/botzcore.d.ts';
import type { Go } from './go.ts';

// Con qué responden los bots: los modelos de Claude Code, como los llama botzcore (ui/chat/models.ts allá), y los que
// el programa dice tener en la máquina donde responden. Se pregunta una vez para todo Plus.

export type Model = { alias: string; name: string; summary: string; efforts?: readonly string[] };

/** Nombres y descripciones para los alias de Claude Code que reconoce botzcore. */
export const known: readonly Model[] = [
	{ alias: 'fable', name: 'Fable', summary: 'El más capaz' },
	{ alias: 'opus', name: 'Opus', summary: 'Para lo exigente' },
	{ alias: 'sonnet', name: 'Sonnet', summary: 'Rápido y capaz' },
	{ alias: 'haiku', name: 'Haiku', summary: 'El más rápido' }
];

/** Cuánto piensa, de menos a más, como lo llama botzcore. */
export const efforts: readonly { id: Effort; name: string }[] = [
	{ id: 'low', name: 'Bajo' },
	{ id: 'medium', name: 'Medio' },
	{ id: 'high', name: 'Alto' },
	{ id: 'xhigh', name: 'Extra' },
	{ id: 'max', name: 'Máx' },
	{ id: 'ultra', name: 'Ultra' }
];

/** Uno que botzcore no conoce por su nombre: por su tipo, donde es uno conocido con algo más (`sonnet[1m]`). */
function unknown(alias: string): Model {
	const [, family, extent] = /^([a-z]+)\[([a-z0-9]+)\]$/.exec(alias) ?? [];
	const kind = known.find((one) => one.alias === family);
	return kind && extent ? { alias, name: `${kind.name} ${extent.toUpperCase()}`, summary: `Memoria más larga (${extent.toUpperCase()})` } : { alias, name: alias, summary: '' };
}

export const modelOf = (alias: string): Model => known.find((one) => one.alias === alias) ?? unknown(alias);

/** El más capaz primero, cada tipo junto. */
const rank = (alias: string) => {
	const at = known.findIndex((one) => alias === one.alias || alias.startsWith(`${one.alias}[`));
	return (at < 0 ? known.length : at) * 2 + (alias.includes('[') ? 1 : 0);
};

/** El catálogo real, con nombres del proveedor y el orden de botzcore para Claude Code. */
export function catalogOf(said: readonly (Offered | string)[], harness: Harness): Model[] {
	const listed = new Map<string, Model>();
	for (const entry of said) {
		const { id, name, efforts } = typeof entry === 'string' ? { id: entry, name: null, efforts: [] } : entry;
		if (!id || (harness === 'claude' && id.includes('plan'))) continue;
		const knownModel = modelOf(id);
		listed.set(id, { ...knownModel, name: name ?? (harness === 'codex' ? codexName(id) : harness === 'claude' ? knownModel.name : id), efforts });
	}
	const catalog = [...listed.values()];
	return harness === 'claude' ? catalog.sort((a, b) => rank(a.alias) - rank(b.alias)) : catalog;
}

/** Si un modelo es de Codex, por su nombre: como lo mira el motor (botzcore: engine/src/brain/codex.rs, `own`). */
export const ofCodex = (alias: string) => /^(gpt|codex|o[0-9])/.test(alias);

/** Cómo se llama aquí uno de Codex, como lo llama él: «GPT-6.1-Terra», de `gpt-6.1-terra`. */
export const codexName = (alias: string) =>
	alias
		.split('-')
		.map((part, at) => (at === 0 ? part.toUpperCase() : part.replace(/^[a-z]/, (first) => first.toUpperCase())))
		.join('-');

// El motor deja que cada programa use su modelo habitual si el guardado viene de otro programa.
export const owns: Record<Harness, (alias: string) => boolean> = {
	claude: (alias) => !ofCodex(alias) && alias !== 'auto' && (!alias.includes('-') || (alias.startsWith('claude-') && !alias.includes('.'))),
	codex: ofCodex,
	copilot: (alias) => alias === 'auto' || (alias.includes('-') && /^[A-Za-z0-9.-]+$/.test(alias))
};

export const signedIn = (body: Body) => body.version !== null && body.signed !== 'out' && body.signed !== 'unknown';

export function levelsOf(harness: Harness, model: Model | undefined) {
	const supported = model?.efforts;
	if (supported?.length) return efforts.filter(({ id }) => supported.includes(id));
	// En el protocolo, la lista vacía de Claude Code indica sus niveles habituales. Copilot puede no admitir ninguno.
	return harness === 'claude' && model ? efforts.filter(({ id }) => id !== 'ultra') : [];
}

export function levelsFor(harness: Harness, catalog: readonly Model[], alias: string) {
	const model = catalog.find((one) => one.alias === alias);
	if (model || harness !== 'codex' || owns.codex(alias)) return levelsOf(harness, model);
	// Cuando Codex elige el modelo, el motor admite los niveles en común de los modelos que los informan.
	const reported = catalog.flatMap(({ efforts }) => efforts?.length ? [efforts] : []);
	return reported.length ? efforts.filter(({ id }) => reported.every((levels) => levels.includes(id))) : [];
}

// Como el motor, toma el nivel disponible más alto que no supere el guardado, o el primero si todos lo superan.
export function effortIn(levels: ReturnType<typeof levelsOf>, asked: string) {
	const rank = efforts.findIndex(({ id }) => id === asked);
	return (levels.findLast((level) => efforts.indexOf(level) <= rank) ?? levels[0])?.id;
}

export class Models {
	/** Los que dice el programa de cada cuerpo que se preguntó, por el cuerpo. */
	#said = new SvelteMap<string, { listed: Model[]; failed: boolean }>();
	#asking = new Map<string, Promise<void>>();
	/** Los que la persona dejó fuera del menú, para todos sus bots (también en botzcore). */
	hidden = $state<string[]>([]);
	#go: Go;
	#asked = false;

	constructor(go: Go) {
		this.#go = go;
	}

	/** Los modelos que dijo el programa de esta cuenta. */
	of(body?: string): Model[] {
		return this.result(body)?.listed ?? [];
	}

	result(body?: string) {
		return body ? this.#said.get(body) : undefined;
	}

	forget(body: string) {
		this.#said.delete(body);
		this.#asking.delete(body);
	}

	/** Comparte las consultas de una cuenta entre el panel, el chat y Proveedores. */
	ask(body?: Body, refresh = false): Promise<void> | undefined {
		if (!this.#asked) {
			this.#asked = true;
			this.#go.machine
				.hidden()
				.then((hidden) => (this.hidden = hidden))
				.catch(() => (this.#asked = false));
		}
		if (!body || !signedIn(body)) return;
		const { id, harness } = body;
		const going = this.#asking.get(id);
		if (going) return going;
		if (!refresh && this.#said.has(id) && !this.#said.get(id)?.failed) return;
		const pending = this.#go.machine.models(id).then(
			(models) => {
				if (this.#asking.get(id) === pending) this.#said.set(id, { listed: catalogOf(models, harness), failed: false });
			},
			() => {
				if (this.#asking.get(id) === pending) this.#said.set(id, { listed: [], failed: true });
			}
		).finally(() => {
			if (this.#asking.get(id) === pending) this.#asking.delete(id);
		});
		this.#asking.set(id, pending);
		return pending;
	}

	async hide(hidden: string[]) {
		await this.#go.machine.hide(hidden);
		this.hidden = hidden;
	}
}

const key = Symbol('models');
export const setModels = (models: Models) => setContext(key, models);
export const getModels = () => getContext<Models>(key);
