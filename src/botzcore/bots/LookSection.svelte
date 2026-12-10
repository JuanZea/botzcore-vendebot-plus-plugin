<script lang="ts">
	import { onDestroy, untrack } from 'svelte';
	import { AvatarEditor, seedOf, type Look } from '@botzcore/ui';
	import type { Bot } from '../../kit.ts';
	import { lookOf } from './look.ts';

	// What a bot looks like: the editor of botzcore's interface (@botzcore/ui), on the look the engine keeps of it.
	// There is nothing to press to keep it: each change is kept a moment after the last, as its person leaves it.

	type Props = {
		bot: Bot;
		/** Keeps it. Rejects with why, in the person's words, when it could not. */
		onkeep: (bot: string, look: string) => Promise<void>;
	};

	let { bot, onkeep }: Props = $props();

	// Its own from when it was opened: what is being chosen is not undone by the engine telling of the last one kept.
	let look = $state<Look>(untrack(() => lookOf(bot)));
	let problem = $state('');

	let waiting: ReturnType<typeof setTimeout> | undefined;
	let pending: Look | undefined;

	async function keep() {
		clearTimeout(waiting);
		if (!pending) return;
		const kept = JSON.stringify(pending);
		pending = undefined;
		try {
			await onkeep(bot.id, kept);
			problem = '';
		} catch (why) {
			problem = why instanceof Error ? why.message : 'El motor no pudo hacerlo.';
		}
	}

	function changed(next: Look) {
		pending = next;
		clearTimeout(waiting);
		waiting = setTimeout(keep, 500);
	}

	// What was chosen last is kept even if the section is left before its moment came.
	onDestroy(() => void keep());
</script>

<section>
	<AvatarEditor bind:look seed={seedOf(bot.id)} onchange={changed} />
	{#if problem}<p class="look-problem" role="alert">No se guardó: {problem}</p>{/if}
</section>

<style>
	.look-problem {
		margin-top: 0.75rem;
		color: var(--color-problem);
		font-size: 0.8125rem;
	}
</style>
