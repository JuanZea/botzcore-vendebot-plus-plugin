<script lang="ts">
	import { Button, Switch } from '@botzcore/ui';
	import Plus from '@lucide/svelte/icons/plus';
	import Puzzle from '@lucide/svelte/icons/puzzle';
	import Trash from '@lucide/svelte/icons/trash-2';
	import PageHeader from '#lib/components/PageHeader.svelte';
	import Reach from '#lib/components/Reach.svelte';
	import { getGo } from '#lib/go.ts';
	import { getPlacing } from '#lib/places.svelte.ts';
	import { getPlugging } from '#lib/plugged.svelte.ts';
	import { getSeeing } from '#lib/seen.svelte.ts';
	import type { Plugged } from '../kit.ts';

	// Los plugins de Vendebot: lo que le añade algo sin ser parte de él. Los lista y los guarda botzcore, y cada persona
	// enciende los suyos. Uno de terceros se añade por su enlace, y encenderlo es confiar en quien lo hizo.
	const go = getGo();
	const seeing = getSeeing();
	const plugging = getPlugging();
	// Cada negocio tiene sus plugins, y los cambia su dueño: quien está de invitado los usa como estén.
	const placing = getPlacing();

	let problem = $state('');
	let busy = $state<string>();
	/** El de terceros que se va a encender, mientras se lee su aviso; y el que se va a quitar. */
	let trusting = $state<string>();
	let removing = $state<string>();

	async function doing(id: string, what: () => Promise<void>) {
		busy = id;
		problem = '';
		try {
			await what();
		} catch (wrong) {
			problem = wrong instanceof Error ? wrong.message : 'botzcore no lo hizo.';
		}
		busy = undefined;
		trusting = removing = undefined;
	}

	function turn(plugin: Plugged, on: boolean) {
		// Encender uno de terceros pide leer antes su aviso.
		if (on && !plugin.official && !plugin.suggested) return void (trusting = plugin.id);
		void doing(plugin.id, () => go.plugins.turn(plugin.id, on));
	}

	let link = $state('');
	async function add(event: SubmitEvent) {
		event.preventDefault();
		await doing('add', () => go.plugins.add(link.trim()));
		if (!problem) link = '';
	}
</script>

<div class="mx-auto flex max-w-3xl flex-col gap-5 p-4 md:p-6">
	<PageHeader title="Integraciones" description="Plugins que le añaden algo a Vendebot." />

	{#if !seeing.open}
		<Reach standing={seeing.seen.standing === 'open' ? 'reaching' : seeing.seen.standing} />
	{:else}
		{#if problem}<p class="text-sm text-problem" role="alert">{problem}</p>{/if}

		<ul class="card flex flex-col divide-y divide-line">
			{#each plugging.list as plugin (plugin.id)}
				<li class="flex flex-col gap-2 p-4">
					<div class="flex items-center gap-3">
						<span class="grid size-10 shrink-0 place-items-center rounded-[var(--round-md)] bg-accent-soft text-accent"><Puzzle class="size-5" /></span>
						<div class="min-w-0 flex-1">
							<p class="flex flex-wrap items-center gap-x-2 gap-y-1 font-medium">
								<span class="min-w-0 wrap-anywhere">{plugin.name}</span>
								{#if !plugin.official}<span class="chip">{plugin.suggested ? 'Sugerido' : 'De terceros'}</span>{/if}
							</p>
							<p class="wrap-anywhere text-xs text-muted">{plugin.description}</p>
						</div>
						{#if placing.owned && !plugin.official && !plugin.on && plugin.added !== false}
							<button class="icon-btn" onclick={() => (removing = plugin.id)} aria-label="Quitar {plugin.name}" title="Quitar"><Trash class="size-4" /></button>
						{/if}
						{#if plugin.added === false}
							<!-- Uno de los que botzcore lista, que aquí aún no se añadió: añadirlo lo descarga y lo deja listo, apagado. -->
							<Button look="bordered" label={busy === plugin.id ? 'Añadiendo…' : 'Añadir'} disabled={busy === plugin.id || !placing.owned} onclick={() => doing(plugin.id, () => go.plugins.add(plugin.at))} />
						{:else}
							<!-- Encendido también mientras se lee el aviso de uno de terceros: cancelarlo lo devuelve. -->
							<Switch bind:checked={() => plugin.on || trusting === plugin.id, (on) => turn(plugin, on)} disabled={busy === plugin.id || !placing.owned} label="Encender {plugin.name}" />
						{/if}
					</div>
					{#if trusting === plugin.id}
						<div class="flex flex-wrap items-center gap-2 rounded-[var(--radius)] bg-warn-soft p-3">
							<p class="min-w-0 basis-full text-sm sm:basis-auto sm:flex-1">No es de botzcore. Encendido, puede ver y cambiar tus bots: enciéndelo solo si confías en quien lo hizo.</p>
							<Button look="bordered" label="Cancelar" onclick={() => (trusting = undefined)} />
							<Button look="primary" label="Encender" disabled={busy === plugin.id} onclick={() => doing(plugin.id, () => go.plugins.turn(plugin.id, true))} />
						</div>
					{:else if removing === plugin.id}
						<div class="flex flex-wrap items-center gap-2">
							<p class="min-w-0 basis-full wrap-anywhere text-sm sm:basis-auto sm:flex-1">¿Quitar «{plugin.name}»? Se borra también lo que guardó.</p>
							<Button look="bordered" label="Cancelar" onclick={() => (removing = undefined)} />
							<Button look="bordered" tone="danger" label="Quitar" disabled={busy === plugin.id} onclick={() => doing(plugin.id, () => go.plugins.remove(plugin.id))} />
						</div>
					{/if}
				</li>
			{:else}
				<li class="p-6 text-center text-muted">Aún no hay ninguno.</li>
			{/each}
		</ul>

		{#if !placing.owned}
			<p class="wrap-anywhere text-sm text-muted">Los plugins de «{placing.name}» los añade y los enciende quien creó el negocio.</p>
		{:else}
		<form class="card flex flex-col gap-2 p-4" onsubmit={add}>
			<label class="font-medium" for="plugin-link">Añadir por enlace</label>
			<div class="flex gap-2">
				<input id="plugin-link" class="field min-w-0 flex-1" bind:value={link} placeholder="https://github.com/alguien/su-plugin" maxlength="500" disabled={busy === 'add'} />
				<Button look="primary" type="submit" icon={Plus} label="Añadir" disabled={busy === 'add' || !link.trim()} />
			</div>
		</form>
		{/if}
	{/if}
</div>
