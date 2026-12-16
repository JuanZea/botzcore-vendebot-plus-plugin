<script lang="ts">
	import FirstBot from '#lib/components/FirstBot.svelte';
	import Reach from '#lib/components/Reach.svelte';
	import { getSeeing } from '#lib/seen.svelte.ts';
	import Bot from './Bot.svelte';

	// Bots: el espacio de un bot, directamente (bots/<id>, y bots/<id>/ajustes con su ventana de ajustes). Sin uno dicho,
	// el último en que se estuvo, o el primero; los demás están a un lado, en sus caras. Sin ninguno, crear el primero.
	let { path = '' }: { path?: string } = $props();
	const seeing = getSeeing();

	// bots/<id>, bots/<id>/ajustes, y bots/<id>/c/<conversación>, con esa conversación abierta.
	const [, said, tab, extra] = $derived(path.replace(/^\/+/, '').split('/'));

	// El último en que se estuvo, recordado en este navegador.
	const remembered = 'vendebot-plus-last-bot';
	const chosen = $derived.by(() => {
		if (said) return said;
		const last = localStorage.getItem(remembered);
		const bots = seeing.seen.bots;
		return (bots.find((one) => one.id === last) ?? bots[0])?.id;
	});
	$effect(() => {
		if (chosen && seeing.bot(chosen)) localStorage.setItem(remembered, chosen);
	});
</script>

{#if seeing.seen.standing !== 'open'}
	<div class="mx-auto max-w-6xl p-4 md:p-6"><Reach standing={seeing.seen.standing} /></div>
{:else if chosen}
	<Bot id={chosen} editing={tab === 'ajustes'} session={tab === 'c' ? extra : undefined} />
{:else}
	<FirstBot />
{/if}
