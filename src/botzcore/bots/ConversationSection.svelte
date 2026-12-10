<script lang="ts">
	import { onMount } from 'svelte';
	import ArchiveRestore from '@lucide/svelte/icons/archive-restore';
	import MessageSquare from '@lucide/svelte/icons/message-square';
	import type { Binned, Bot } from '../../kit.ts';

	// The bin of a bot, as botzcore has it: where each conversation that was ended waits thirty days to be put back or
	// gone for good. In Vendebot a bot has several conversations, each ended on its own (Conversaciones), and none to
	// clear as botzcore's one: so only the bin is here.

	type Props = {
		bot: Bot;
		/** What it has in the bin, as last told: none until that is known. */
		binned: Binned[] | undefined;
		/** Each rejects with why, in the person's words, when it could not. */
		onlook: (bot: string) => Promise<void>;
		onrestore: (bot: string, session: string) => Promise<void>;
		onpurge: (bot: string, session: string) => Promise<void>;
	};

	let { bot, binned, onlook, onrestore, onpurge }: Props = $props();

	/** How long something stays in the bin, as the engine has it (`sessions::KEPT`). */
	const kept = 30 * 24 * 60 * 60 * 1000;

	let busy = $state(false);
	/** Which one in the bin is asked about being gone for good. */
	let purging = $state<string>();
	// What went wrong, kept while it folds away so its words do not vanish first.
	let problem = $state('');
	let failed = $state(false);

	const told = (why: unknown) => {
		problem = why instanceof Error ? why.message : 'El motor no pudo hacerlo.';
		failed = true;
	};

	async function doing(what: () => Promise<void>) {
		if (busy) return;
		busy = true;
		failed = false;
		try {
			await what();
		} catch (why) {
			told(why);
		} finally {
			busy = false;
		}
	}

	onMount(() => void onlook(bot.id).catch(told));

	const days = (trashed: number) => Math.max(1, Math.ceil((trashed + kept - Date.now()) / 86_400_000));
	const aside = ({ said, trashed }: Binned) => `${said} ${said === 1 ? 'mensaje' : 'mensajes'} · se elimina en ${days(trashed)} ${days(trashed) === 1 ? 'día' : 'días'}`;
</script>

<div class="settings-part">
	<h3 class="settings-heading">Papelera</h3>
	<p class="settings-description">Las conversaciones con {bot.name} que terminaste, enteras, durante 30 días. Restaurar una la devuelve a sus conversaciones.</p>
	<div class="fold" inert={!failed}>
		<p class="settings-problem" role="alert">{problem}</p>
	</div>
	{#if binned?.length}
		<ul class="settings-rows">
			{#each binned as one (one.id)}
				<li class="settings-row">
					<span class="settings-row-icon"><MessageSquare size={16} strokeWidth={1.75} /></span>
					<div class="settings-row-what">
						<p class="settings-row-name">{one.began ?? one.name ?? 'Sin nombre'}</p>
						<p class="settings-row-aside">{one.name ? `${one.name} · ` : ''}{aside(one)}</p>
					</div>
					{#if purging === one.id}
						<button type="button" class="settings-button" disabled={busy} onclick={() => (purging = undefined)}>Cancelar</button>
						<button type="button" class="settings-button danger" disabled={busy} onclick={() => doing(() => onpurge(bot.id, one.id))}>Eliminar para siempre</button>
					{:else}
						<button type="button" class="settings-button" disabled={busy} onclick={() => (purging = one.id)}>Eliminar</button>
						<button type="button" class="settings-button" disabled={busy} onclick={() => doing(() => onrestore(bot.id, one.id))}><ArchiveRestore size={14} strokeWidth={1.75} /> Restaurar</button>
					{/if}
				</li>
			{/each}
		</ul>
	{:else if binned}
		<p class="none">La papelera está vacía.</p>
	{/if}
</div>

<style>
	.none {
		margin-top: 0.875rem;
		color: var(--color-muted);
		font-size: 0.875rem;
	}

	.settings-row .settings-button {
		display: inline-flex;
		align-items: center;
		gap: 0.375rem;
	}
</style>
