<script lang="ts">
	import { ActionMenu, ago, Button, Select, type Act } from '@botzcore/ui';
	import BadgeCheck from '@lucide/svelte/icons/badge-check';
	import Repeat from '@lucide/svelte/icons/repeat';
	import Pencil from '@lucide/svelte/icons/pencil';
	import Trash from '@lucide/svelte/icons/trash-2';
	import X from '@lucide/svelte/icons/x';
	import { crm } from '../crm/crm.svelte';
	import { daysTo, due, moment, money, plural } from '../crm/said';
	import { steps, totalOf, type Order } from '../crm/types';
	import { shell } from './shell.svelte';
	import TalkLink from './TalkLink.svelte';
	import PriceField from './PriceField.svelte';
	import Thumb from './Thumb.svelte';

	let { order, onshut }: { order: Order; onshut: () => void } = $props();
	const contact = $derived(crm.contact(order.contact));
	const deal = $derived(crm.deal(order.deal));
	const over = $derived(order.step === 'entregado' || order.step === 'cancelado');
	/** Lo que sigue, a un toque. */
	const words = $derived(crm.sayOf(order));
	const next = $derived(words.next[order.step]);
	const all = $derived(steps.filter((one) => words.steps[one.value]).map((one) => ({ value: one.value, label: words.steps[one.value]! })));
	/** Una suscripción no va hacia ningún fin: no se le pinta el camino. */
	const way = $derived(crm.trade.value === 'suscripcion' ? [] : all.filter((one) => one.value !== 'cancelado'));
	const renews = $derived(crm.trade.value === 'suscripcion' && order.step === 'preparando');
	const at = $derived(way.findIndex((one) => one.value === order.step));
	const acts: Act[] = [
		{ value: 'edit', label: 'Editar', icon: Pencil },
		{ value: 'remove', label: 'Eliminar', icon: Trash, danger: true }
	];
	function act(what: string) {
		if (what === 'edit') shell.order = { id: order.id };
		if (what === 'remove') (onshut(), crm.unsell(order.id));
	}
</script>

<header class="file-head">
	<div class="file-name">
		<h2>{crm.titleOf(order)}</h2>
		{#if contact}<button type="button" class="lead-to quiet" onclick={() => shell.show({ contacto: contact.id })}>{[contact.name, contact.company].filter(Boolean).join(', ')}</button>{/if}
	</div>
	<ActionMenu label="Más acciones" {acts} onact={act} />
	<button type="button" class="tool" aria-label="Cerrar la ficha" title="Cerrar la ficha" onclick={onshut}><X size={16} strokeWidth={1.75} /></button>
</header>

<div class="file-body">
	{#if at >= 0}<div class="way" role="img" aria-label="Paso {at + 1} de {way.length}: {way[at].label}">{#each way as one, index (one.value)}<i class:on={index <= at}></i>{/each}</div>{/if}
	<dl>
		<div><dt>Estado</dt><dd><Select value={order.step} options={all} label="Estado" onchange={(step) => crm.carry(order.id, step)} /></dd></div>
		<div><dt>{words.when}</dt><dd class={{ late: !over && order.due !== undefined && daysTo(order.due) < 0 }}>{order.due ? (crm.trade.timed ? moment(order.due) : due(order.due)) : 'Sin fecha'}</dd></div>
		{#if order.with}<div><dt>Atiende</dt><dd>{order.with}</dd></div>{/if}
		{#if order.seats}<div><dt>Mesa para</dt><dd>{plural(order.seats, 'persona', 'personas')}</dd></div>{/if}
		{#if order.renewed?.length}<div><dt>Renovada</dt><dd>{plural(order.renewed.length, 'vez', 'veces')}</dd></div>{/if}
		{#if order.items.length}<div><dt>Pago</dt><dd class={{ late: crm.owes(order) }}>{crm.payOf(order)}{#if order.step !== 'cancelado'}<button type="button" class="lead-to" onclick={() => (order.paid = !order.paid)}>{order.paid ? 'Deshacer' : 'Marcar pagado'}</button>{/if}</dd></div>{/if}
		<div><dt>Registrado</dt><dd>{ago(order.at, Date.now())}, por {order.by === 'yo' ? 'ti' : crm.nameOf(order.by)}</dd></div>
		{#if deal}<div><dt>Venta</dt><dd><button type="button" class="lead-to cut" onclick={() => shell.show({ venta: deal.id })}>{deal.title}</button></dd></div>{/if}
		{#if order.note}<div><dt>Nota</dt><dd>{order.note}</dd></div>{/if}
	</dl>
	{#if renews}<Button look="primary" icon={Repeat} label="Registrar el pago de este mes" onclick={() => crm.renew(order.id)} />{/if}
	{#if next}<Button look="primary" icon={BadgeCheck} label={next[1]} onclick={() => crm.carry(order.id, next[0])} />{/if}

	{#if order.items.length}<section class="file-part">
		<h3>Qué lleva</h3>
		<ul>
			{#each order.items as item, index (index)}
				<li>
					{#if crm.pictured}<span class="photo"><Thumb product={crm.product(item.product)} /></span>{/if}
					<span class="what"><strong class="cut">{item.name}</strong><span class="quiet figures">{item.many} × {money(item.price)}</span></span>
					{#if item.price}<span class="figures">{money(item.price * item.many)}</span>{:else}<PriceField {item} />{/if}
				</li>
			{/each}
		</ul>
		<p class="total"><span>Total</span><strong class="figures">{money(totalOf(order.items))}</strong></p>
	</section>{/if}
	{#if contact}<TalkLink {contact} />{/if}
</div>

<style>
	.way {
		display: grid;
		grid-auto-flow: column;
		grid-auto-columns: 1fr;
		gap: 0.25rem;
		margin: 0.125rem 0 0.75rem;

		& i {
			height: 0.25rem;
			border-radius: 999px;
			background-color: color-mix(in oklab, var(--color-ink) 12%, transparent);
			transition: background-color 320ms var(--ease-fluid);
		}
		& i.on {
			background-color: var(--accent);
		}
	}
	dl {
		margin-bottom: 0.875rem;
	}
	dl > div {
		display: grid;
		grid-template-columns: 5.5rem minmax(0, 1fr);
		align-items: center;
		min-height: 2.5rem;
		font-size: 0.875rem;
	}
	dt {
		color: var(--color-muted);
		font-size: 0.8125rem;
	}
	dd {
		display: flex;
		flex-wrap: wrap;
		gap: 0 0.75rem;
		min-width: 0;
	}
	li {
		display: flex;
		align-items: center;
		gap: 0.75rem;
		min-height: 3.5rem;
		border-bottom: 1px solid var(--color-line);
		font-size: 0.875rem;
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
		line-height: 1.25rem;
	}
	strong {
		font-weight: 600;
	}
	.total {
		display: flex;
		justify-content: space-between;
		padding-block: 0.75rem 1rem;
		font-size: 0.9375rem;
	}
</style>
