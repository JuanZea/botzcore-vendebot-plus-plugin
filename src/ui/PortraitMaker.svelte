<script lang="ts">
	import { Avatar, seedOf } from '@botzcore/ui';
	import { crm } from '../crm/crm.svelte';
	import { portraitKey, portraitOf, take } from './portraits.svelte';

	// El taller: hace el retrato de cada bot en sus dos tamaños en ratos libres, uno por uno y fuera de la vista, para que una lista con
	// muchas caras no tenga que dibujarlas todas la primera vez.
	const sizes = [36, 72];
	let tried = $state.raw<string[]>([]);
	const next = $derived(crm.data.bots.flatMap((bot) => sizes.map((size) => ({ bot, size, key: portraitKey(bot.look, size) }))).find((one) => !portraitOf(one.key) && !tried.includes(one.key)));
	let ready = $state(false);
	$effect(() => {
		const timer = setTimeout(() => (ready = true), 500);
		return () => clearTimeout(timer);
	});
	const idle = (then: () => void) => ('requestIdleCallback' in window ? requestIdleCallback(then, { timeout: 600 }) : setTimeout(then, 80));
	let host = $state<HTMLElement>();
	$effect(() => {
		if (!host || !next) return;
		const [node, { key }] = [host, next];
		let here = true;
		idle(() => {
			if (!here) return;
			void take(node, key).finally(() => (tried = [...tried, key]));
		});
		return () => (here = false);
	});
</script>

{#if ready && next}
	{#key next.key}<div bind:this={host} aria-hidden="true"><Avatar avatar={next.bot.look} seed={seedOf(next.bot.id)} size={next.size} still quiet /></div>{/key}
{/if}

<style>
	div {
		position: fixed;
		top: 0;
		left: 0;
		visibility: hidden;
		pointer-events: none;
		contain: strict;
	}
</style>
