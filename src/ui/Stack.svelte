<script lang="ts">
	import { crm } from '../crm/crm.svelte';
	import type { Item } from '../crm/types';
	import Thumb from './Thumb.svelte';

	// Lo que lleva un pedido, de un vistazo: su foto, y cuántas cosas más hay detrás.
	let { items, size = 48 }: { items: Item[]; size?: number } = $props();
</script>

<span class="stack" style:width="{size}px"><Thumb product={crm.product(items[0]?.product)} />{#if items.length > 1}<span class="figures">+{items.length - 1}</span>{/if}</span>

<style>
	.stack {
		position: relative;
		display: block;
		flex: none;

		& > :global(.thumb) {
			border-radius: var(--round-md);
		}
		& > .figures {
			position: absolute;
			right: -0.25rem;
			bottom: -0.25rem;
			min-width: 1.375rem;
			padding-inline: 0.25rem;
			border-radius: 999px;
			background-color: var(--color-card);
			box-shadow: 0 0 0 1px var(--color-line);
			font-size: 0.6875rem;
			font-weight: 600;
			line-height: 1.25rem;
			text-align: center;
		}
	}
</style>
