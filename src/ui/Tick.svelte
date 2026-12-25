<script lang="ts">
	import type { Snippet } from 'svelte';

	// La casilla de una tarea. Al marcarla se dibuja el visto y se tacha lo escrito; si después se va a quitar de la lista (`leaving`),
	// a su alrededor corre lo que queda para arrepentirse, y al acabar avisa (`ongone`).
	type Props = { checked: boolean; leaving?: boolean; onchange: (checked: boolean) => void; ongone?: () => void; children: Snippet };
	let { checked, leaving = false, onchange, ongone, children }: Props = $props();
	const lasts = 5000;
	// Con las animaciones quitadas el aro no corre: se cuenta aparte.
	const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
	$effect(() => {
		if (!leaving || !calm) return;
		const gone = setTimeout(() => ongone?.(), lasts);
		return () => clearTimeout(gone);
	});
</script>

<label class={{ checked }}>
	<input type="checkbox" {checked} onchange={(event) => onchange(event.currentTarget.checked)} />
	<svg viewBox="0 0 28 28" width="24" height="24" fill="none" aria-hidden="true">
		<circle class="ring" cx="14" cy="14" r="9" />
		<circle class="fill" cx="14" cy="14" r="9.75" />
		<path class="mark" d="M10 14.4l2.8 2.8 5.4-5.8" pathLength="1" />
		{#if leaving && !calm}<circle class="clock" cx="14" cy="14" r="12.5" pathLength="1" style:animation-duration="{lasts}ms" onanimationend={() => ongone?.()} />{/if}
	</svg>
	<span class="text"><span>{@render children()}</span></span>
</label>

<style>
	label {
		position: relative;
		display: flex;
		align-items: flex-start;
		gap: 0.5rem;
		min-width: 0;
		border-radius: var(--round-sm);
		cursor: pointer;

		&:has(:focus-visible) {
			outline: 2px solid var(--color-ink);
			outline-offset: 2px;
		}
	}
	input {
		position: absolute;
		opacity: 0;
	}
	svg {
		flex: none;
		overflow: visible;
	}
	.ring {
		stroke: color-mix(in oklab, var(--color-ink) 38%, transparent);
		stroke-width: 1.5;
		transition: stroke 160ms var(--ease-fluid);

		label:hover & {
			stroke: var(--accent);
		}
	}
	.fill {
		fill: var(--accent);
		transform: scale(0);
		transform-origin: center;
		transition: transform 260ms cubic-bezier(0.22, 1, 0.36, 1);

		.checked & {
			transform: none;
		}
	}
	.mark {
		stroke: var(--on-accent);
		stroke-width: 2;
		stroke-linecap: round;
		stroke-linejoin: round;
		stroke-dasharray: 1;
		stroke-dashoffset: 1;
		opacity: 0;
		transition: stroke-dashoffset 240ms 90ms var(--ease-fluid), opacity 1ms 90ms;

		.checked & {
			stroke-dashoffset: 0;
			opacity: 1;
		}
	}
	/* Al pasar por encima se adelanta el visto, tenue. */
	@media (hover: hover) {
		label:not(.checked):hover .mark {
			stroke: var(--accent);
			stroke-dashoffset: 0;
			opacity: 0.55;
		}
	}
	.clock {
		stroke: var(--accent);
		stroke-width: 1.5;
		stroke-linecap: round;
		stroke-dasharray: 1;
		transform: rotate(-90deg);
		transform-origin: center;
		animation: run linear forwards;
	}
	@keyframes run {
		to {
			stroke-dashoffset: 1;
		}
	}
	.text {
		min-width: 0;
		padding-top: 0.125rem;
		font-size: 0.9375rem;
		line-height: 1.3125rem;
		overflow-wrap: anywhere;
		text-wrap: pretty;

		/* La raya se dibuja, también cuando ocupa varias líneas. */
		& > span {
			background: linear-gradient(currentColor, currentColor) 0 58% / 0 1px no-repeat;
			transition: background-size 320ms var(--ease-fluid), color 240ms var(--ease-fluid);

			.checked & {
				background-size: 100% 1px;
				color: var(--color-muted);
			}
		}
	}
	@media (width < 48rem) {
		label {
			gap: 0.625rem;
		}
		svg {
			width: 1.75rem;
			height: 1.75rem;
		}
		.text {
			padding-top: 0.1875rem;
			font-size: 1rem;
			line-height: 1.375rem;
		}
	}
</style>
