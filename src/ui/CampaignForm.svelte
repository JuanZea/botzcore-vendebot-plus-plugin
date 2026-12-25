<script lang="ts">
	import { Button, Modal, Select, TextField } from '@botzcore/ui';
	import { untrack } from 'svelte';
	import { crm } from '../crm/crm.svelte';
	import { money } from '../crm/said';
	import { areaOf } from '../crm/types';
	import { shell } from './shell.svelte';

	// Una campaña: qué busca, con qué producto, quién la lleva, cuándo y con cuánto. El dinero lo pone la persona: ningún bot lo cambia.
	const editing = $derived(crm.campaign(shell.campaigning?.id));
	let name = $state('');
	let goal = $state('');
	let product = $state('');
	let owner = $state('yo');
	let from = $state('');
	let until = $state('');
	let budget = $state('');
	let spent = $state('');
	let tried = $state(false);
	let first = $state<HTMLInputElement>();

	const dayIn = (at: number) => new Date(at - new Date(at).getTimezoneOffset() * 60_000).toISOString().slice(0, 10);
	const at = (day: string) => (day ? new Date(`${day}T10:00`).getTime() : undefined);
	const much = (said: string) => Number(said.replace(/\D/g, '')) || undefined;
	// Quien lleva una campaña suele ser de marketing: van primero.
	const bots = $derived([...crm.data.bots].sort((a, b) => Number(areaOf(b) === 'marketing') - Number(areaOf(a) === 'marketing')));
	$effect(() => {
		if (!shell.campaigning) return;
		untrack(() => {
			name = editing?.name ?? '';
			goal = editing?.goal ?? '';
			product = editing?.product ?? '';
			owner = editing?.owner ?? (bots[0] && areaOf(bots[0]) === 'marketing' ? bots[0].id : 'yo');
			from = dayIn(editing?.from ?? Date.now());
			until = editing?.until ? dayIn(editing.until) : '';
			budget = editing?.budget ? String(editing.budget) : '';
			spent = editing?.spent ? String(editing.spent) : '';
			tried = false;
		});
	});
	const wrong = $derived({ name: name.trim() ? undefined : 'Ponle un nombre.', until: until && from && until < from ? 'Acaba antes de empezar.' : undefined });
	const shut = () => (shell.campaigning = undefined);
	function done(event: SubmitEvent) {
		event.preventDefault();
		tried = true;
		if (wrong.name || wrong.until) return;
		const id = crm.launch({ name: name.trim(), goal: goal.trim(), owner, product: product || undefined, phase: editing?.phase ?? 'idea', from: at(from) ?? Date.now(), until: at(until), budget: much(budget), spent: much(spent) }, editing?.id);
		shell.show({ campana: id });
		shut();
	}
</script>

<Modal open={!!shell.campaigning} title={editing ? 'Editar campaña' : 'Nueva campaña'} width="30rem" onclose={shut} initialFocusEl={() => (editing ? null : (first ?? null))}>
	<form id="campana" onsubmit={done} novalidate>
		<TextField label="Nombre" problem={tried ? wrong.name : undefined}><input class="settings-input" bind:this={first} bind:value={name} maxlength="80" autocomplete="off" aria-invalid={tried && !!wrong.name} /></TextField>
		<TextField label="Qué busca"><textarea class="settings-input" rows="2" maxlength="300" bind:value={goal} placeholder="Por ejemplo, que los cafés cambien sus sillas antes de enero"></textarea></TextField>
		<div class="pair">
			<TextField label="Qué se vende" group><Select bind:value={product} options={[{ value: '', label: 'Ninguno en concreto' }, ...(crm.data.products ?? []).map((one) => ({ value: one.id, label: one.name }))]} label="Producto" /></TextField>
			<TextField label="Quién la lleva" group><Select bind:value={owner} options={[...bots.map((one) => ({ value: one.id, label: one.name })), { value: 'yo', label: 'Tú' }]} label="Quién la lleva" /></TextField>
			<TextField label="Empieza"><input class="settings-input" type="date" bind:value={from} /></TextField>
			<TextField label="Termina (opcional)" problem={tried ? wrong.until : undefined}><input class="settings-input" type="date" bind:value={until} /></TextField>
			<TextField label="Presupuesto (opcional)" hint={much(budget) ? money(much(budget)!) : undefined}><input class="settings-input figures" inputmode="numeric" maxlength="16" bind:value={budget} /></TextField>
			{#if !editing || !crm.ads.some((one) => one.campaign === editing.id)}<TextField label="Gastado hasta hoy" hint={much(spent) ? money(much(spent)!) : undefined}><input class="settings-input figures" inputmode="numeric" maxlength="16" bind:value={spent} /></TextField>{/if}
		</div>
	</form>
	{#snippet ends()}
		<Button label="Cancelar" onclick={shut} />
		<Button type="submit" form="campana" look="primary" label={editing ? 'Guardar' : 'Crear campaña'} />
	{/snippet}
</Modal>

<style>
	form {
		display: grid;
		gap: 0.875rem;
	}
	textarea {
		field-sizing: content;
		resize: none;
	}
	.pair {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(11rem, 1fr));
		align-items: start;
		gap: 0.875rem;
	}
</style>
