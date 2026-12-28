<script lang="ts">
	import Bell from '@lucide/svelte/icons/bell-ring';
	import Brain from '@lucide/svelte/icons/brain';
	import Money from '@lucide/svelte/icons/banknote';
	import Day from '@lucide/svelte/icons/calendar-days';
	import Hour from '@lucide/svelte/icons/clock-3';
	import Sparkles from '@lucide/svelte/icons/sparkles';
	import Stamp from '@lucide/svelte/icons/stamp';
	import type { Pend } from '../crm/pending.svelte';
	import { crm } from '../crm/crm.svelte';
	import Face from './Face.svelte';

	// La tarjeta por delante: quién lo pide y qué se decide. Se entiende sin leer nada más; el resto está al girarla.
	let { one, still = false }: { one: Pend; /** Va detrás de otra. */ still?: boolean } = $props();
	/** Qué clase de decisión es, si no es una pregunta corriente. */
	const tag = $derived(one.stopped ? { icon: Bell, word: 'Te espera' } : one.timing ? { icon: Day, word: one.timing.state === 'hoy' ? 'Para hoy' : 'Se pasó la fecha' } : one.urgent ? { icon: Bell, word: 'Urgente' } : one.kind === 'visto' ? { icon: Stamp, word: 'Aprobar' } : one.kind === 'memoria' ? { icon: Brain, word: 'Recordar' } : one.offer ? { icon: Sparkles, word: 'Sugerencia' } : undefined);
	const signs = { dia: Day, hora: Hour, dinero: Money };
</script>

<div class="front">
	<div class="head">
		<Face who={one.bot ?? 'yo'} size={72} live={!still} />
		<span class="name">{one.bot ? crm.nameOf(one.bot) : 'Tú'}</span>
		{#if tag}<span class={['tag', { stopped: one.stopped || one.urgent || one.timing?.state === 'tarde' }]}><tag.icon size={14} strokeWidth={2} />{tag.word}</span>{/if}
	</div>
	{#if one.hint}<p class="hint">{one.hint}</p>{/if}
	<p class={['ask', { long: one.ask.length > 90, longer: one.ask.length > 170 }]}>{one.ask}</p>
	{#if one.quote}<p class="quote">{one.quote}</p>{/if}
	{#if one.facts.length}
		<span class="facts">{#each one.facts as { kind, text } (kind)}{@const Sign = signs[kind]}<span><Sign size={16} strokeWidth={2} />{text}</span>{/each}</span>
	{/if}
</div>

<style>
	.front {
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 0.75rem;
		min-height: 100%;
		padding: 1.5rem;
		text-align: center;
	}
	.head {
		display: grid;
		justify-items: center;
		gap: 0.375rem;
		margin-bottom: 0.25rem;
	}
	.name {
		color: var(--color-muted);
		font-size: 0.9375rem;
		font-weight: 500;
	}
	.tag {
		display: flex;
		align-items: center;
		gap: 0.375rem;
		color: var(--color-muted);
		font-size: 0.8125rem;
		font-weight: 500;

		&.stopped {
			color: var(--color-problem);
		}
	}
	.hint {
		max-width: 32ch;
		color: color-mix(in oklab, var(--color-ink) 75%, transparent);
		font-size: 1.0625rem;
		line-height: 1.5rem;
		text-wrap: balance;
	}
	.ask {
		max-width: 20ch;
		font-size: 1.75rem;
		font-weight: 600;
		line-height: 1.25;
		letter-spacing: -0.015em;
		overflow-wrap: anywhere;
		text-wrap: balance;

		&.long {
			max-width: 26ch;
			font-size: 1.3125rem;
			line-height: 1.33;
		}
		&.longer {
			max-width: 36ch;
			font-size: 1.0625rem;
			line-height: 1.41;
		}
	}
	/* Lo que saldrá tal cual: se reconoce como dicho por alguien. */
	.quote {
		display: -webkit-box;
		overflow: hidden;
		-webkit-box-orient: vertical;
		-webkit-line-clamp: 4;
		line-clamp: 4;
		max-width: 34ch;
		padding: 0.625rem 0.9375rem;
		border-radius: 1.125rem 1.125rem 1.125rem 0.3125rem;
		background-color: color-mix(in oklab, var(--color-ink) 6%, transparent);
		font-size: 0.9375rem;
		line-height: 1.375rem;
		text-align: left;
		white-space: pre-line;
	}
	.facts {
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		gap: 0.375rem 1.125rem;
		font-size: 1rem;
		font-weight: 500;

		& > span {
			display: flex;
			align-items: center;
			gap: 0.4375rem;
		}
		& :global(svg) {
			color: var(--color-muted);
		}
	}

	/*
	 * Cuando no cabe (fit.ts), cada nivel aprieta un poco más. Lo que no puede faltar es la pregunta, y después, entera, la frase que la explica:
	 * primero cede la cara, luego el aire, luego la letra. Solo en el último se recorta la frase, que sigue completa por detrás.
	 */
	:global(:is([data-fit='1'], [data-fit='2'], [data-fit='3'], [data-fit='4'])) {
		& .front {
			gap: 0.625rem;
			padding: 1rem 1.25rem;
		}
		& .head {
			display: flex;
			flex-wrap: wrap;
			align-items: center;
			justify-content: center;
			gap: 0.125rem 0.5rem;
			/* El botón de girarla está en esa esquina. */
			padding-inline: 2rem;
			margin-bottom: 0;

			& > :global(.face) {
				zoom: 0.42;
			}
		}
		& .hint,
		& .ask {
			max-width: none;
		}
		& .hint {
			font-size: 1rem;
			line-height: 1.375rem;
		}
		& .front .ask:not(.long, .longer) {
			font-size: 1.5rem;
		}
	}
	:global(:is([data-fit='2'], [data-fit='3'], [data-fit='4'])) {
		& .front {
			gap: 0.5rem;
		}
		& .hint {
			font-size: 0.9375rem;
			line-height: 1.25rem;
		}
		& .front .ask:not(.long, .longer) {
			font-size: 1.25rem;
		}
		& .front .ask.long {
			font-size: 1.125rem;
		}
		& .quote {
			-webkit-line-clamp: 3;
			line-clamp: 3;
		}
	}
	:global(:is([data-fit='3'], [data-fit='4'])) {
		& .front {
			gap: 0.375rem;
			padding: 0.75rem 1rem;
		}
		& .hint {
			font-size: 0.875rem;
			line-height: 1.1875rem;
		}
		& .front .ask:not(.longer) {
			font-size: 1.0625rem;
			line-height: 1.3;
		}
		& .front .ask.longer {
			font-size: 1rem;
			line-height: 1.3;
		}
		& .quote {
			-webkit-line-clamp: 2;
			line-clamp: 2;
		}
	}
	:global([data-fit='4']) .hint {
		display: -webkit-box;
		overflow: hidden;
		-webkit-box-orient: vertical;
		-webkit-line-clamp: 2;
		line-clamp: 2;
	}
</style>
