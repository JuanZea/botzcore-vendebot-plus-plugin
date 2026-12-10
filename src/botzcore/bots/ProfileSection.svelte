<script lang="ts">
	import { onDestroy, untrack } from 'svelte';
	import type { Bot } from '../../kit.ts';
	import Confirm from '../settings/Confirm.svelte';
	import SaveButton from '../settings/SaveButton.svelte';
	import { named, nameLength } from './name.ts';

	// Who a bot is: what it is called, and the way to be rid of it (osz's BotSection, of which only this is here
	// yet: its face and the rest come as there is something behind them).

	type Props = {
		bot: Bot;
		/** Each rejects with why, in the person's words, when it could not. */
		onrename: (bot: string, name: string) => Promise<void>;
		onremove: (bot: string) => Promise<void>;
		/** Called once it is gone. */
		onremoved: () => void;
		/** Whether whoever is on the page may change it, and remove it: what they may not is not offered. */
		edits?: boolean;
		removes?: boolean;
	};

	let { bot, onrename, onremove, onremoved, edits = true, removes = true }: Props = $props();

	let draft = $state(untrack(() => bot.name));
	const name = $derived(named(draft));
	const renamed = $derived(name !== null && name !== bot.name);

	let phase = $state<'idle' | 'busy' | 'done'>('idle');
	let confirming = $state(false);
	let removing = $state(false);
	// What went wrong, kept while it folds away so its words do not vanish first.
	let problem = $state('');
	let failed = $state(false);

	let settling: ReturnType<typeof setTimeout> | undefined;
	onDestroy(() => clearTimeout(settling));

	const told = (why: unknown) => {
		problem = why instanceof Error ? why.message : 'El motor no pudo hacerlo.';
		failed = true;
	};

	async function rename(event: SubmitEvent) {
		event.preventDefault();
		if (!name || !renamed || phase !== 'idle') return;
		phase = 'busy';
		failed = false;
		try {
			await onrename(bot.id, name);
			draft = name;
			phase = 'done';
			settling = setTimeout(() => (phase = 'idle'), 1400);
		} catch (why) {
			told(why);
			phase = 'idle';
		}
	}

	async function remove() {
		removing = true;
		failed = false;
		try {
			await onremove(bot.id);
			onremoved();
		} catch (why) {
			told(why);
			confirming = false;
		} finally {
			removing = false;
		}
	}
</script>

<form class="settings-part" onsubmit={rename} inert={!edits}>
	<h3 class="settings-heading">Nombre</h3>
	<p class="settings-description">Como lo ves en la lista, y como él sabe que se llama.</p>
	<div class="named">
		<input class="settings-input" bind:value={draft} name="name" aria-label="Nombre" aria-invalid={name === null ? 'true' : undefined} placeholder="Sin nombre" maxlength={nameLength} autocomplete="off" spellcheck="false" />
		<SaveButton {phase} disabled={!renamed} />
	</div>
</form>

{#if removes}
<div class="settings-part">
	<h3 class="settings-heading">Eliminar</h3>
	<div class="fold" inert={!failed}>
		<p class="settings-problem" role="alert">{problem}</p>
	</div>
	<Confirm question="¿Eliminar el bot y todo lo suyo?" action="Eliminar" bind:asking={confirming} busy={removing} onconfirm={remove}>
		{#snippet children(ask)}
			<p class="hint">Sus reglas y su conversación son solo suyas, y se van con él.</p>
			<button type="button" class="settings-button" onclick={ask}>Eliminar bot</button>
		{/snippet}
	</Confirm>
</div>
{/if}

<style>
	.named {
		display: flex;
		gap: 0.5rem;
		margin-top: 0.75rem;
	}

	.named input {
		flex: 1;
		min-width: 0;
	}

	.hint {
		flex: 1;
		min-width: 0;
		color: var(--color-muted);
		font-size: 0.875rem;
	}
</style>
