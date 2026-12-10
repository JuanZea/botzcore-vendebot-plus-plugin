<script lang="ts">
	import Plus from '@lucide/svelte/icons/plus';
	import Mark from '#lib/components/Mark.svelte';
	import Reach from '#lib/components/Reach.svelte';
	import { getGo } from '#lib/go.ts';
	import { getSeeing } from '#lib/seen.svelte.ts';
	import { nameLength } from '../botzcore/bots/name.ts';
	import Bot from './Bot.svelte';

	// Bots: el espacio de un bot, directamente (bots/<id>, y bots/<id>/ajustes con su ventana de ajustes). Sin uno dicho,
	// el último en que se estuvo, o el primero; los demás están a un lado, en sus caras. Sin ninguno, crear el primero.
	let { path = '' }: { path?: string } = $props();
	const go = getGo();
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

	// El primero, cuando no hay ninguno.
	let name = $state('');
	let busy = $state(false);
	let problem = $state('');
	async function create(event: SubmitEvent) {
		event.preventDefault();
		busy = true;
		problem = '';
		try {
			await go.bots.create(name.trim());
			name = '';
		} catch (wrong) {
			problem = wrong instanceof Error ? wrong.message : 'No se pudo crear el bot.';
		}
		busy = false;
	}
</script>

{#if seeing.seen.standing !== 'open'}
	<div class="mx-auto max-w-6xl p-4 md:p-6"><Reach standing={seeing.seen.standing} /></div>
{:else if chosen}
	<Bot id={chosen} editing={tab === 'ajustes'} session={tab === 'c' ? extra : undefined} />
{:else}
	<div class="grid h-full place-items-center p-6">
		<form class="flex w-full max-w-sm flex-col items-center gap-4 text-center" onsubmit={create}>
			<Mark class="pressed-mark size-20" />
			<h2 class="text-lg font-semibold tracking-tight">Crea tu primer bot</h2>
			<div class="flex w-full gap-2">
				<input bind:value={name} class="field min-w-0 flex-1" placeholder="Nombre, por ejemplo «Vendedor»" maxlength={nameLength} disabled={busy} aria-label="Nombre del bot" />
				<button class="btn btn-primary" disabled={busy || !name.trim()}><Plus class="size-4" /> {busy ? 'Creando…' : 'Crear'}</button>
			</div>
			{#if problem}<p class="text-xs text-problem" role="alert">{problem}</p>{/if}
		</form>
	</div>
{/if}
