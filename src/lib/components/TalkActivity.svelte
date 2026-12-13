<script lang="ts">
	import { lookOf, tintOf } from '@botzcore/ui';
	import { MediaQuery } from 'svelte/reactivity';
	import { onMount } from 'svelte';
	import BotFace from './BotFace.svelte';
	import type { Bot } from '../../kit.ts';

	// En la conversación directa ocupa el lugar de la cara habitual. Si hay cliente, le deja su sitio.
	let { bot, writing, place }: { bot: Bot; writing: boolean; place: 'direct' | 'customer' | 'panel' } = $props();
	const tint = $derived(tintOf(lookOf(bot)));
	const reduced = new MediaQuery('(prefers-reduced-motion: reduce)');
	let frame: SVGSVGElement;
	let visible = $state(false);
	let hidden = $state(document.hidden);
	const moving = $derived(visible && !hidden && !reduced.current);

	onMount(() => {
		const observer = new IntersectionObserver(([entry]) => (visible = entry.isIntersecting));
		observer.observe(frame);
		return () => observer.disconnect();
	});
</script>

<svelte:document onvisibilitychange={() => (hidden = document.hidden)} />

<!-- Una sola vuelta a velocidad constante, incluso en las esquinas y al cambiar el ancho. -->
<svg bind:this={frame} class="frame" class:compact={place === 'panel'} style:--bot={tint} aria-hidden="true">
	<rect class="track" width="100%" height="100%" rx="8" />
	{#if moving}
		<g class="trail">
			{#each [7, 6, 5, 4, 3, 2, 1] as step (step)}
				<rect width="100%" height="100%" rx="8" pathLength="100" stroke-dasharray="{step * 4} {100 - step * 4}" opacity={1 / step} />
			{/each}
		</g>
	{/if}
</svg>
<span class="face" class:customer={place === 'customer'} class:panel={place === 'panel'} aria-hidden="true">
	<BotFace {bot} size={place === 'direct' ? 34 : 28} mood={writing ? 'talking' : 'thinking'} still={!moving} />
</span>

<style>
	.frame {
		position: absolute;
		inset: 3px 4px;
		width: calc(100% - 8px);
		height: calc(100% - 6px);
		overflow: visible;
		pointer-events: none;
		fill: none;
		stroke: color-mix(in oklab, var(--bot) 85%, var(--color-ink));
	}

	.frame.compact {
		inset: 1px;
		width: calc(100% - 2px);
		height: calc(100% - 2px);
	}

	.compact rect {
		rx: calc(var(--radius) - 0.25rem);
	}

	.track {
		stroke-opacity: 0.5;
		fill: var(--row-fill, none);
	}

	.trail {
		stroke-width: 2;
		stroke-linecap: round;
		animation: around 3.2s linear infinite;
	}

	@keyframes around {
		to { stroke-dashoffset: 100; }
	}

	.face {
		display: flex;
		flex: none;
		pointer-events: none;
	}

	.customer {
		position: absolute;
		right: 16px;
		bottom: 10px;
	}

	@media (pointer: coarse) {
		.customer {
			bottom: auto;
			top: 50%;
			transform: translateY(-50%);
		}
	}

	.panel {
		position: absolute;
		right: 7px;
		top: 50%;
		transform: translateY(-50%);
	}
</style>
