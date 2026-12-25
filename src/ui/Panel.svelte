<script lang="ts">
	import { at } from '../shell/route.svelte';
	import type { Snippet } from 'svelte';

	// Un recuadro de los de Hoy. Todos miden y se leen igual: su nombre, cuántas cosas hay, y lo primero de ellas.
	let { name, many = 0, silent = false, more, none, children }: { name: string; many?: number; /** Sin decir cuántas hay. */ silent?: boolean; /** Dónde está lo demás. */ more?: { href: string; label: string }; /** Qué se dice si no hay nada. */ none: string; children: Snippet } = $props();
</script>

<section class={['sheet', { bare: !many }]}>
	<header>
		<h2 class="part-title">{name}</h2>
		{#if many && !silent}<span class="quiet figures">{many}</span>{/if}
		{#if more}<a class="lead-to quiet" href={at(more.href)}>{more.label}</a>{/if}
	</header>
	{#if many}{@render children()}{:else}<p class="quiet none">{none}</p>{/if}
</section>

<style>
	section {
		display: flex;
		flex-direction: column;
		min-width: 0;
		overflow: hidden;
	}
	header {
		display: flex;
		align-items: baseline;
		gap: 0.5rem;
		padding: 0.875rem 1rem 0.5rem;
	}
	a {
		margin-left: auto;
		font-size: 0.8125rem;
	}
	.none {
		display: grid;
		flex: 1;
		place-items: center;
		min-height: 5rem;
		padding: 0 1.5rem 1.25rem;
		text-align: center;
		text-wrap: balance;
	}
	/* En el teléfono no hay a quién hacerle pareja: lo que está vacío no ocupa. */
	@media (width < 48rem) {
		.bare {
			display: none;
		}
	}
</style>
