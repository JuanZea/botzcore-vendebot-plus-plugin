<script lang="ts">
	import type { Channel } from '../crm/types';
	import ChannelMark from './ChannelMark.svelte';

	/** Algo va de camino a su plataforma: la marca de a dónde va, y un arco que la rodea mientras sale. */
	let { channel, size = 40 }: { channel: Channel; size?: number } = $props();
</script>

<span class="sending" style:--size="{size}px" title="Enviando por {channel}">
	<ChannelMark {channel} size={size - 14} />
	<svg viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="18.5" /><circle class="arc" cx="20" cy="20" r="18.5" pathLength="100" /></svg>
</span>

<style>
	.sending {
		position: relative;
		display: grid;
		flex: none;
		place-items: center;
		width: var(--size);
		height: var(--size);
	}
	svg {
		position: absolute;
		inset: 0;
		fill: none;
		stroke: currentColor;
		stroke-width: 2;
		stroke-linecap: round;

		& circle:first-child {
			opacity: 0.16;
		}
	}
	.arc {
		stroke-dasharray: 28 100;
	}
	/* Si tarda es que espera al equipo que envía: a los tres cuartos de minuto se queda quieto, y no gasta. */
	@media (prefers-reduced-motion: no-preference) {
		svg {
			animation: around 1.1s linear 40;
		}
	}
	@keyframes around {
		to {
			rotate: 1turn;
		}
	}
</style>
