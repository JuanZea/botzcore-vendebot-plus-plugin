<script lang="ts">
	import { Blank, Modal, SearchField } from '@botzcore/ui';
	import { crm } from '../crm/crm.svelte';
	import { money } from '../crm/said';
	import Face from './Face.svelte';
	import { plain } from './plain';
	import { shell } from './shell.svelte';
	import Thumb from './Thumb.svelte';

	// Elegir un producto o un contacto para enviarlo en un chat.
	let asked = $state('');
	const what = $derived(shell.sending?.what);
	$effect(() => {
		if (shell.sending) asked = '';
	});
	const has = (...said: string[]) => plain(asked).split(/\s+/).filter(Boolean).every((word) => plain(said.join(' ')).includes(word));
	const products = $derived(what === 'producto' ? (crm.data.products ?? []).filter((one) => !one.hidden && has(one.name, one.group)) : []);
	const people = $derived(what === 'contacto' ? crm.data.contacts.filter((one) => one.id !== shell.sending?.to && one.phone && has(one.name, one.company, one.phone)) : []);
	const shut = () => (shell.sending = undefined);
	function send(media: Parameters<typeof crm.write>[3]) {
		if (shell.sending) crm.write(shell.sending.to, '', undefined, media);
		shut();
	}
</script>

<Modal open={!!shell.sending} title={what === 'contacto' ? 'Enviar un contacto' : `Enviar de ${crm.trade.catalog.title.toLowerCase()}`} width="27rem" onclose={shut}>
	<SearchField bind:value={asked} label="Buscar" placeholder={what === 'contacto' ? 'Nombre, empresa o teléfono' : `Buscar en ${crm.trade.catalog.title.toLowerCase()}`} />
	<ul>
		{#each products as one (one.id)}
			<li><button type="button" onclick={() => send([{ kind: 'producto', id: one.id }])}>{#if crm.pictured}<span class="photo"><Thumb product={one} /></span>{/if}<span class="what"><strong class="cut">{one.name}</strong><span class="quiet figures">{money(one.price)}{one.stock === 0 ? ', agotado' : ''}</span></span></button></li>
		{/each}
		{#each people as one (one.id)}
			<li><button type="button" onclick={() => send([{ kind: 'contacto', name: one.name, phone: one.phone }])}><Face who="cliente" of={one.id} name={one.name} size={40} /><span class="what"><strong class="cut">{one.name}</strong><span class="quiet cut">{one.phone}</span></span></button></li>
		{/each}
		{#if !products.length && !people.length}<li><Blank small title={asked.trim() ? `Nada con «${asked.trim()}»` : 'No hay nada que enviar'}>Prueba con menos letras.</Blank></li>{/if}
	</ul>
</Modal>

<style>
	ul {
		min-height: 14rem;
		margin: 0.5rem -0.5rem 0;
	}
	button {
		display: flex;
		align-items: center;
		gap: 0.75rem;
		width: 100%;
		min-height: 3.5rem;
		padding: 0.375rem 0.5rem;
		border-radius: var(--round-md);
		text-align: left;
		cursor: pointer;

		&:hover {
			background-color: color-mix(in oklab, var(--color-ink) 5%, transparent);
		}
		&:focus-visible {
			outline: 2px solid var(--color-ink);
			outline-offset: -2px;
		}
	}
	.photo {
		flex: none;
		width: 2.75rem;
		overflow: hidden;
		border-radius: var(--round-sm);
	}
	.what {
		display: grid;
		min-width: 0;
	}
	strong {
		font-size: 0.9375rem;
		font-weight: 600;
	}
</style>
