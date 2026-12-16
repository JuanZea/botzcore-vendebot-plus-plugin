<script lang="ts">
	import { Button } from '@botzcore/ui';
	import LogIn from '@lucide/svelte/icons/log-in';
	import Mark from './Mark.svelte';
	import { getGo } from '#lib/go.ts';

	// Lo que se ve sin haber entrado, en lugar de Vendebot: nada de él es de nadie hasta saber quién es. Se entra en
	// botzcore, que es quien lleva las cuentas, y de allí se vuelve aquí ya dentro.
	let { waiting = false }: { waiting?: boolean } = $props();
	const go = getGo();
</script>

<div class="plus plus-screen grid place-items-center overflow-y-auto">
	<div class="flex w-full max-w-xs flex-col items-center gap-5 p-4 text-center">
		<span class="grid size-16 place-items-center rounded-[calc(var(--radius)_+_0.25rem)] bg-ink text-card shadow-[inset_0_1px_0_rgb(255_255_255/0.18),0_10px_24px_-10px_rgb(0_0_0/0.6)]">
			<Mark class="size-10" />
		</span>
		{#if !waiting}
			<div class="flex flex-col gap-1">
				<h1 class="text-xl font-semibold tracking-tight">VendeBot</h1>
				<p class="text-muted">Entra con tu cuenta de botzcore para ver tus negocios y tus bots.</p>
			</div>
			<Button look="primary" icon={LogIn} label="Entrar" class="h-10 w-full justify-center text-base" onclick={() => go.bots.enter()} />
		{/if}
	</div>
</div>
