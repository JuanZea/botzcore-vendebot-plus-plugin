<script lang="ts">
	import { brief, money } from '../crm/said';
	import type { Month } from '../crm/results';

	// Lo vendido cada mes, con su cifra encima: no hay ejes ni colores que descifrar. Se pulsa uno para verlo.
	let { months, before, picked, onpick }: { months: Month[]; before?: number; picked: number; onpick: (at: number) => void } = $props();

	const shown = $derived(months.slice(-6));
	const short = new Intl.DateTimeFormat('es-CO', { month: 'short' });
	const long = new Intl.DateTimeFormat('es-CO', { month: 'long', year: 'numeric' });
	const top = $derived(Math.max(1, before ?? 0, ...shown.map((one) => one.much)));
	const share = (much: number) => `${(much / top) * 100}%`;
</script>

<div class="field">
	<div class="months">
		{#each shown as one (one.at)}
			<button type="button" class={{ on: picked === one.at }} aria-pressed={picked === one.at} aria-label="{long.format(one.at)}{one.now ? ', hasta hoy' : ''}: {money(one.much)}" onclick={() => onpick(one.at)}>
				<span class="bar"><i style:height={share(one.much)}><b class="figures">{one.much ? brief(one.much) : '0'}</b></i></span>
				<span class="name">{short.format(one.at).replace('.', '')}</span>
			</button>
		{/each}
	</div>
	{#if before}<div class="before" aria-hidden="true"><i style:bottom={share(before)}></i></div>{/if}
</div>
{#if before}<p class="quiet"><i class="dash" aria-hidden="true"></i>Lo que vendías al mes antes de usar el CRM: {brief(before)}</p>{/if}

<style>
	.field {
		--bar: light-dark(#247044, #3fa06f);
		--foot: 2rem;
		position: relative;
		flex: 1;
		min-height: 13rem;
		padding-top: 1.5rem;
	}
	.months {
		display: flex;
		gap: 0.25rem;
		height: 100%;
	}
	button {
		display: grid;
		flex: 1;
		grid-template-rows: minmax(0, 1fr) var(--foot);
		min-width: 0;
		border-radius: var(--round-sm);
		cursor: pointer;
		outline-offset: 2px;

		&:focus-visible {
			outline: 2px solid var(--color-ink);
		}
	}
	.bar {
		display: grid;
		align-items: end;
		justify-items: center;

		& i {
			position: relative;
			width: min(70%, 3.5rem);
			min-height: 3px;
			border-radius: 4px 4px 0 0;
			background-color: color-mix(in oklab, var(--bar) 45%, var(--color-card));
			transition:
				height 420ms var(--ease-fluid),
				background-color 180ms var(--ease-fluid);
		}
		& b {
			position: absolute;
			bottom: calc(100% + 0.25rem);
			left: 50%;
			font-size: 0.8125rem;
			font-style: normal;
			font-weight: 500;
			line-height: 1.125rem;
			white-space: nowrap;
			translate: -50% 0;
		}
	}
	button:hover .bar i {
		background-color: color-mix(in oklab, var(--bar) 70%, var(--color-card));
	}
	button.on .bar i {
		background-color: var(--bar);
	}
	.on b {
		font-weight: 700;
	}
	.name {
		align-self: end;
		border-radius: 999px;
		font-size: 0.875rem;
		line-height: 1.625rem;

		.on & {
			background-color: color-mix(in oklab, var(--color-ink) 9%, transparent);
			font-weight: 600;
		}
	}
	.before {
		position: absolute;
		inset: 1.5rem 0 var(--foot);
		pointer-events: none;

		& i {
			position: absolute;
			inset-inline: 0;
		}
	}
	.before i,
	.dash {
		height: 2px;
		background-image: repeating-linear-gradient(90deg, var(--color-ink) 0 6px, transparent 6px 11px);
		opacity: 0.55;
	}
	p {
		display: flex;
		align-items: center;
		gap: 0.625rem;
		margin-top: 0.875rem;
	}
	.dash {
		flex: none;
		width: 1.75rem;
	}
	@media (prefers-reduced-motion: reduce) {
		.bar i {
			transition: none;
		}
	}
	@media (width < 48rem) {
		b {
			font-size: 0.75rem !important;
		}
	}
</style>
