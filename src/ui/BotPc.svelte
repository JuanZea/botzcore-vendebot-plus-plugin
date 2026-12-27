<script lang="ts">
	import { Segments, ToolButton } from '@botzcore/ui';
	import Pointer from '@lucide/svelte/icons/mouse-pointer-2';
	import Release from '@lucide/svelte/icons/mouse-pointer-2-off';
	import { untrack, type Snippet } from 'svelte';
	import { crm } from '../crm/crm.svelte';
	import type { Bot } from '../crm/types';
	import { heart, type Which } from '../shell/heart.svelte';
	import Drive from './Drive.svelte';

	// Lo que un bot tiene delante, en directo, tal como se ve en botzcore: su mini PC y, donde tiene los dos, también su navegador.
	let { bot, small = false, before, after }: { bot: Bot; /** Solo para verlo de reojo: sin tomarlo. */ small?: boolean; /** Lo que va a los lados de su nombre. */ before?: Snippet; after?: Snippet } = $props();
	const both = $derived(heart.both(bot.id));
	let which = $state<Which>('computer');
	// Se empieza por el que esté encendido: el mini PC, si no hay ninguno o están los dos.
	$effect(() => {
		const id = bot.id;
		if (!both) return;
		untrack(() => {
			which = 'computer';
			void (async () => {
				if ((await heart.power(id, false, 'computer')) !== 'on' && (await heart.power(id, false, 'browser')) === 'on' && id === bot.id) which = 'browser';
			})();
		});
	});
	const working = $derived(crm.working(bot.id));
	let drive = $state<ReturnType<typeof Drive>>();
	let control = $state<'view' | 'pending' | 'mine'>('view');
</script>

<div class={['pc', { small }]}>
	<header>
		{@render before?.()}
		{#if both}<Segments size="small" bind:value={which} options={[{ value: 'computer', label: 'Mini PC' }, { value: 'browser', label: 'Navegador' }]} label="Qué se ve de {bot.name}" />{:else}<h2 class="part-title">Mini PC</h2>{/if}
		<span class="gap"></span>
		{#if !small}<ToolButton label={control === 'mine' ? 'Devolver el control' : 'Tomar el control'} icon={control === 'mine' ? Release : Pointer} disabled={control === 'pending' || !!working} aria-pressed={control === 'mine'} onclick={() => drive?.grab()} />{/if}
		{@render after?.()}
	</header>
	{#key `${bot.id} ${which}`}
		<Drive bind:this={drive} bind:control {bot} {which} glance site={{ name: which === 'computer' ? 'su mini PC' : 'su navegador', url: '', enter: '', inside: true, looking: !!working && which === 'browser', check: () => {} }} />
	{/key}
</div>

<style>
	.pc {
		display: flex;
		flex-direction: column;
		height: 100%;
		min-width: 0;
	}
	header {
		display: flex;
		flex: none;
		align-items: center;
		gap: 0.5rem;
		height: 3.75rem;
		padding-inline: 1rem 0.625rem;
	}
	.small header {
		height: 2.75rem;
		padding-inline: 0.875rem 0.25rem;
	}
	.gap {
		flex: 1;
	}
</style>
