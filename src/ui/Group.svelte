<script lang="ts">
	import { goto } from '$app/navigation';
	import { Button, Modal, TextField } from '@botzcore/ui';
	import { untrack } from 'svelte';
	import { crm } from '../crm/crm.svelte';
	import { areaName, areaOf, type Room } from '../crm/types';
	import Face from './Face.svelte';

	// Un grupo de bots: cómo se llama y quiénes están. Nuevo, o el que se cambia.
	let { open = $bindable(false), room }: { open?: boolean; room?: Room } = $props();
	let name = $state('');
	let bots = $state<string[]>([]);
	let field = $state<HTMLInputElement>();
	$effect(() => {
		if (!open) return;
		untrack(() => {
			name = room?.name ?? '';
			bots = [...(room?.bots ?? [])];
		});
	});
	const ready = $derived(!!name.trim() && bots.length > 0);

	function done(event: SubmitEvent) {
		event.preventDefault();
		if (!ready) return;
		const id = crm.gather(name.trim(), bots, room?.id);
		open = false;
		if (!room) void goto(`/equipo?con=${id}`, { reset: false });
	}
</script>

<Modal {open} title={room ? 'Editar grupo' : 'Nuevo grupo'} said={room ? undefined : 'Para que varios bots resuelvan algo juntos, contigo delante.'} width="24rem" onclose={() => (open = false)} initialFocusEl={() => field ?? null}>
	<form id="grupo" onsubmit={done}>
		<TextField label="De qué va"><input class="settings-input" bind:this={field} bind:value={name} maxlength="48" autocomplete="off" placeholder="Por ejemplo, Tiempos de entrega" /></TextField>
		<fieldset>
			<legend>Quiénes están</legend>
			{#each crm.data.bots as bot (bot.id)}
				<label><Face who={bot.id} size={32} /><span class="who"><strong>{bot.name}</strong><span class="quiet cut">{[areaName(areaOf(bot)), bot.does].filter(Boolean).join('. ')}</span></span><input type="checkbox" value={bot.id} bind:group={bots} /></label>
			{/each}
		</fieldset>
	</form>
	{#snippet ends()}
		<Button label="Cancelar" onclick={() => (open = false)} />
		<Button type="submit" form="grupo" look="primary" label={room ? 'Guardar' : 'Crear grupo'} disabled={!ready} />
	{/snippet}
</Modal>

<style>
	form {
		display: grid;
		gap: 1.25rem;
	}
	legend {
		padding-bottom: 0.375rem;
		font-size: 0.875rem;
		font-weight: 500;
	}
	label {
		display: flex;
		align-items: center;
		gap: 0.75rem;
		min-height: 3rem;
		cursor: pointer;
	}
	.who {
		display: grid;
		flex: 1;
		min-width: 0;
	}
	strong {
		font-size: 0.875rem;
		font-weight: 500;
	}
	input[type='checkbox'] {
		width: 1.125rem;
		height: 1.125rem;
		accent-color: var(--accent);
	}
</style>
