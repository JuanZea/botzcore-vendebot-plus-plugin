<script lang="ts">
	import { ActionMenu, Dot, type Act } from '@botzcore/ui';
	import ArrowRight from '@lucide/svelte/icons/arrow-right';
	import CircleX from '@lucide/svelte/icons/circle-x';
	import { crm } from '../crm/crm.svelte';
	import { brief, daysTo, due } from '../crm/said';
	import { placeOf, stages, type Deal, type Stage } from '../crm/types';
	import Face from './Face.svelte';
	import { shell } from './shell.svelte';

	let { deal, lifted, onlift, ondrop }: { deal: Deal; lifted: boolean; onlift: () => void; ondrop: () => void } = $props();
	const contact = $derived(crm.contact(deal.contact));
	const next = $derived(crm.nextOf(deal.id));
	const asks = $derived(crm.data.proposals.some((one) => one.deal === deal.id));
	const acts = $derived<Act[]>([
		...stages.filter((one) => one.value !== deal.stage).map((one) => ({ value: one.value, label: `Mover a ${one.label}`, icon: ArrowRight })),
		{ value: 'perdido', label: 'Marcar como perdida', icon: CircleX }
	]);
</script>

<article
	class="sheet"
	class:lifted
	class:current={shell.deal === deal.id}
	draggable="true"
	ondragstart={(event) => {
		event.dataTransfer?.setData('text/plain', deal.title);
		if (event.dataTransfer) event.dataTransfer.effectAllowed = 'move';
		onlift();
	}}
	ondragend={ondrop}
>
	<!-- El nombre abre la ficha, y su botón ocupa la tarjeta entera. -->
	<h3><button type="button" onclick={() => shell.show({ venta: deal.id })}>{deal.title}</button></h3>
	<span class="more"><ActionMenu label="Mover «{deal.title}»" {acts} onact={(to) => crm.move(deal.id, to as Stage)} /></span>
	<p class="quiet cut">{placeOf(contact)}</p>
	<p class="foot">
		<Face who={deal.owner} size={20} />
		<span class="figures amount">{brief(deal.amount)}</span>
		{#if asks}
			<span class="state"><Dot tone="acting" />Te espera</span>
		{:else if next && deal.stage !== 'ganado'}
			<span class={['state', { late: daysTo(next.due) < 0 }]} title={next.text}>{due(next.due)}</span>
		{/if}
	</p>
</article>

<style>
	article {
		position: relative;
		display: grid;
		grid-template-columns: minmax(0, 1fr) auto;
		padding: 0.625rem 0.5rem 0.625rem 0.75rem;
		cursor: grab;
		transition:
			opacity 180ms var(--ease-fluid),
			background-color 180ms var(--ease-fluid);

		&:hover {
			background-color: var(--color-card);
		}
		&:active {
			cursor: grabbing;
		}
		&.lifted {
			opacity: 0.4;
		}
		&.current,
		&:has(h3 button:focus-visible) {
			outline: 2px solid var(--color-ink);
			outline-offset: -1px;
		}
	}
	h3 {
		min-width: 0;
		font-size: 0.875rem;
		font-weight: 600;
		line-height: 1.25rem;

		& button {
			padding-top: 0.125rem;
			text-align: left;
			cursor: inherit;
			outline: none;

			&::after {
				content: '';
				position: absolute;
				inset: 0;
			}
		}
	}
	.more {
		position: relative;
		z-index: 1;
		margin-top: -0.125rem;
	}
	p {
		grid-column: 1 / -1;
	}
	.foot {
		display: flex;
		align-items: center;
		gap: 0.5rem;
		margin-top: 0.625rem;
		font-size: 0.8125rem;
	}
	.amount {
		font-weight: 500;
	}
	.state {
		display: flex;
		align-items: center;
		gap: 0.3125rem;
		margin-left: auto;
		padding-right: 0.25rem;
		color: var(--color-muted);
		font-size: 0.75rem;
		white-space: nowrap;

		&.late {
			color: var(--color-problem);
		}
	}
</style>
