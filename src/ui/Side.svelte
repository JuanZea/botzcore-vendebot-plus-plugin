<script lang="ts">
	import { eased } from '@botzcore/ui/look';
	import { MediaQuery } from 'svelte/reactivity';
	import { fade, fly } from 'svelte/transition';
	import { crm } from '../crm/crm.svelte';
	import ContactFile from './ContactFile.svelte';
	import GroupFile from './GroupFile.svelte';
	import DealFile from './DealFile.svelte';
	import CampaignFile from './CampaignFile.svelte';
	import OrderFile from './OrderFile.svelte';
	import { shell } from './shell.svelte';
	import type { Campaign, Contact, Deal, Order } from '../crm/types';

	// La ficha de una venta o de un contacto: al lado de la pantalla donde cabe, y por encima donde no.
	const beside = new MediaQuery('(width >= 78rem)', true);
	const asked = $derived.by(() => {
		const [deal, order, campaign, contact] = [crm.deal(shell.deal), crm.order(shell.sold), crm.campaign(shell.campaign), crm.contact(shell.contact)];
		return deal ? { deal } : order ? { order } : campaign ? { campaign } : contact ? { contact } : undefined;
	});
	const open = $derived(!!asked);
	// Al cerrarse sigue a la vista mientras se va: con lo último que enseñó, que ya no está en la dirección o se acaba de eliminar.
	let last: { deal?: Deal; order?: Order; campaign?: Campaign; contact?: Contact } = {};
	const { deal, order, campaign, contact } = $derived((last = asked ?? last));
	const shut = () => shell.show(undefined);

	let panel = $state<HTMLElement>();
	$effect(() => {
		if (panel && !beside.current) panel.focus({ preventScroll: true });
	});

	function onkeydown(event: KeyboardEvent) {
		// Lo que esté abierto por encima (un menú, un diálogo) se cierra antes que ella.
		if (event.key === 'Escape' && open && !event.defaultPrevented && !document.querySelector('[role="dialog"], [role="menu"], [role="listbox"][data-state="open"]')) shut();
	}
</script>

<svelte:window {onkeydown} />

{#if open}
	{#if !beside.current}
		<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
		<div class="scrim" transition:fade={eased(200)} onclick={shut}></div>
	{/if}
	<aside bind:this={panel} class={['side', beside.current ? 'sheet' : 'floating']} tabindex="-1" aria-label={deal?.title ?? (order ? crm.titleOf(order) : campaign?.name ?? contact?.name)} transition:fly={shell.phone.current ? { x: '100%', opacity: 1, ...eased(240) } : { x: 16, ...eased(200) }}>
		{#if deal}
			{#key deal.id}<DealFile {deal} onshut={shut} />{/key}
		{:else if order}
			{#key order.id}<OrderFile {order} onshut={shut} />{/key}
		{:else if campaign}
			{#key campaign.id}<CampaignFile {campaign} onshut={shut} />{/key}
		{:else if contact}
			{#key contact.id}{#if contact.group}<GroupFile {contact} onshut={shut} />{:else}<ContactFile {contact} onshut={shut} />{/if}{/key}
		{/if}
	</aside>
{/if}

<style>
	.side {
		position: fixed;
		top: calc(var(--under) + 0.375rem);
		right: max(0.375rem, env(safe-area-inset-right));
		bottom: max(0.375rem, env(safe-area-inset-bottom));
		z-index: 24;
		display: flex;
		flex-direction: column;
		width: min(24.75rem, 100vw - 0.75rem);
		border-radius: var(--radius);
		outline: none;
	}
	.scrim {
		position: fixed;
		inset: var(--under) 0 0;
		z-index: 23;
		background-color: var(--scrim);
	}

	/* Las partes que tienen las dos fichas. */
	.side :global {
		& .file-head {
			display: flex;
			flex: none;
			align-items: flex-start;
			gap: 0.125rem;
			padding: 0.75rem 0.625rem 0.75rem 1rem;
		}
		& .file-name {
			flex: 1;
			min-width: 0;

			& h2 {
				font-size: 1.0625rem;
				font-weight: 600;
				letter-spacing: -0.012em;
				line-height: 1.5rem;
				overflow-wrap: anywhere;
			}
		}
		& .file-body {
			flex: 1;
			min-height: 0;
			padding: 0 1rem 1.25rem;
			overflow-y: auto;
			overscroll-behavior: contain;
		}
		& .file-part {
			margin-top: 1.5rem;

			& > h3 {
				margin-bottom: 0.5rem;
				font-size: 0.8125rem;
				font-weight: 600;
			}
		}
	}
</style>
