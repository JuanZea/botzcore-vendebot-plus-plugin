<script lang="ts">
	import { Blank, Modal, SearchField } from '@botzcore/ui';
	import { crm } from '../crm/crm.svelte';
	import { brief } from '../crm/said';
	import { placeOf, stageName, totalOf } from '../crm/types';
	import { plain } from './plain';
	import { shell } from './shell.svelte';

	// Buscar una venta o un contacto desde cualquier sitio, con Ctrl K. Flechas para elegir e Intro para abrir.
	let asked = $state('');
	let at = $state(0);
	let box = $state<HTMLElement>();

	const hits = $derived.by(() => {
		const words = plain(asked).split(/\s+/).filter(Boolean);
		const fits = (...said: string[]) => words.every((word) => plain(said.join(' ')).includes(word));
		const deals = crm.data.deals.flatMap((deal) => {
			const who = crm.contact(deal.contact);
			return who && fits(deal.title, who.name, who.company)
				? [{ id: deal.id, name: deal.title, aside: `${placeOf(who)}, ${stageName(deal.stage).toLowerCase()}`, end: brief(deal.amount), to: { venta: deal.id } }]
				: [];
		});
		const contacts = crm.data.contacts.filter((one) => fits(one.name, one.company, one.phone)).map((one) => ({ id: one.id, name: one.name, aside: one.company, end: one.group ? 'Grupo' : 'Contacto', to: { contacto: one.id } }));
		const orders = crm.orders.flatMap((one) => {
			const who = crm.contact(one.contact);
			return who && fits(crm.sayOf(one).one, String(one.number), who.name, who.company) ? [{ id: one.id, name: crm.titleOf(one), aside: `${placeOf(who)}, ${crm.stepOf(one).toLowerCase()}`, end: brief(totalOf(one.items)), to: { pedido: one.id } }] : [];
		});
		const products = (crm.data.products ?? []).filter((one) => fits(one.name, one.group)).map((one) => ({ id: one.id, name: one.name, aside: one.group || crm.trade.catalog.title, end: brief(one.price), to: { producto: one.id } }));
		// Un poco de cada cosa, para que de lo primero no se llene.
		return (words.length ? [...deals.slice(0, 4), ...contacts.slice(0, 4), ...orders.slice(0, 3), ...products.slice(0, 4)] : [...deals, ...contacts]).slice(0, 10);
	});

	$effect(() => {
		if (shell.searching) ((asked = ''), (at = 0));
	});

	function open(hit: (typeof hits)[number] | undefined) {
		if (!hit) return;
		shell.searching = false;
		if ('producto' in hit.to) shell.product = hit.to.producto;
		else shell.show(hit.to);
	}
	function onkeydown(event: KeyboardEvent) {
		if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
		event.preventDefault();
		at = (at + (event.key === 'ArrowDown' ? 1 : -1) + hits.length) % (hits.length || 1);
	}
</script>

<Modal open={shell.searching} title="Buscar" onclose={() => (shell.searching = false)} initialFocusEl={() => box?.querySelector('input') ?? null}>
	<!-- svelte-ignore a11y_no_static_element_interactions -->
	<div bind:this={box} {onkeydown}>
		<SearchField bind:value={asked} label="Buscar en el CRM" placeholder="Una persona, una venta, algo de lo que vendes…" oninput={() => (at = 0)} onenter={() => open(hits[at])} />
		<div class="hits">
			{#each hits as hit, index (hit.id)}
				<button type="button" class:current={index === at} onpointermove={() => (at = index)} onfocus={() => (at = index)} onclick={() => open(hit)}>
					<span class="cut">{hit.name}</span><span class="quiet figures">{hit.end}</span>
					<span class="quiet cut">{hit.aside}</span>
				</button>
			{:else}
				{#if asked.trim()}<Blank small title="Nada con «{asked.trim()}»">Prueba con el nombre de la empresa o con menos palabras.</Blank>
				{:else}<Blank small title="Busca en tu negocio">Aquí saldrán tus clientes, ventas, pedidos y productos.</Blank>{/if}
			{/each}
		</div>
		<p class="visually-hidden" role="status">{hits[at] ? `${hits[at].name}, ${hits[at].aside}` : asked.trim() ? 'Sin resultados' : ''}</p>
	</div>
</Modal>

<style>
	.hits {
		min-height: 16rem;
		margin: 0.5rem -0.5rem -0.5rem;
	}
	button {
		display: grid;
		grid-template-columns: minmax(0, 1fr) auto;
		column-gap: 0.75rem;
		width: 100%;
		padding: 0.4375rem 0.5rem;
		border-radius: var(--round-md);
		font-size: 0.875rem;
		text-align: left;
		cursor: pointer;
		outline: none;

		&.current {
			background-color: color-mix(in oklab, var(--color-ink) 6%, transparent);
		}
	}
	.visually-hidden {
		position: absolute;
		width: 1px;
		height: 1px;
		overflow: hidden;
		clip-path: inset(50%);
	}
</style>
