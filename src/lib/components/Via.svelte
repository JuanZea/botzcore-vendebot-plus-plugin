<script lang="ts">
	import type { Talk } from '../../kit.ts';

	// De dónde viene una conversación que un plugin trajo de un canal de la persona (lo que un cliente escribe por
	// WhatsApp): la marca del canal y cómo se llama. Vendebot da las dos cosas; la marca, como imagen.
	let { via }: { via: NonNullable<Talk['via']> } = $props();
</script>

<span class="via"><img src={via.icon} alt="" width="14" height="14" />{via.label}</span>

<style>
	.via {
		display: inline-flex;
		flex: none;
		align-items: center;
		gap: 0.25rem;
		vertical-align: bottom;
		white-space: nowrap;
	}

	img {
		flex: none;
		width: 0.875rem;
		height: 0.875rem;
	}
</style>
