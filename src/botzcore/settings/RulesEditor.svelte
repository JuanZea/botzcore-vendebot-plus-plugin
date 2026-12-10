<script lang="ts">
	import Plus from '@lucide/svelte/icons/plus';
	import RotateCcw from '@lucide/svelte/icons/rotate-ccw';
	import X from '@lucide/svelte/icons/x';
	import { onDestroy, tick, untrack } from 'svelte';
	import { cubicOut } from 'svelte/easing';
	import { slide } from 'svelte/transition';
	import SaveButton from './SaveButton.svelte';

	// Some rules, written and kept: each a row of its own, a line each, added to, taken from and put
	// in two as any list is. What they are of, and where they are kept, is whoever uses it to say: a
	// bot's own rules (bots/RulesSection.svelte). Where there were some to begin with, they can be put back to
	// those, which is kept like any other change; a bot here begins with none, and may be left with none.

	/** One of the rules, with a name of its own so its row can be told from the rest. */
	type Rule = { id: number; text: string };

	type Props = {
		/** The rules in use. */
		rules: string[];
		/** The ones there were to begin with, to go back to, where there were any. */
		original?: string[];
		/** Keeps them. Rejects with the reason, in words for the reader, when it cannot. */
		save: (rules: string[]) => Promise<void>;
	};

	let { rules: used, original = [], save: keep }: Props = $props();

	/** Some rules as they are kept: those that say something, without what trails them; each line one of its own. */
	function tidy(written: string[]): string[] {
		return written
			.flatMap((rule) => rule.split('\n'))
			.map((rule) => rule.trim())
			.filter(Boolean);
	}
	const same = (one: string[], other: string[]) => one.length === other.length && one.every((rule, index) => rule === other[index]);

	let created = 0;
	// The list starts as the rules in use and is edited from there.
	let rules = $state<Rule[]>(untrack(() => tidy(used).map((text) => ({ id: created++, text }))));
	let list = $state<HTMLElement | null>(null);

	let phase = $state<'idle' | 'busy' | 'done'>('idle');
	// What went wrong, kept while it folds away so its words do not vanish first.
	let problem = $state('');
	let failed = $state(false);

	// The rules the list last started from. When those in use change without it (a bot left as it
	// came is told its name, and follows it), the list says them again.
	let shown = untrack(() => tidy(used));
	$effect(() => {
		const now = tidy(used);
		if (same(now, shown)) return;
		shown = now;
		show(now);
	});

	const draft = $derived(tidy(rules.map((rule) => rule.text)));
	const changed = $derived(!same(draft, tidy(used)));

	let settling: ReturnType<typeof setTimeout> | undefined;
	onDestroy(() => clearTimeout(settling));

	/** Makes the list say some rules. Rows keep their place, so only what is added or left over moves. */
	function show(said: string[]) {
		rules = tidy(said).map((text, index) => ({ id: rules[index]?.id ?? created++, text }));
	}

	function insert(index: number, text = ''): Rule {
		const rule = { id: created++, text };
		rules.splice(index, 0, rule);
		return rule;
	}

	/** Puts the caret in a rule, at one of its ends, once its row exists. */
	async function focus(rule: Rule | undefined, end: 'start' | 'end' = 'end') {
		await tick();
		const field = rule && list?.querySelector<HTMLTextAreaElement>(`[data-rule="${rule.id}"]`);
		if (!field) return;
		field.focus();
		const caret = end === 'end' ? field.value.length : 0;
		field.setSelectionRange(caret, caret);
	}

	/** Goes to an empty rule at the end of the list, adding one if the last is in use. */
	function append() {
		const last = rules.at(-1);
		void focus(last && !last.text.trim() ? last : insert(rules.length));
	}

	function onkeydown(event: KeyboardEvent & { currentTarget: HTMLTextAreaElement }, index: number) {
		const rule = rules[index];

		// Enter breaks a rule in two at the caret, as in any list.
		if (event.key === 'Enter' && !event.isComposing) {
			event.preventDefault();
			if (!rule.text.trim()) return;
			const { selectionStart, selectionEnd, value } = event.currentTarget;
			rule.text = value.slice(0, selectionStart).trimEnd();
			void focus(insert(index + 1, value.slice(selectionEnd).trimStart()), 'start');
		}

		// Deleting past the start of an empty rule takes the rule with it.
		if (event.key === 'Backspace' && !rule.text && rules.length > 1) {
			event.preventDefault();
			rules.splice(index, 1);
			void focus(rules[Math.max(index - 1, 0)]);
		}
	}

	/** Several lines pasted into a rule become as many rules. */
	function oninput(index: number) {
		const rule = rules[index];
		if (!rule.text.includes('\n')) return;
		const [first = '', ...rest] = tidy([rule.text]);
		rule.text = first;
		const added = rest.map((line, offset) => insert(index + 1 + offset, line));
		void focus(added.at(-1) ?? rule);
	}

	async function save(event: SubmitEvent) {
		event.preventDefault();
		if (!changed || phase !== 'idle') return;

		phase = 'busy';
		failed = false;
		try {
			await keep(draft);
			shown = draft;
			show(draft);
			// The button says it is done for a moment before it rests.
			phase = 'done';
			settling = setTimeout(() => (phase = 'idle'), 1400);
		} catch (error) {
			problem = error instanceof Error ? error.message : 'No se pudo guardar el cambio.';
			failed = true;
			phase = 'idle';
		}
	}
