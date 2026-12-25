<script lang="ts">
	import { amount } from '../crm/protocol';
	import type { Item } from '../crm/types';

	// El precio de algo que no está en el catálogo: se escribe aquí mismo.
	let { item }: { item: Item } = $props();
</script>

<input class="settings-input figures" inputmode="numeric" placeholder="Precio" aria-label="Precio de {item.name}, por unidad" onchange={(event) => (item.price = amount(event.currentTarget.value) ?? 0)} />

<style>
	input {
		width: 7rem;
		min-height: 2rem;
		text-align: right;
	}
</style>
