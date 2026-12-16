import { getContext, setContext } from 'svelte';
import type { Effort, Harness, Offered } from '../kit.ts';
import { catalogOf as catalogued, type Model as Catalogued } from '../botzcore/chat/models.ts';
import type { Go } from './go.ts';

// Con qué responden los bots: los modelos de Claude Code, como los llama botzcore (ui/chat/models.ts allá), y los que
// el programa dice tener en la máquina donde responden. Se pregunta una vez para todo Plus.

export type Model = { alias: string; name: string; summary: string };

/** Los que botzcore conoce, el más capaz primero: los que se ofrecen mientras el programa no dice los suyos. */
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
	{ id: 'max', name: 'Máx' }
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

/** Los que el programa dice tener (sin los que planean con uno y hacen con otro), o los que botzcore conoce. */
export function catalogOf(said: readonly string[]): Model[] {
	const listed = [...new Set(said)].filter((alias) => !alias.includes('plan'));
	return listed.length ? listed.map(modelOf).sort((a, b) => rank(a.alias) - rank(b.alias)) : [...known];
}

/** Si un modelo es de Codex, por su nombre: como lo mira el motor (botzcore: engine/src/brain/codex.rs, `own`). */
export const ofCodex = (alias: string) => /^(gpt|codex|o[0-9])/.test(alias);

/** Cómo se llama aquí uno de Codex, como lo llama él: «GPT-6.1-Terra», de `gpt-6.1-terra`. */
export const codexName = (alias: string) =>
	alias
		.split('-')
		.map((part, at) => (at === 0 ? part.toUpperCase() : part.replace(/^[a-z]/, (first) => first.toUpperCase())))
		.join('-');

/**
 * El modelo que se le deja a un bot que responde con Codex «con el suyo»: uno que no es de Codex, y entonces Codex
 * responde con el que tenga por habitual. También el que toma al volver a Claude Code con uno de Codex puesto.
 */
export const usual = 'sonnet';

export class Models {
	/** Los que dice el programa de cada cuerpo que se preguntó, por el cuerpo. */
	#said = $state<Record<string, string[]>>({});
	/** Lo mismo, con todo lo que el programa dice de cada uno: cómo lo llama y cuánto puede pensar. */
	#offered = $state<Record<string, Offered[]>>({});
	#asking = new Set<string>();
	/** Los que la persona dejó fuera del menú, para todos sus bots (también en botzcore). */
	hidden = $state<string[]>([]);
	#go: Go;
	#asked = false;

	constructor(go: Go) {
		this.#go = go;
	}

	/** Los modelos con que responde un cuerpo de Claude Code: los que dijo su programa, o los que botzcore conoce. */
	of(body?: string): Model[] {
		return catalogOf((body && this.#said[body]) || []);
	}

	/** Los modelos con que responde un cuerpo, como los ofrece botzcore bajo la caja (botzcore/chat/models.ts): con sus niveles. */
	catalog(body: string | undefined, harness: Harness): Catalogued[] {
		return catalogued(body ? this.#offered[body] : undefined, harness);
	}

	/** Si el programa de ese cuerpo ya dijo qué modelos tiene (aunque sea ninguno): no, mientras se le pregunta. */
	told(body?: string): boolean {
		return !!body && this.#said[body] !== undefined;
	}

	/** Los modelos que Codex dice tener como ese cuerpo, en su orden: ninguno, mientras no lo dice. */
	codex(body?: string): Model[] {
		return ((body && this.#said[body]) || []).filter(ofCodex).map((alias) => ({ alias, name: codexName(alias), summary: '' }));
	}

	/** Pregunta una vez, ya con el motor abierto: lo que se dejó fuera del menú, y los modelos de ese cuerpo, si se da. */
	ask(body?: string) {
		if (!this.#asked) {
			this.#asked = true;
			this.#go.machine
				.hidden()
				.then((hidden) => (this.hidden = hidden))
				.catch(() => (this.#asked = false));
		}
		if (!body || this.#asking.has(body)) return;
		this.#asking.add(body);
		this.#go.machine
			.offered(body)
			.then((models) => {
				this.#offered[body] = models;
				this.#said[body] = models.map((one) => one.id);
			})
			// No se le pudo preguntar: ninguno, y se le vuelve a preguntar la próxima vez.
			.catch(() => {
				this.#said[body] = [];
				this.#asking.delete(body);
			});
	}

	async hide(hidden: string[]) {
		await this.#go.machine.hide(hidden);
		this.hidden = hidden;
	}
}

const key = Symbol('models');
export const setModels = (models: Models) => setContext(key, models);
export const getModels = () => getContext<Models>(key);
