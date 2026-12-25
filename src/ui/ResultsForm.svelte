<script lang="ts">
	import { Button, Modal, TextField } from '@botzcore/ui';
	import { untrack } from 'svelte';
	import { crm } from '../crm/crm.svelte';
	import { money } from '../crm/said';

	// Con qué se compara: lo que solo sabe la persona.
	let { open = $bindable() }: { open: boolean } = $props();
	let since = $state('');
	let before = $state('');
	let cost = $state('');
	let field = $state<HTMLInputElement>();
	const dayIn = (at: number) => new Date(at - new Date(at).getTimezoneOffset() * 60_000).toISOString().slice(0, 10);
	const much = (said: string) => Number(said.replace(/\D/g, '')) || undefined;
	$effect(() => {
		if (!open) return;
		untrack(() => {
			const now = crm.data.results;
			since = dayIn(now?.since ?? Math.min(Date.now(), ...crm.data.contacts.map((one) => one.since)));
			before = now?.before ? String(now.before) : '';
			cost = now?.cost ? String(now.cost) : '';
		});
	});
	function done(event: SubmitEvent) {
		event.preventDefault();
		crm.compare({ since: since ? new Date(`${since}T00:00`).getTime() : Date.now(), before: much(before), cost: much(cost) });
		open = false;
	}
</script>

<Modal {open} title="Con qué comparar" said="Para saber si creces hace falta un punto de partida. Solo lo ves tú." width="26rem" onclose={() => (open = false)} initialFocusEl={() => field ?? null}>
	<form id="comparar" onsubmit={done} novalidate>
		<TextField label="Cuánto vendías al mes antes del CRM" hint={much(before) ? money(much(before)!) : 'Un promedio de tus últimos meses basta.'}><input class="settings-input figures" bind:this={field} inputmode="numeric" maxlength="16" bind:value={before} /></TextField>
		<TextField label="Desde cuándo usas el CRM"><input class="settings-input" type="date" max={dayIn(Date.now())} bind:value={since} /></TextField>
		<TextField label="Cuánto pagas al mes por tus bots (opcional)" hint={much(cost) ? money(much(cost)!) : 'Las campañas se suman solas.'}><input class="settings-input figures" inputmode="numeric" maxlength="16" bind:value={cost} /></TextField>
	</form>
	{#snippet ends()}
		<Button label="Cancelar" onclick={() => (open = false)} />
		<Button type="submit" form="comparar" look="primary" label="Guardar" />
	{/snippet}
</Modal>
