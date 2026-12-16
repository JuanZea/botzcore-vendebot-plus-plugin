import type { Harness, Offered } from '../../kit.ts';

// Tal cual en la app de botzcore (ui/chat/models.ts allá), para que Plus ofrezca lo mismo.

// The models a bot can answer with, by the program its account is of. Claude Code's, each by the name Claude Code
// knows the latest of its kind by (`alias`, which is what the engine keeps), most capable first, called and summed
// up as osz does: which there are on a machine, the program there says (ui/providers/catalog.svelte.ts), and these
// are the ones botzcore knows, offered where it could not be asked. Another program's, as it names them itself.

/**
 * A model: by what the engine keeps of it, what it is called whole (`name`), and, where it is one of a kind with
 * something more, its kind and that apart (`kind`, `more`: «Sonnet», «1M»); how much it can think, where its program
 * says (`efforts`, least first), and otherwise every level Claude Code has.
 */
export type Model = { alias: string; name: string; summary: string; kind?: string; more?: string; efforts?: readonly string[] };

export const models: readonly Model[] = [
	{ alias: 'fable', name: 'Fable', summary: 'El más capaz' },
	{ alias: 'opus', name: 'Opus', summary: 'Para el trabajo exigente' },
	{ alias: 'sonnet', name: 'Sonnet', summary: 'Rápido y capaz' },
	{ alias: 'haiku', name: 'Haiku', summary: 'El más rápido' }
];

/** The one a bot answers with, by what the engine keeps of it: by that very name, for one this app does not know. */
export const modelOf = (alias: string): Model => models.find((one) => one.alias === alias) ?? { alias, name: alias, summary: '' };

/** How much a bot thinks before and while it answers, least first, called as osz does (engine/src/bots, `EFFORTS`): the last, Codex's alone. */
export const efforts = [
	{ id: 'low', name: 'Bajo' },
	{ id: 'medium', name: 'Medio' },
	{ id: 'high', name: 'Alto' },
	{ id: 'xhigh', name: 'Extra' },
	{ id: 'max', name: 'Máx' },
	{ id: 'ultra', name: 'Ultra' }
] as const;

export type Effort = (typeof efforts)[number];

/** Those Claude Code has: all but Codex's most. */
const claudes = efforts.filter(({ id }) => id !== 'ultra');

/**
 * The levels there are to choose for a bot that answers with that model of the catalog: those its program says it
 * takes; of one that is not in it, which answers with the program's usual, those every one of the catalog takes;
 * of one that is in it and takes none (Copilot's `auto`, which chooses the model itself), those any of the catalog
 * takes, so that what the bot has is what is shown, kept for the model it is given next; and where the program says
 * nothing of any, Claude Code's.
 */
export function effortsOf(catalog: readonly Model[], model: string): Effort[] {
	const said = catalog.filter((one) => one.efforts?.length);
	if (!said.length) return claudes;
	const none = catalog.some((one) => one.alias === model && !one.efforts?.length);
	const all = efforts.map(({ id }) => id);
	const of = said.find((one) => one.alias === model)?.efforts ?? all.filter((id) => (none ? said.some((one) => one.efforts!.includes(id)) : said.every((one) => one.efforts!.includes(id))));
	const taken = efforts.filter(({ id }) => of.includes(id));
	return taken.length ? taken : claudes;
}

/**
 * How much it thinks of what it is asked (`asked`), as the engine has it (engine/src/brain/codex.rs, `effort`): the
 * most of those there are that is no more than that, or the least of them, where all are more.
 */
export function effortIn(levels: readonly Effort[], asked: string): string {
	if (levels.some(({ id }) => id === asked)) return asked;
	const rank = (id: string) => efforts.findIndex((one) => one.id === id);
	return (levels.findLast(({ id }) => rank(id) <= rank(asked)) ?? levels[0])?.id ?? asked;
}

