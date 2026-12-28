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

	/** Basta con los que caben en el buscador. */
	function first<T, Hit>(all: T[], limit: number, match: (one: T) => Hit | undefined): Hit[] {
		const found: Hit[] = [];
		for (const one of all) {
			if (found.length >= limit) break;
			const hit = match(one);
			if (hit) found.push(hit);
		}
		return found;
	}

	const hits = $derived.by(() => {
		const words = plain(asked).split(/\s+/).filter(Boolean);
		const fits = (...said: string[]) => {
			if (!words.length) return true;
			const text = plain(said.join(' '));
			return words.every((word) => text.includes(word));
		};
		// Sin preguntarle nada, las primeras diez ventas o contactos. Al buscar, un poco de cada cosa.
		const deals = first(crm.data.deals, words.length ? 4 : 10, (deal) => {
			const who = crm.contact(deal.contact);
			return who && fits(deal.title, who.name, who.company)
				? { id: deal.id, name: deal.title, aside: `${placeOf(who)}, ${stageName(deal.stage).toLowerCase()}`, end: brief(deal.amount), to: { venta: deal.id } }
				: undefined;
		});
		const contacts = first(crm.data.contacts, words.length ? 4 : 10 - deals.length, (one) =>
			fits(one.name, one.company, one.phone) ? { id: one.id, name: one.name, aside: one.company, end: one.group ? 'Grupo' : 'Contacto', to: { contacto: one.id } } : undefined);
		if (!words.length) return [...deals, ...contacts];
		const orders = first(crm.orders, Math.min(3, 10 - deals.length - contacts.length), (one) => {
			const who = crm.contact(one.contact);
			return who && fits(crm.sayOf(one).one, String(one.number), who.name, who.company) ? { id: one.id, name: crm.titleOf(one), aside: `${placeOf(who)}, ${crm.stepOf(one).toLowerCase()}`, end: brief(totalOf(one.items)), to: { pedido: one.id } } : undefined;
		});
		const products = first(crm.data.products ?? [], Math.min(4, 10 - deals.length - contacts.length - orders.length), (one) =>
			fits(one.name, one.group) ? { id: one.id, name: one.name, aside: one.group || crm.trade.catalog.title, end: brief(one.price), to: { producto: one.id } } : undefined);
		return [...deals, ...contacts, ...orders, ...products];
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