</script>

<form onsubmit={save}>
	<ol bind:this={list} class="rules">
		{#each rules as rule, index (rule.id)}
			<!-- The gap below each row is its own, so it folds away with it. -->
			<li transition:slide={{ duration: 260, easing: cubicOut }}>
				<div class="rule">
					<span class="number" aria-hidden="true">{index + 1}</span>
					<!-- Grows with the text: a hidden copy of it sets the height the field takes. -->
					<div class="grow" data-text={rule.text}>
						<textarea
							bind:value={rule.text}
							data-rule={rule.id}
							rows="1"
							aria-label="Regla {index + 1}"
							placeholder="Escribe una regla…"
							autocomplete="off"
							spellcheck="true"
							onkeydown={(event) => onkeydown(event, index)}
							oninput={() => oninput(index)}
						></textarea>
					</div>
					<button
						type="button"
						class="remove"
						aria-label="Quitar la regla {index + 1}"
						onclick={() => rules.splice(index, 1)}
					>
						<X size={14} strokeWidth={1.75} />
					</button>
				</div>
			</li>
		{/each}
	</ol>

	<button type="button" class="add" onclick={append}>
		<Plus size={14} strokeWidth={2} />Añadir regla
	</button>

	<div class="fold" inert={!failed}>
		<p class="settings-problem" role="alert">{problem}</p>
	</div>

	<div class="settings-actions">
		{#if original.length}
			<button
				type="button"
				class="settings-button restore"
				disabled={same(draft, tidy(original)) || phase === 'busy'}
				onclick={() => show(original)}
			>
				<RotateCcw size={14} strokeWidth={1.75} />Restablecer
			</button>
		{/if}
		<SaveButton {phase} disabled={!changed} />
	</div>
</form>

<style>
	.rules {
		margin-top: 0.75rem;
	}

	li {
		padding-bottom: 0.375rem;
	}

	.rule {
		display: grid;
		grid-template-columns: auto minmax(0, 1fr) auto;
		align-items: start;
		border-radius: var(--round-md);
		background-color: color-mix(in oklab, var(--color-ink) 5%, transparent);
		box-shadow: inset 0 0 0 1px var(--color-line);
		transition: box-shadow 180ms var(--ease-fluid);
	}

	.rule:focus-within {
		box-shadow: inset 0 0 0 1px var(--color-line-strong);
	}

	.number {
		width: 2.125rem;
		padding-top: 0.5rem;
		color: var(--color-muted);
		font-size: 0.75rem;
		font-variant-numeric: tabular-nums;
		line-height: 1.5rem;
		text-align: center;
		user-select: none;
	}

	.grow {
		display: grid;
	}

	.grow::after,
	textarea {
		grid-area: 1 / 1;
		padding: 0.5rem 0;
		font-size: 1rem;
		line-height: 1.5rem;
		white-space: pre-wrap;
		overflow-wrap: anywhere;
	}

	.grow::after {
		content: attr(data-text) ' ';
		visibility: hidden;
	}

	textarea {
		overflow: hidden;
		background: none;
		color: var(--color-ink);
		outline: none;
		resize: none;
	}

	textarea::placeholder {
		color: var(--color-muted);
		opacity: 0.7;
	}

	.remove {
		display: grid;
		place-items: center;
		width: 1.75rem;
		height: 1.75rem;
		margin: 0.375rem;
		border-radius: var(--round-sm);
		color: var(--color-muted);
		cursor: pointer;
		opacity: 0;
		transition:
			opacity 180ms var(--ease-fluid),
			color 180ms var(--ease-fluid),
			background-color 180ms var(--ease-fluid);
	}

	/* Out of the way until its rule is being looked at; always there where nothing can hover. */
	.rule:hover .remove,
	.rule:focus-within .remove {
		opacity: 1;
	}

	@media (hover: none) {
		.remove {
			opacity: 1;
		}
	}

	.remove:hover {
		background-color: var(--color-line);
		color: var(--color-ink);
	}

	.remove:focus-visible,
	.add:focus-visible {
		outline: 2px solid var(--color-ink);
		outline-offset: 2px;
	}

	.add {
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 0.375rem;
		width: 100%;
		height: 2.25rem;
		border: 1px dashed var(--color-line-strong);
		border-radius: var(--round-md);
		color: var(--color-muted);
		font-size: 0.875rem;
		font-weight: 500;
		cursor: pointer;
		transition:
			color 180ms var(--ease-fluid),
			background-color 180ms var(--ease-fluid),
			transform 180ms var(--ease-fluid);
	}

	.add:hover {
		background-color: var(--color-line);
		color: var(--color-ink);
	}

	.add:active {
		transform: scale(0.99);
	}

	.restore {
		margin-right: auto;
	}
</style>
