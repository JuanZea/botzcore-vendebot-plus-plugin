<script lang="ts" generics="T extends { id: string; at: number }">
	import ChevronLeft from '@lucide/svelte/icons/chevron-left';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import Plus from '@lucide/svelte/icons/plus';
	import type { Snippet } from 'svelte';
	import { date, daysTo } from '../crm/said';

	// Una semana, de lunes a domingo, con lo que toca cada día. Donde no caben siete columnas, un día debajo de otro.
	type Props = {
		/** Lo que cae entre dos momentos, en orden. */
		within: (from: number, to: number) => T[];
		item: Snippet<[T]>;
		/** Añadir algo ese día, y cómo se dice. */
		onadd: (day: number) => void;
		adds: string;
	};
	let { within, item, onadd, adds }: Props = $props();
	let ahead = $state(0);
	const named = new Intl.DateTimeFormat('es-CO', { weekday: 'short' });
	const days = $derived.by(() => {
		const monday = new Date(new Date().setHours(0, 0, 0, 0));
		monday.setDate(monday.getDate() - ((monday.getDay() + 6) % 7) + ahead * 7);
		return Array.from({ length: 7 }, (_, index) => {
			const day = new Date(monday);
			day.setDate(day.getDate() + index);
			const end = new Date(day);
			end.setDate(end.getDate() + 1);
			return { at: day.getTime(), away: daysTo(day.getTime()), name: named.format(day).replace('.', ''), number: day.getDate(), items: within(day.getTime(), end.getTime()) };
		});
	});
</script>

<div class="week-head">
	<h2 class="part-title">{ahead ? '' : 'Esta semana, '}{date(days[0].at)} a {date(days[6].at)}</h2>
	{#if ahead}<button type="button" class="lead-to quiet" onclick={() => (ahead = 0)}>Volver a esta semana</button>{/if}
	<button type="button" class="tool" aria-label="Semana anterior" title="Semana anterior" onclick={() => ahead--}><ChevronLeft size={17} strokeWidth={1.75} /></button>
	<button type="button" class="tool" aria-label="Semana siguiente" title="Semana siguiente" onclick={() => ahead++}><ChevronRight size={17} strokeWidth={1.75} /></button>
</div>
<ol class="sheet week">
	{#each days as day (day.at)}
		<li class={{ today: !day.away, past: day.away < 0, free: !day.items.length }}>
			<div class="day">
				<span class="quiet">{day.name}</span><span class="figures number">{day.number}</span>
				{#if day.away >= 0}<button type="button" class="tool put" aria-label="{adds} el {day.name} {day.number}" title={adds} onclick={() => onadd(day.at)}><Plus size={15} strokeWidth={2} /></button>{/if}
			</div>
			{#each day.items as one (one.id)}{@render item(one)}{/each}
		</li>
	{/each}
</ol>

<style>
	.week-head {
		display: flex;
		align-items: center;
		gap: 0.5rem;
		margin-bottom: 0.5rem;

		& h2 {
			margin-right: auto;
		}
	}
	.week {
		display: grid;
		flex: 1 0 auto;
		grid-template-columns: repeat(7, minmax(0, 1fr));
		overflow: hidden;

		& > li {
			display: flex;
			flex-direction: column;
			gap: 0.375rem;
			min-height: var(--tall, 11rem);
			padding: 0.5rem 0.375rem 0.625rem;
		}
		& > li + li {
			border-left: 1px solid var(--color-line);
		}
		& > .today {
			background-color: color-mix(in oklab, var(--accent) 6%, transparent);
		}
	}
	.day {
		display: flex;
		align-items: center;
		gap: 0.375rem;
		min-height: 1.75rem;
		padding-left: 0.375rem;
	}
	.number {
		font-weight: 600;
	}
	.today .number {
		display: grid;
		place-items: center;
		min-width: 1.625rem;
		height: 1.625rem;
		border-radius: 999px;
		background-color: var(--accent);
		color: var(--on-accent);
	}
	.put {
		margin-left: auto;
	}
	/* De los que ya pasaron, solo los que tienen algo. */
	@container (width < 56rem) {
		.week {
			flex: none;
			grid-template-columns: minmax(0, 1fr);

			& > li {
				min-height: 0;
				padding: 0.375rem 0.625rem;
			}
			& > li + li {
				border-top: 1px solid var(--color-line);
				border-left: 0;
			}
			& > .past.free {
				display: none;
			}
		}
	}
	@media (width < 48rem) {
		.put {
			width: 2.5rem;
			height: 2.5rem;
		}
	}
</style>
