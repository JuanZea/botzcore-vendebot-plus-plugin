<script lang="ts">
	import Package from '@lucide/svelte/icons/package';
	import { urlOf } from '../crm/files';
	import type { Product } from '../crm/types';

	// La foto de un producto, cuadrada y del ancho que se le dé; o su sitio, si aún no tiene.
	let { product, photo = product?.photos[0] }: { product?: Pick<Product, 'photos'>; photo?: string } = $props();
	const src = $derived(urlOf(photo));
</script>

<span class="thumb">{#if src}<img {src} alt="" loading="lazy" decoding="async" draggable="false" />{:else}<Package strokeWidth={1.25} />{/if}</span>

<style>
	.thumb {
		display: grid;
		place-items: center;
		width: 100%;
		aspect-ratio: 1;
		overflow: hidden;
		background-color: color-mix(in oklab, var(--color-ink) 6%, transparent);
		color: var(--color-muted);

		& img {
			width: 100%;
			height: 100%;
			object-fit: cover;
		}
		& :global(svg) {
			width: 38%;
			max-width: 3rem;
			height: auto;
		}
	}
</style>
