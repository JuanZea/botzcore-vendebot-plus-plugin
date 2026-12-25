<script lang="ts">
	import { at } from '../shell/route.svelte';
	import { Button, Modal, Segments, Select, TextField, ToggleRow } from '@botzcore/ui';
	import BadgeCheck from '@lucide/svelte/icons/badge-check';
	import Minus from '@lucide/svelte/icons/minus';
	import Plus from '@lucide/svelte/icons/plus';
	import { untrack } from 'svelte';
	import { crm } from '../crm/crm.svelte';
	import { money, firstOf } from '../crm/said';
	import { totalOf, type Item } from '../crm/types';
	import { plain } from './plain';
	import { shell } from './shell.svelte';
	import Thumb from './Thumb.svelte';

	// Un pedido: para quién, qué lleva y cuándo se entrega. Lo que lleva se suma y se resta del catálogo.
	const editing = $derived(crm.order(shell.order?.id));
	let contact = $state('');
	let items = $state<Item[]>([]);
	let day = $state('');
	let time = $state('');
	/** Quién atiende la cita, y cuántos vienen si es una reserva. */
	let by = $state('');
	let seats = $state('');
	let what = $state<'pedido' | 'mesa'>('pedido');
	const words = $derived(crm.sayOf(what === 'mesa' ? { seats: 1 } : undefined));
	const staff = $derived(crm.trade.value === 'citas' ? (crm.data.business?.staff ?? []) : []);
	const due = $derived(day ? new Date(`${day}T${(crm.trade.timed && time) || '10:00'}`).getTime() : undefined);
	/** Si quien atiende ya tiene a alguien a esa hora. */
	const clash = $derived(shell.order ? crm.clash({ items, due, with: by || undefined }, editing?.id) : undefined);
	let note = $state('');
	let paid = $state(false);
	let asked = $state('');
	let tried = $state(false);

	const clock = (at: number) => new Date(at - new Date(at).getTimezoneOffset() * 60_000).toISOString().slice(11, 16);
	const dayIn = (at: number) => new Date(at - new Date(at).getTimezoneOffset() * 60_000).toISOString().slice(0, 10);
	$effect(() => {
		const form = shell.order;
		if (!form) return;
		untrack(() => {
			contact = editing?.contact ?? form.contact ?? crm.deal(form.deal)?.contact ?? '';
			items = editing ? $state.snapshot(editing.items) : [];
			const when = editing?.due ?? form.at;
			day = when ? dayIn(when) : '';
			time = when ? clock(when) : '';
			by = editing?.with ?? staff[0] ?? '';
			seats = editing?.seats ? String(editing.seats) : '2';
			what = editing?.seats || form.table ? 'mesa' : 'pedido';
			note = editing?.note ?? '';
			paid = editing?.paid ?? false;
			asked = '';
			tried = false;
		});
	});
	const people = $derived([...(contact ? [] : [{ value: '', label: 'Elige a quién' }]), ...[...crm.data.contacts].sort((a, b) => a.name.localeCompare(b.name, 'es')).map((one) => ({ value: one.id, label: [one.name, one.company].filter(Boolean).join(', ') }))]);
	const total = $derived(totalOf(items));
	const offered = $derived.by(() => {
		const words = plain(asked).split(/\s+/).filter(Boolean);
		return (crm.data.products ?? []).filter((one) => !one.hidden && !items.some((item) => item.product === one.id) && words.every((word) => plain(`${one.name} ${one.group}`).includes(word))).slice(0, asked.trim() ? 6 : 4);
	});
	/** Lo que se pide de más, con lo que hay ahora. */
	const short = (item: Item) => {
		const stock = crm.product(item.product)?.stock;
		if (stock === undefined) return;
		const had = editing && editing.step !== 'cancelado' ? (editing.items.find((one) => one.product === item.product)?.many ?? 0) : 0;
		return item.many > stock + had ? stock + had : undefined;
	};
	function many(item: Item, to: number) {
		if (to < 1) items = items.filter((one) => one !== item);
		else item.many = Math.min(99_999, to);
	}
	function add(id: string) {
		const one = crm.product(id);
		if (one) items.push({ product: id, name: one.name, price: one.price, many: 1 });
		asked = '';
	}
	const wrong = $derived({ contact: contact ? undefined : 'Elige el cliente.', items: items.length || what === 'mesa' ? undefined : `Añade al menos un ${crm.trade.catalog.one}.`, when: (!day || !time) && (what === 'mesa' || crm.trade.value === 'citas') ? 'Pon el día y la hora.' : undefined });
	const shut = () => (shell.order = undefined);
	function done(event: SubmitEvent) {
		event.preventDefault();
		tried = true;
		if (wrong.contact || wrong.items || wrong.when) return;
		const id = crm.sell({ contact, deal: editing?.deal ?? shell.order?.deal, items: $state.snapshot(items), due, with: by || undefined, seats: what === 'mesa' ? Number(seats.replace(/\D/g, '')) || 2 : undefined, note: note.trim() || undefined, paid }, editing?.id);
		shell.show({ pedido: id });
		shut();
	}
