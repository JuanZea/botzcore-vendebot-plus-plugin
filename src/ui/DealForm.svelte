<script lang="ts">
	import { Button, Modal, Segments, Select, TextField } from '@botzcore/ui';
	import { untrack } from 'svelte';
	import { crm } from '../crm/crm.svelte';
	import { money } from '../crm/said';
	import { channels, stages, type Channel, type Stage } from '../crm/types';
	import { shell } from './shell.svelte';

	// Una venta nueva, con su cliente si aún no está; o lo que se cambia de una que ya hay.
	const editing = $derived(crm.deal(shell.form?.deal));
	let title = $state('');
	let amount = $state('');
	let stage = $state<Stage>('nuevo');
	let owner = $state('yo');
	let whose = $state<'nuevo' | 'conocido'>('nuevo');
	let contact = $state('');
	let name = $state('');
	let company = $state('');
	let channel = $state<Channel>('WhatsApp');
	let phone = $state('');
	let tried = $state(false);
	let first = $state<HTMLInputElement>();

	$effect(() => {
		const form = shell.form;
		if (!form) return;
		untrack(() => {
			title = editing?.title ?? '';
			amount = editing ? String(editing.amount) : '';
			stage = (form.stage as Stage) ?? 'nuevo';
			owner = 'yo';
			whose = form.contact ? 'conocido' : 'nuevo';
			contact = form.contact ?? crm.data.contacts[0]?.id ?? '';
			name = company = phone = '';
			channel = 'WhatsApp';
			tried = false;
		});
	});

	const worth = $derived(Number(amount.replace(/\D/g, '')));
	const wrong = $derived({
		title: title.trim() ? undefined : 'Dile qué se vende.',
		amount: worth > 0 ? undefined : 'Pon un valor, aunque sea aproximado.',
		name: editing || whose === 'conocido' || name.trim() ? undefined : 'Escribe el nombre del cliente.'
	});
	const shut = () => (shell.form = undefined);

	function done(event?: SubmitEvent) {
		event?.preventDefault();
		tried = true;
		if (wrong.title || wrong.amount || wrong.name) return;
		if (editing) crm.edit(editing.id, { title: title.trim(), amount: worth });
		else {
			const who = whose === 'conocido' ? contact : { name: name.trim(), company: company.trim(), channel, phone: phone.trim(), email: '' };
			const id = crm.create({ title: title.trim(), amount: worth, stage, owner }, who);
			shell.show({ venta: id });
		}
		shut();
	}
</script>

<Modal open={!!shell.form} title={editing ? 'Editar venta' : 'Nueva venta'} onclose={shut} initialFocusEl={() => first ?? null}>
	<form id="venta" onsubmit={done} novalidate>
		<TextField label="Qué se vende" problem={tried ? wrong.title : undefined}>
			<input class="settings-input" bind:this={first} bind:value={title} maxlength="80" placeholder="Mesas para la terraza" aria-invalid={tried && !!wrong.title} />
		</TextField>
		<TextField label="Valor en pesos" hint={worth ? money(worth) : undefined} problem={tried ? wrong.amount : undefined}>
			<input class="settings-input figures" bind:value={amount} inputmode="numeric" maxlength="16" placeholder="12.000.000" aria-invalid={tried && !!wrong.amount} />
		</TextField>

		{#if !editing}
			<div class="pair">
				<TextField label="Etapa" group><Select bind:value={stage} options={stages} label="Etapa" /></TextField>
				<TextField label="La lleva" group>
					<Select bind:value={owner} options={[{ value: 'yo', label: 'Tú' }, ...crm.data.bots.map((bot) => ({ value: bot.id, label: bot.name }))]} label="Quién la lleva" />
				</TextField>
			</div>
			<TextField label="Cliente" group>
				<Segments bind:value={whose} options={[{ value: 'nuevo', label: 'Nuevo' }, { value: 'conocido', label: 'Ya es contacto' }]} label="Cliente" />
			</TextField>
			{#if whose === 'conocido'}
				<TextField label="Contacto" group>
					<Select bind:value={contact} options={crm.data.contacts.map((one) => ({ value: one.id, label: [one.name, one.company].filter(Boolean).join(', ') }))} label="Contacto" />
				</TextField>
			{:else}
				<div class="pair">
					<TextField label="Nombre" problem={tried ? wrong.name : undefined}><input class="settings-input" bind:value={name} maxlength="60" autocomplete="off" aria-invalid={tried && !!wrong.name} /></TextField>
					<TextField label="Empresa"><input class="settings-input" bind:value={company} maxlength="60" autocomplete="off" /></TextField>
				</div>
				<div class="pair">
					<TextField label="Escribe por" group><Select bind:value={channel} options={channels} label="Escribe por" /></TextField>
					<TextField label="Teléfono"><input class="settings-input" type="tel" bind:value={phone} maxlength="24" autocomplete="off" /></TextField>
				</div>
			{/if}
		{/if}
	</form>
	{#snippet ends()}
		<Button label="Cancelar" onclick={shut} />
		<Button type="submit" form="venta" look="primary" label={editing ? 'Guardar cambios' : 'Crear venta'} />
	{/snippet}
</Modal>

<style>
	form {
		display: grid;
		gap: 0.875rem;
	}
	.pair {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(11rem, 1fr));
		align-items: start;
		gap: 0.875rem;
	}
</style>
