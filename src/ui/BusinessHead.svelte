<script lang="ts">
	import { at } from '../shell/route.svelte';
	import type { Snippet } from 'svelte';
	import { page } from '$app/state';
	import { crm } from '../crm/crm.svelte';
	import type { Bot, Deed } from '../crm/types';
	import Access from './Access.svelte';

	// La cabecera de un área que tiene varias partes: cuáles son, y qué puede hacer cada bot con ella.
	let { area = 'negocio', deed, bots = crm.data.bots, children }: { area?: 'negocio' | 'marketing' | 'bots'; deed?: Deed; bots?: Bot[]; children?: Snippet } = $props();
	const areas = $derived({
		negocio: [
			{ href: '/negocio/catalogo', name: crm.trade.catalog.title },
			{ href: '/negocio/informacion', name: 'Información' }
		],
		marketing: [
			{ href: '/marketing', name: 'Campañas' },
			{ href: '/marketing/anuncios', name: 'Anuncios' },
			{ href: '/marketing/publicaciones', name: 'Publicaciones' }
		],
		bots: [
			{ href: '/bots', name: 'Bots' },
			{ href: '/bots/programadas', name: 'Programadas' }
		]
	});
</script>

<header>
	<nav aria-label="Partes de esta área">
		{#each areas[area] as one (one.href)}<a href={at(one.href)} class="page-title" aria-current={page.url.pathname === one.href ? 'page' : undefined}>{one.name}</a>{/each}
	</nav>
	{#if children}<span class="by-top">{@render children()}</span>{/if}
</header>
{#if deed && bots.length}<Access {deed} {bots} />{/if}

<style>
	header {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.75rem 1rem;
		margin-bottom: 0.875rem;
	}
	.by-top {
		display: flex;
		gap: 0.5rem;
	}
	nav {
		display: flex;
		gap: 1.125rem;
		margin-right: auto;
	}
	@media (width < 48rem) {
		nav {
			gap: 0.875rem;
		}
		/* Los dos títulos caben en una línea; phone.css da a los demás un tamaño mayor. */
		:global(:root) nav a.page-title {
			font-size: min(1.4375rem, 5.9vw);
		}
		:global(:root) nav:has(> :nth-child(3)) a.page-title {
			font-size: min(1.4375rem, 4.75vw);
		}
	}
	a {
		border-radius: var(--round-xs);
		color: color-mix(in oklab, var(--color-ink) 45%, transparent);
		transition: color 180ms var(--ease-fluid);

		&:is(:hover, [aria-current]) {
			color: var(--color-ink);
		}
		&:focus-visible {
			outline: 2px solid var(--color-ink);
			outline-offset: 3px;
		}
	}
</style>
