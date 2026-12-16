<script lang="ts">
	import { ClaudeMark, CodexMark, CopilotMark, ModelEffort, type Account } from '@botzcore/ui';
	import type { Body, Harness } from '../../kit.ts';
	import { harnessName, planName } from '../providers/provided.ts';
	import { marks } from './marks.ts';
	import { effortIn, effortsOf, modelOf, models, owns, type Model } from './models.ts';

	// What the bot answers as, with which model and how much it thinks, under the input, in one button: the piece is
	// the library's (ModelEffort, of @botzcore/ui), which knows nothing of who answers; here is what there is to
	// choose from where the bot answers, under the mark of the program it answers with. The same of every program:
	// its mark, its models as it names them, the levels each takes.

	type Props = {
		/** The model the bot answers with, by the name its program knows it by. */
		model: string;
		/** The models the program answers with where the bot does: those botzcore knows, until it says. */
		catalog?: readonly Model[];
		/** The accounts of the machine where the bot answers: with several, which of them it answers as is chosen here too. */
		bodies?: readonly Body[];
		/** The one it answers as, where it is known: its program is Claude Code, until it is. */
		body?: Body;
		/** Those their person left out of this menu, in the settings. */
		hidden?: readonly string[];
		/** How much it thinks before and while it answers, as its program calls that level. */
		effort: string;
		/** Has it answer with another from now on. */
		onchoose: (model: string) => Promise<void>;
		/** Has it think that much from now on. */
		onthink: (effort: string) => Promise<void>;
		/** Leaves those out of this menu from now on: all of them, each time. Not given to whoever may not say that. */
		onhide?: (hidden: string[]) => Promise<void>;
		/** Has it answer as another account from now on. */
		onbody?: (body: string) => Promise<void>;
	};

	let { model, catalog = models, bodies = [], body, hidden = [], effort, onchoose, onthink, onhide, onbody }: Props = $props();

	const harness = $derived<Harness>(body?.harness ?? 'claude');
	const name = $derived(harnessName[harness]);
	// One of another program's, left from when the bot answered with it: the engine does not ask it of this one, which
	// answers with its usual (engine/src/brain), and that is what is said here.
	const foreign = $derived(!owns[harness](model));
	// The levels its model takes, and of them the one it thinks with: the one it has, where it takes it, and otherwise
	// the one the engine has it think with in its stead.
	const levels = $derived(effortsOf(catalog, foreign ? '' : model));
	const level = $derived(effortIn(levels, effort));
	/** How an account stands, in the few words its row has room for: its program, and how it is logged in. */
	function standing(one: Body): string {
		if (one.version === null) return `${harnessName[one.harness]} no está instalado`;
		const signed = one.signed === 'out' ? 'sin sesión' : one.signed === 'api' ? 'clave de API' : one.signed === 'subscription' ? (one.plan ? planName(one.plan) : 'suscripción') : '';
		return [harnessName[one.harness], signed].filter(Boolean).join(' · ');
	}
	const accounts = $derived(bodies.map((one): Account => ({ id: one.id, name: one.name, aside: standing(one), off: one.version === null || one.signed === 'out', harness: one.harness })));
</script>

{#snippet logo(of: Harness, size: number)}
	{#if of === 'codex'}<CodexMark {size} colored />{:else if of === 'copilot'}<CopilotMark {size} />{:else}<ClaudeMark {size} />{/if}
{/snippet}

<ModelEffort
	{model}
	models={catalog.map(({ alias, name, kind, more }) => ({ id: alias, name: kind ?? name, more }))}
	nameOf={(alias) => (foreign && alias === model ? 'Por defecto' : modelOf(alias).name)}
	{hidden}
	effort={level}
	efforts={levels}
	label="Responde con {name}"
	backdrop={marks[harness]}
	{accounts}
	account={body?.id}
	accountsLabel="Responde como"
	absentNote={foreign ? `Responde con el que ${name} usa por defecto: elige uno` : `${name} no lo ofrece en esta máquina`}
	onmodel={onchoose}
	oneffort={onthink}
	{onhide}
	onaccount={onbody}
>
	{#snippet mark()}{@render logo(harness, 14)}{/snippet}
	{#snippet accountMark(one)}{@render logo(one.harness as Harness, 16)}{/snippet}
</ModelEffort>
