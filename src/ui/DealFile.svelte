<script lang="ts">
	import { ActionMenu, Button, Input, Select, type Act } from '@botzcore/ui';
	import Pencil from '@lucide/svelte/icons/pencil';
	import Trash from '@lucide/svelte/icons/trash-2';
	import CircleX from '@lucide/svelte/icons/circle-x';
	import X from '@lucide/svelte/icons/x';
	import { crm } from '../crm/crm.svelte';
	import { brief, money } from '../crm/said';
	import { stages, totalOf, type Deal, type Stage } from '../crm/types';
	import Plus from '@lucide/svelte/icons/plus';
	import Stack from './Stack.svelte';
	import Events from './Events.svelte';
	import Proposal from './Proposal.svelte';
	import { shell } from './shell.svelte';
	import TalkLink from './TalkLink.svelte';
	import TaskField from './TaskField.svelte';
	import Progress from './Progress.svelte';
	import Tasks from './Tasks.svelte';

	let { deal, onshut }: { deal: Deal; onshut: () => void } = $props();
	const contact = $derived(crm.contact(deal.contact));
	const tasks = $derived(crm.tasksOf(deal.id));
	const proposals = $derived(crm.data.proposals.filter((one) => one.deal === deal.id));
	const orders = $derived(crm.orders.filter((one) => one.deal === deal.id));
	const lost = $derived(deal.stage === 'perdido');
	const at = $derived([...stages, ...(lost ? [{ value: 'perdido', label: 'Perdida' }] : [])] as { value: Stage; label: string }[]);
	const owners = $derived([{ value: 'yo', label: 'Tú' }, ...crm.data.bots.map(({ id, name }) => ({ value: id, label: name }))]);
	const acts = $derived<Act[]>([
		{ value: 'edit', label: 'Editar', icon: Pencil },
		{ value: 'lose', label: 'Marcar como perdida', icon: CircleX, off: lost },
		{ value: 'remove', label: 'Eliminar', icon: Trash, danger: true }
	]);

	function act(what: string) {
		if (what === 'edit') shell.form = { deal: deal.id };
		if (what === 'lose') crm.move(deal.id, 'perdido');
		if (what === 'remove') (onshut(), crm.remove(deal.id));
	}

	let note = $state('');
	function send() {
		const text = note.trim();
		if (!text) return;
		crm.note(deal.id, text);
		note = '';
	}
</script>

<header class="file-head">
	<div class="file-name">
		<h2>{deal.title}</h2>
		{#if contact}<button type="button" class="lead-to quiet" onclick={() => shell.show({ contacto: contact.id })}>{[contact.name, contact.company].filter(Boolean).join(', ')}</button>{/if}
	</div>
	<ActionMenu label="Más acciones" {acts} onact={act} />
	<button type="button" class="tool" aria-label="Cerrar la ficha" title="Cerrar la ficha" onclick={onshut}><X size={16} strokeWidth={1.75} /></button>
</header>

<div class="file-body">
	<dl>
		<div><dt>Valor</dt><dd class="figures amount">{money(deal.amount)}</dd></div>
		<div><dt>Etapa</dt><dd><Select value={deal.stage} options={at} label="Etapa" onchange={(stage) => crm.move(deal.id, stage)} /></dd></div>
		<div><dt>La lleva</dt><dd><Select value={deal.owner} options={owners} label="Quién la lleva" onchange={(owner) => crm.hand(deal.id, owner)} /></dd></div>
	</dl>

	{#if contact}<TalkLink {contact} />{/if}

	{#if orders.length || deal.stage === 'ganado'}
		<section class="file-part">
			<h3>{crm.trade.order.title}</h3>
			{#each orders as order (order.id)}
				<button type="button" class="order" onclick={() => shell.show({ pedido: order.id })}><Stack items={order.items} /><span><strong>{crm.titleOf(order)}</strong><span class="quiet">{crm.stepOf(order)}, {crm.payOf(order).toLowerCase()}</span></span><span class="figures">{brief(totalOf(order.items))}</span></button>
			{:else}<Button size="small" look="dashed" icon={Plus} label={crm.trade.order.fresh} onclick={() => (shell.order = { deal: deal.id })} />{/each}
		</section>
	{/if}

	{#if proposals.length}
		<section class="file-part">
			<h3>Espera tu visto bueno</h3>
			<div class="proposals">{#each proposals as proposal (proposal.id)}<Proposal {proposal} inside />{/each}</div>
		</section>
	{/if}

	<section class="file-part">
		<h3 class="counted">Tareas{#if tasks.length > 1}<Progress done={tasks.filter((one) => one.done).length} all={tasks.length} />{/if}</h3>
		<Tasks {tasks} />
		<TaskField onadd={(text, due) => crm.addTask(deal.id, text, due)} />
	</section>

	<section class="file-part">
		<h3>Historial</h3>
		<Events events={crm.eventsOf(deal.id)} />
	</section>
</div>

<form class="note" onsubmit={(event) => (event.preventDefault(), send())}>
	<Input bind:text={note} busy={false} onsend={send} placeholder="Escribe una nota…" />
</form>

<style>
	.counted {
		display: flex;
		align-items: center;
		justify-content: space-between;
	}
	dl > div {
		display: grid;
		grid-template-columns: 5rem minmax(0, 1fr);
		align-items: center;
		min-height: 2.5rem;
		font-size: 0.875rem;
	}
	dt {
		color: var(--color-muted);
		font-size: 0.8125rem;
	}
	.order {
		display: flex;
		align-items: center;
		gap: 0.75rem;
		width: 100%;
		min-height: 3.5rem;
		border-radius: var(--round-md);
		font-size: 0.875rem;
		text-align: left;
		cursor: pointer;

		& > span:nth-child(2) {
			display: grid;
			flex: 1;
		}
		& strong {
			font-weight: 600;
		}
		&:focus-visible {
			outline: 2px solid var(--color-ink);
			outline-offset: 2px;
		}
	}
	.amount {
		font-weight: 600;
	}
	.proposals {
		display: grid;
		gap: 0.75rem;
	}
	.note {
		flex: none;
		padding: 0.5rem;
		border-top: 1px solid var(--color-line);
	}
</style>
