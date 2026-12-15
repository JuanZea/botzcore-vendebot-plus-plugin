<script lang="ts">
	import { tick } from 'svelte';
	import SlidersHorizontal from '@lucide/svelte/icons/sliders-horizontal';
	import VolumeX from '@lucide/svelte/icons/volume-x';
	import X from '@lucide/svelte/icons/x';
	import { getGo } from '#lib/go.ts';
	import { validRules, type PendingRules } from '#lib/pending.ts';

	let { rules = $bindable() }: { rules: PendingRules } = $props();
	const go = getGo();
	let dialog: HTMLDialogElement;
	let edit = $state<PendingRules>();
	let busy = $state(false);
	let error = $state('');

	async function open() {
		edit = { ...rules };
		error = '';
		await tick();
		dialog.showModal();
	}

	async function save(event: SubmitEvent) {
		event.preventDefault();
		if (!edit || busy || !validRules(edit)) return;
		busy = true;
		error = '';
		try {
			const next = { ...edit };
			await go.talks.closures.configure(next);
			rules = next;
			dialog.close();
		} catch {
			error = 'No se guardaron los ajustes. Comprueba la conexión y vuelve a intentarlo.';
		} finally {
			busy = false;
		}
	}
</script>

<button class="btn btn-ghost" onclick={open} aria-haspopup="dialog" aria-label="Ajustes de pendientes" title={rules.silent ? "Ajustes de pendientes · Silencio activo" : "Ajustes de pendientes"}>
	{#if rules.silent}<VolumeX class="size-5" /><span class="hidden sm:inline">Silencio activo</span>{:else}<SlidersHorizontal class="size-5" /><span class="hidden sm:inline">Ajustes</span>{/if}
</button>

<dialog bind:this={dialog} class="card" aria-labelledby="pending-settings-title" oncancel={(event) => { if (busy) event.preventDefault(); }}>
	{#if edit}
		<form onsubmit={save} class="flex flex-col gap-5 p-5">
			<header class="flex items-center justify-between gap-3">
				<h2 class="text-lg font-semibold" id="pending-settings-title">Ajustes de pendientes</h2>
				<button type="button" class="icon-btn" aria-label="Cerrar ajustes de pendientes" disabled={busy} onclick={() => dialog.close()}><X class="size-5" /></button>
			</header>
			<fieldset class="flex min-w-0 flex-col gap-5" disabled={busy}>
				<label class="flex cursor-pointer items-start gap-3">
					<input type="checkbox" class="mt-1 size-5 shrink-0 accent-ink" bind:checked={edit.silent} />
					<span>
						<span class="block font-semibold">Mantener silencio hasta resolver los pendientes</span>
						<span class="mt-1 block text-sm text-muted">Solo el equipo podrá responder al cliente mientras tenga asuntos abiertos.</span>
					</span>
				</label>
				<div class="border-t border-line pt-4">
					<h3 class="font-semibold">Prioridad por cliente</h3>
					<p class="mt-1 text-sm text-muted">20 puntos por pendiente y 5 por cada 15 minutos de espera. Máximo 100.</p>
					<div class="mt-3 grid grid-cols-2 gap-3">
						<label>Alta desde<input class="field mt-1 w-full" type="number" required min="1" max="99" bind:value={edit.high} /></label>
						<label>Urgente desde<input class="field mt-1 w-full" type="number" required min="2" max="100" bind:value={edit.urgent} /></label>
					</div>
					{#if edit.high >= edit.urgent}<p class="mt-2 text-sm text-problem" role="alert">El umbral urgente debe superar al de prioridad alta.</p>{/if}
				</div>
				<label class="flex flex-wrap items-center justify-between gap-2">
					<span>Mostrar «Acumulados» desde</span>
					<span class="flex items-center gap-2"><input type="number" class="field w-20" min="2" max="99" required bind:value={edit.multiple} /> pendientes</span>
				</label>
			</fieldset>
			{#if error}<p class="text-sm text-problem" role="alert">{error}</p>{/if}
			<footer class="flex flex-wrap justify-end gap-2">
				<button type="button" class="btn btn-ghost" disabled={busy} onclick={() => dialog.close()}>Cancelar</button>
				<button type="submit" class="btn btn-primary" disabled={busy || !validRules(edit)}>{busy ? 'Guardando…' : 'Guardar ajustes'}</button>
			</footer>
		</form>
	{/if}
</dialog>

<style>
	dialog {
		width: min(32rem, 100% - 1.5rem);
		max-height: calc(100dvh - 2rem);
		margin: auto;
		background: var(--color-card);
		color: var(--color-ink);
	}
	dialog::backdrop { background: var(--scrim); }
	button:disabled { opacity: 0.5; cursor: default; }
</style>
