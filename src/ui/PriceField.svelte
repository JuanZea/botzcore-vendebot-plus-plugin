<script lang="ts">
	import { TextInput } from '@botzcore/ui';
	import { amount } from '../crm/protocol';
	import type { Item } from '../crm/types';

	// El precio de algo que no está en el catálogo: se escribe aquí mismo.
	let { item }: { item: Item } = $props();
	let typed = $state('');
</script>

<TextInput label="Precio de {item.name}, por unidad" inline class="figures price-field" inputmode="numeric" placeholder="Precio" bind:value={typed} onchange={(event) => (item.price = amount(event.currentTarget.value) ?? 0)} />

<style>
	:global(input.price-field) {
		width: 7rem;
		min-height: 2rem;
		text-align: right;
	}
</style>