</script>

<Modal open={!!shell.order} title={editing ? crm.titleOf(editing) : words.fresh} width="34rem" onclose={shut}>
	<form id="pedido" onsubmit={done} novalidate>
		{#if crm.trade.value === 'restaurante' && !editing}<Segments bind:value={what} options={[{ value: 'pedido', label: 'Pedido' }, { value: 'mesa', label: 'Reserva de mesa' }]} label="Qué es" />{/if}
		<TextField label="Cliente" group problem={tried ? wrong.contact : undefined}><Select bind:value={contact} options={people} label="Cliente" /></TextField>
		<TextField label={what === 'mesa' ? 'Ya pidió (opcional)' : crm.trade.value === 'citas' ? 'Servicio' : crm.trade.value === 'suscripcion' ? 'Plan' : 'Qué lleva'} group problem={tried ? wrong.items : undefined}>
		<div class="carried">
			<div class="lines">
				{#each items as item (item.product ?? item.name)}
					{@const left = short(item)}
					<div class="line">
						{#if crm.pictured}<span class="photo"><Thumb product={crm.product(item.product)} /></span>{/if}
						<span class="what"><strong class="cut">{item.name}</strong><span class={['quiet figures', { late: left !== undefined }]}>{left === undefined ? money(item.price * item.many) : left ? `Solo hay ${left}` : 'Está agotado'}</span></span>
						<span class="many">
							<button type="button" class="tool" aria-label="Uno menos de {item.name}" onclick={() => many(item, item.many - 1)}><Minus size={15} strokeWidth={2} /></button>
							<input class="figures" aria-label="Cuántos de {item.name}" inputmode="numeric" value={item.many} onchange={(event) => many(item, Number(event.currentTarget.value.replace(/\D/g, '')) || 0)} />
							<button type="button" class="tool" aria-label="Uno más de {item.name}" onclick={() => many(item, item.many + 1)}><Plus size={15} strokeWidth={2} /></button>
						</span>
					</div>
				{/each}
				{#if items.length}<p class="total"><span>Total</span><strong class="figures">{money(total)}</strong></p>{/if}
			</div>
			{#if crm.data.products?.length}
				<input class="settings-input" type="search" bind:value={asked} aria-label="Buscar en {crm.trade.catalog.title.toLowerCase()}" placeholder={items.length ? `Añadir otro ${crm.trade.catalog.one}` : `Buscar un ${crm.trade.catalog.one}`} onkeydown={(event) => { if (event.key === 'Enter') { event.preventDefault(); if (offered[0]) add(offered[0].id); } }} />
				<div class="offered">
					{#each offered as product (product.id)}
						<button type="button" onclick={() => add(product.id)}>{#if crm.pictured}<span class="photo"><Thumb {product} /></span>{/if}<span class="what"><span class="cut">{product.name}</span><span class="quiet figures">{money(product.price)}</span></span><Plus size={16} strokeWidth={2} /></button>
					{:else}<p class="quiet">{asked.trim() ? `Nada con «${asked.trim()}».` : 'Ya lleva todo lo que hay.'}</p>{/each}
				</div>
			{:else}<p class="quiet">Aún no hay nada en {crm.trade.catalog.title.toLowerCase()}. <a class="lead-to" href={at(`/negocio/catalogo`)} onclick={shut}>Añade lo que vendes</a>.</p>{/if}
		</div>
		</TextField>
		<div class="pair">
			<TextField label={crm.trade.value === 'citas' || what === 'mesa' ? 'Día' : `${words.when} (opcional)`} group problem={tried ? wrong.when : clash ? `${by} ya tiene a ${firstOf(crm.contact(clash.contact)?.name ?? 'otro cliente')} a esa hora.` : undefined}><div class="when"><input class="settings-input" type="date" aria-label="Día" bind:value={day} />{#if crm.trade.timed}<input class="settings-input" type="time" step="900" aria-label="Hora" bind:value={time} />{/if}</div></TextField>
			{#if staff.length}<TextField label="Quién atiende" group><Select bind:value={by} options={staff.map((one) => ({ value: one, label: one }))} label="Quién atiende" /></TextField>{/if}
			{#if what === 'mesa'}<TextField label="Cuántos vienen"><input class="settings-input figures" inputmode="numeric" maxlength="3" bind:value={seats} /></TextField>{/if}
			<TextField label="Nota (opcional)"><input class="settings-input" bind:value={note} maxlength="200" autocomplete="off" /></TextField>
		</div>
		<ul class="settings-picks"><ToggleRow name="Ya está pagado" bind:checked={paid} aside="">{#snippet face()}<BadgeCheck size={16} strokeWidth={1.75} />{/snippet}</ToggleRow></ul>
	</form>
	{#snippet ends()}
		<Button label="Cancelar" onclick={shut} />
		<Button type="submit" form="pedido" look="primary" label={editing ? 'Guardar' : 'Registrar'} />
	{/snippet}
</Modal>

<style>
	.when {
		display: grid;
		grid-auto-flow: column;
		grid-auto-columns: minmax(0, 1fr);
		gap: 0.5rem;
	}
	.carried > input {
		width: 100%;
	}
	.carried {
		width: 100%;
		min-width: 0;
	}
	form {
		display: grid;
		gap: 0.875rem;
	}
	.line,
	.offered button {
		display: flex;
		align-items: center;
		gap: 0.75rem;
		width: 100%;
		min-height: 3.25rem;
		text-align: left;
	}
	.line {
		border-bottom: 1px solid var(--color-line);
	}
	.photo {
		flex: none;
		width: 2.5rem;
		overflow: hidden;
		border-radius: var(--round-sm);
	}
	.what {
		display: grid;
		flex: 1;
		min-width: 0;
		font-size: 0.875rem;
		line-height: 1.25rem;
	}
	strong {
		font-weight: 600;
	}
	.many {
		display: flex;
		flex: none;
		align-items: center;

		& input {
			width: 3rem;
			border-radius: var(--round-xs);
			background: none;
			text-align: center;

			&:focus-visible {
				outline: 2px solid var(--color-ink);
			}
		}
	}
	.total {
		display: flex;
		justify-content: space-between;
		padding-block: 0.625rem 0.75rem;
	}
	.offered {
		margin-top: 0.25rem;

		& button {
			padding-inline: 0.375rem;
			margin-inline: -0.375rem;
			width: calc(100% + 0.75rem);
			border-radius: var(--round-md);
			cursor: pointer;

			&:hover {
				background-color: color-mix(in oklab, var(--color-ink) 5%, transparent);
			}
			&:focus-visible {
				outline: 2px solid var(--color-ink);
				outline-offset: -2px;
			}
		}
		& > p {
			padding-block: 0.5rem;
		}
	}
	.pair {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(11rem, 1fr));
		align-items: start;
		gap: 0.875rem;
	}
</style>
