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
	const tag = $derived(one.stopped ? { icon: Bell, word: 'Te espera' } : one.urgent ? { icon: Bell, word: 'Urgente' } : one.kind === 'visto' ? { icon: Stamp, word: 'Aprobar' } : one.kind === 'memoria' ? { icon: Brain, word: 'Recordar' } : one.offer ? { icon: Sparkles, word: 'Sugerencia' } : undefined);
	const signs = { dia: Day, hora: Hour, dinero: Money };
</script>

<div class="front">
	<span class="whose">
		<Face who={one.bot ?? 'yo'} size={72} live={!still} />
		<span class="name">{one.bot ? crm.nameOf(one.bot) : 'Tú'}</span>
	</span>
	{#if tag}<span class={['tag', { stopped: one.stopped || one.urgent }]}><tag.icon size={14} strokeWidth={2} />{tag.word}</span>{/if}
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
		gap: 0.875rem;
		min-height: 100%;
		padding: 1.5rem;
		text-align: center;
	}
	.whose {
		display: grid;
		justify-items: center;
		gap: 0.375rem;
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
		margin-block: -0.375rem;
		color: var(--color-muted);
		font-size: 0.8125rem;
		font-weight: 500;

		&.stopped {
			color: var(--color-problem);
		}
	}
	.ask {
		max-width: 18ch;
		font-size: 1.75rem;
		font-weight: 600;
		line-height: 2.125rem;
		letter-spacing: -0.015em;
		overflow-wrap: anywhere;
		text-wrap: balance;

		&.long {
			max-width: 26ch;
			font-size: 1.3125rem;
			line-height: 1.75rem;
		}
		&.longer {
			max-width: 36ch;
			font-size: 1.0625rem;
			line-height: 1.5rem;
		}
	}
	.hint {
		max-width: 30ch;
		margin-bottom: -0.375rem;
		color: color-mix(in oklab, var(--color-ink) 75%, transparent);
		font-size: 1.0625rem;
		line-height: 1.5rem;
		text-wrap: balance;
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
</style>
