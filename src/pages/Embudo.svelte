<script lang="ts">
	import { Button, Segments } from '@botzcore/ui';
	import { eased } from '@botzcore/ui/look';
	import Plus from '@lucide/svelte/icons/plus';
	import { flip } from 'svelte/animate';
	import { crm } from '../crm/crm.svelte';
	import { brief } from '../crm/said';
	import { stages, type Stage } from '../crm/types';
	import Empty from '../ui/Empty.svelte';
	import DealCard from '../ui/DealCard.svelte';
	import { near } from '../ui/near';
	import { shell } from '../ui/shell.svelte';

	// Las ventas por etapa. Se arrastran de una a otra; con el teclado o en el teléfono, desde el menú de cada una.
	let whose = $state('todas');
	const owners = $derived([{ value: 'todas', label: 'Todas' }, { value: 'yo', label: 'Tuyas' }, ...crm.data.bots.map(({ id, name }) => ({ value: id, label: name }))]);
	const when = (id: string) => crm.nextOf(id)?.due ?? Infinity;
	const lanes = $derived(
		stages.map((stage) => {
			// Primero los que tienen algo que hacer antes.
			const deals = crm.data.deals.filter((one) => one.stage === stage.value && (whose === 'todas' || one.owner === whose)).sort((a, b) => (when(a.id) === when(b.id) ? b.since - a.since : when(a.id) - when(b.id)));
			return { ...stage, deals, sum: deals.reduce((sum, one) => sum + one.amount, 0) };
		})
	);

	// En el teléfono se ve una etapa cada vez: se pasa de una a otra deslizando, o por su nombre.
	let board = $state<HTMLElement>();
	let chips = $state<HTMLElement>();
	let at = $state(0);
	const go = (index: number) => board?.scrollTo({ left: index * board.clientWidth, behavior: 'smooth' });
	$effect(() => {
		const chip = chips?.children[at] as HTMLElement | undefined;
		if (chip) chips?.scrollTo({ left: chip.offsetLeft - (chips.clientWidth - chip.offsetWidth) / 2, behavior: 'smooth' });
	});

	/** En el teléfono solo se ve una etapa: se pintan esa y las de al lado, y lo ya pintado se queda. */
	let drawn = $state<Record<number, true>>({ 0: true });
	$effect(() => {
		const now = at;
		const wait = setTimeout(() => {
			for (const one of [now - 1, now, now + 1]) drawn[one] = true;
		}, 120);
		return () => clearTimeout(wait);
	});
	const draws = (index: number) => !shell.phone.current || index === at || !!drawn[index];

	/** Cuántas se pintan de cada etapa: las demás, al ir llegando a ellas. */
	let shown = $state<Record<string, number>>({});

	let carried = $state<string>();
	let over = $state<Stage>();
	function drop(event: DragEvent, stage: Stage) {
		event.preventDefault();
		if (carried) crm.move(carried, stage);
		carried = over = undefined;
	}
</script>