/** A model that plans with one kind and does with another (`opusplan`): never in plan mode here, it would be the other under another name. */
const plans = (alias: string) => alias.includes('plan');

/** One the program says it has and botzcore does not know: by its kind, where it is one of a kind known with something more (`sonnet[1m]`), and otherwise as the program calls it. */
function unknown(alias: string): Model {
	const [, family, extent] = /^([a-z]+)\[([a-z0-9]+)\]$/.exec(alias) ?? [];
	const kind = models.find((one) => one.alias === family);
	return kind && extent ? { alias, name: `${kind.name} ${extent.toUpperCase()}`, kind: kind.name, more: extent.toUpperCase(), summary: `Ventana de ${extent.toUpperCase()} tokens` } : { alias, name: alias, summary: '' };
}

/**
 * The models the program answers with, as it says it does (`said`). Claude Code's, by what it calls them: each as
 * botzcore knows it, where it does, and otherwise as the program calls it; most capable first, each kind together,
 * none that plans, and where it said nothing, the ones botzcore knows. Another program's, as it names and orders
 * them, and none where it said nothing: botzcore knows none of theirs.
 */
export function catalogOf(said: readonly (string | Offered)[] | undefined, harness: Harness = 'claude'): Model[] {
	const offered: Offered[] = (said ?? []).map((one) => (typeof one === 'string' ? { id: one, name: null, efforts: [] } : one));
	if (harness !== 'claude') return offered.map(({ id, name, efforts }) => ({ alias: id, name: name ?? id, summary: '', efforts: efforts ?? [] }));
	const catalog = [...new Set(offered.map(({ id }) => id))].filter((alias) => !plans(alias)).map((alias) => models.find((one) => one.alias === alias) ?? unknown(alias));
	if (!catalog.length) return [...models];
	const rank = (alias: string) => {
		const at = models.findIndex((one) => alias === one.alias || alias.startsWith(`${one.alias}[`));
		return (at < 0 ? models.length : at) * 2 + (alias.includes('[') ? 1 : 0);
	};
	return catalog.map((model, at) => ({ model, at })).sort((a, b) => rank(a.model.alias) - rank(b.model.alias) || a.at - b.at).map(({ model }) => model);
}

/** Whether a model is one of Codex's, by its name, as the engine tells (engine/src/brain/codex.rs, `own`). */
const codexs = (model: string) => /^(gpt|codex|o\d)/.test(model);

/**
 * Whether a program answers with that model, by its name, as the engine tells before it asks it of the program
 * (`own`, in engine/src/brain): with one that is not its own it answers with its usual, and that is what is said.
 */
export const owns: Record<Harness, (model: string) => boolean> = {
	claude: (model) => !codexs(model) && model !== 'auto' && (!model.includes('-') || (model.startsWith('claude-') && !model.includes('.'))),
	codex: codexs,
	copilot: (model) => model === 'auto' || (model.includes('-') && /^[A-Za-z0-9.-]+$/.test(model))
};

/** The model a new bot answers with (engine/src/protocol, `USUAL`), which is Claude Code's. */
const usual = 'sonnet';

/**
 * The model a bot answers with as an account it never answered as (`otherwise`, of `bot.body`): the one it has,
 * where that account lists it; and where it does not, the usual of its program, never the most there is: Claude
 * Code's, the one a new bot has; another's, the first it lists, which is the one it would answer with unasked. Of
 * those left in the menu, where any is. Nothing, where it lists none, as when it could not say: the one it has
 * stays, and the menu says the program answers with its usual.
 */
export function modelAs(catalog: readonly Model[], harness: Harness, model: string, hidden: readonly string[] = []): string | undefined {
	if (!catalog.length) return undefined;
	if (catalog.some(({ alias }) => alias === model)) return model;
	const left = catalog.filter(({ alias }) => !hidden.includes(alias));
	const among = left.length ? left : catalog;
	return ((harness === 'claude' && among.find(({ alias }) => alias === usual)) || among[0]).alias;
}
