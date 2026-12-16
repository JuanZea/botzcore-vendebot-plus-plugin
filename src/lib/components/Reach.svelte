<script lang="ts">
	import { Button } from '@botzcore/ui';
	import Mark from '#lib/components/Mark.svelte';
	import { getGo } from '#lib/go.ts';
	import type { Standing } from '../../kit.ts';

	// Lo que se ve mientras no se llega al motor de botzcore, donde viven los bots y sus conversaciones: hay que entrar,
	// dejar que la página hable con este equipo, o esperar a que conteste.
	let { standing }: { standing: Exclude<Standing, 'open'> } = $props();
	const go = getGo();
</script>

{#if standing === 'out'}
	<div class="cutout flex min-h-56 flex-col items-center justify-center gap-3 text-muted">
		<Mark class="pressed-mark size-20" />
		<p class="font-medium text-ink">Tus bots viven en botzcore</p>
		<Button look="primary" label="Entrar en botzcore" onclick={() => go.bots.enter()} />
	</div>
{:else if standing === 'unasked'}
	<!-- El navegador no deja a una página hablar con este equipo hasta que la persona lo permite: lo pregunta al pulsar. -->
	<div class="cutout flex min-h-56 flex-col items-center justify-center gap-3 text-muted">
		<Mark class="pressed-mark size-20" />
		<p class="font-medium text-ink">Conecta Vendebot con tu motor de botzcore</p>
		<Button look="primary" label="Conectar" onclick={() => go.bots.allow()} />
	</div>
{:else if standing === 'away'}
	<div class="cutout flex min-h-56 flex-col items-center justify-center gap-2 text-muted">
		<Mark class="pressed-mark size-20" />
		<p class="font-medium text-ink">No se alcanza tu motor de botzcore</p>
		<p class="text-xs">Enciéndelo en este equipo, o en «Máquinas» de botzcore.</p>
	</div>
{:else}
	<p class="py-10 text-center text-muted">Buscando tu motor de botzcore…</p>
{/if}