{#if !crm.data.deals.length}<Empty sales />{:else}
<div class="page">
	<header>
		<h1 class="page-title">Embudo</h1>
		{#if crm.data.bots.length}<Segments bind:value={whose} options={owners} label="De quién son" size="small" />{/if}
		<span class="add by-top"><Button look="primary" size="small" icon={Plus} label="Nueva venta" onclick={() => (shell.form = {})} /></span>
	</header>

	{#if shell.phone.current}
		<div class="chips" role="group" aria-label="Etapas" bind:this={chips}>
			{#each lanes as lane, index (lane.value)}
				<button type="button" class="chip" aria-pressed={at === index} onclick={() => go(index)}>{lane.label}<span class="figures">{lane.deals.length}</span></button>
			{/each}
		</div>
	{/if}

	<div class="board" bind:this={board} onscroll={({ currentTarget: it }) => (at = Math.round(it.scrollLeft / it.clientWidth))}>
		{#each lanes as lane, index (lane.value)}
			<section
				class:over={over === lane.value}
				aria-label="{lane.label}: {lane.deals.length}"
				ondragover={(event) => carried && (event.preventDefault(), (over = lane.value))}
				ondragleave={(event) => !event.currentTarget.contains(event.relatedTarget as Node | null) && over === lane.value && (over = undefined)}
				ondrop={(event) => drop(event, lane.value)}
			>
				<h2><span class="cut">{lane.label}</span><span class="count figures">{lane.deals.length}</span><span class="sum figures">{lane.sum ? brief(lane.sum) : ''}</span></h2>
				<div class="cards">
					{#each (draws(index) ? lane.deals.slice(0, shown[lane.value] ?? 20) : []) as deal (deal.id)}
						<div animate:flip={eased(280)}>
							<DealCard {deal} lifted={carried === deal.id} onlift={() => (carried = deal.id)} ondrop={() => (carried = over = undefined)} />
						</div>
					{:else}
						{#if !lane.deals.length}<p class="empty">{whose === 'todas' && !shell.phone.current ? 'Arrastra aquí una venta.' : 'Ninguna en esta etapa.'}</p>{/if}
					{/each}
					{#if draws(index) && lane.deals.length > (shown[lane.value] ?? 20)}{#key shown[lane.value]}<div {@attach near(() => (shown[lane.value] = (shown[lane.value] ?? 20) + 20))}></div>{/key}{/if}
				</div>
			</section>
		{/each}
	</div>
</div>
{/if}

<style>
	.page {
		display: flex;
		flex-direction: column;
		height: 100%;
		container-type: inline-size;
	}
	header {
		display: flex;
		flex: none;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.5rem 1rem;
		padding: 1rem 1rem 0.75rem;
	}
	.add {
		margin-left: auto;
	}
	.board {
		display: grid;
		flex: 1;
		grid-template-columns: repeat(5, minmax(13.5rem, 1fr));
		gap: 0.25rem;
		min-height: 0;
		padding: 0 0.625rem 0.375rem;
		overflow-x: auto;
		overscroll-behavior-x: contain;
	}
	section {
		display: flex;
		flex-direction: column;
		min-width: 0;
		min-height: 0;
		border-radius: var(--radius);
		transition: background-color 180ms var(--ease-fluid);

		&.over {
			background-color: color-mix(in oklab, var(--color-ink) 6%, transparent);
		}
	}
	h2 {
		display: flex;
		flex: none;
		align-items: baseline;
		gap: 0.375rem;
		padding: 0.5rem 0.625rem;
		font-size: 0.8125rem;
		font-weight: 600;
	}
	.count,
	.sum {
		color: var(--color-muted);
		font-weight: 500;
	}
	.sum {
		flex: none;
		margin-left: auto;
		font-size: 0.75rem;
	}
	.cards {
		display: flex;
		flex: 1;
		flex-direction: column;
		gap: 0.5rem;
		min-height: 0;
		padding: 0.125rem 0.375rem 4rem;
		overflow-y: auto;
		overscroll-behavior-y: contain;
	}
	.empty {
		padding: 1.25rem 0.75rem;
		border: 1px dashed var(--color-line-strong);
		border-radius: var(--round-md);
		color: var(--color-muted);
		font-size: 0.8125rem;
		text-align: center;
	}
	section {
		scroll-snap-align: start;
	}
	@media (width < 48rem) {
		header {
			padding: var(--plus-top) 1rem 0.75rem;
		}
		.chips {
			position: relative;
			display: flex;
			flex: none;
			gap: 0.5rem;
			padding: 0 1rem 0.625rem;
			overflow-x: auto;
			scrollbar-width: none;
		}
		.board {
			grid-template-columns: repeat(5, 100cqw);
			gap: 0;
			padding: 0;
			scroll-snap-type: x mandatory;
			scroll-padding: 0;
			scrollbar-width: none;
		}
		section {
			scroll-snap-stop: always;
		}
		h2 {
			padding: 0.25rem 1.125rem 0.5rem;

			& > :not(.sum) {
				display: none;
			}
			&:not(:has(.sum:not(:empty))) {
				display: none;
			}
		}
		.sum {
			margin: 0;
			font-size: 0.875rem;
		}
		.cards {
			gap: 0.625rem;
			padding: 0.125rem 1rem var(--plus-foot);
		}
	}
</style>
