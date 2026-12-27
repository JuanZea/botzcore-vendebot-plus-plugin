<script lang="ts">
	import Activity from '@lucide/svelte/icons/activity';
	import Chevron from '@lucide/svelte/icons/chevron-right';
	import Monitor from '@lucide/svelte/icons/monitor';
	import type { Deed } from '../shell/heart.svelte';
	import { lasted, placeIn, stepOf } from '../shell/deeds';
	import { plainOf } from '../crm/asking';

	// Lo que hizo un bot antes de contestar, en un renglón pequeño que se abre, arriba de su mensaje. Lo que preguntó por el camino, y lo
	// que se le contestó, se queda a la vista.
	let { deed, asked = false }: { deed?: Deed; /** Solo lo que preguntó: aún está en ello. */ asked?: boolean } = $props();
	const steps = $derived(deed?.steps ?? []);
	const place = $derived(deed && placeIn(deed));
	const talked = $derived((deed?.dialogue?.entries ?? []).filter((one) => one.prompt && (asked || one.answer !== null)));
	/** Un instante no se cuenta: solo ocuparía. */
	const told = $derived(!asked && !!deed && (steps.length > 0 || !!deed.elapsed) && (deed.elapsed ?? 0) >= 4000);
</script>

{#if told}
	<details>
		<summary>{#if place}<Monitor size={12} strokeWidth={2.25} />{:else}<Activity size={12} strokeWidth={2.25} />{/if}<span class="figures">{lasted(deed!.elapsed ?? 0)}</span>{#if deed!.failure || steps.at(-1)?.failed}<span class="bad">No se completó</span>{/if}<Chevron size={12} strokeWidth={2.25} /></summary>
		<ul>
			{#each steps as step, nth (nth)}<li class={{ bad: step.failed }}>{stepOf(step)}{#if step.count > 1}{' '}<span class="figures">× {step.count}</span>{/if}{#if step.ms >= 1000}{' '}<span class="figures aside">{lasted(step.ms)}</span>{/if}{#if step.summary}<small>{plainOf(step.summary).slice(0, 240)}</small>{/if}</li>{/each}
		</ul>
	</details>
{/if}
{#each talked as one (one.id)}
	<div class="asked"><p>{plainOf(one.prompt!)}</p>{#if one.answer !== null}<p class="answer">{one.answer}</p>{/if}</div>
{/each}

<style>
	details {
		color: var(--color-muted);
		font-size: 0.75rem;
		line-height: 1.125rem;
	}
	summary {
		display: flex;
		align-items: center;
		gap: 0.3125rem;
		width: fit-content;
		min-height: 1.375rem;
		border-radius: var(--round-xs);
		cursor: pointer;
		list-style: none;

		& :global(svg:last-child) {
			transition: rotate 160ms;
		}
		&:focus-visible {
			outline: 2px solid var(--color-ink);
			outline-offset: 2px;
		}
	}
	[open] summary :global(svg:last-child) {
		rotate: 90deg;
	}
	ul {
		display: grid;
		gap: 0.1875rem;
		margin: 0.125rem 0 0.5rem;
		padding: 0.4375rem 0.625rem;
		border-radius: calc(var(--bubble) * 0.7);
		background-color: color-mix(in oklab, var(--color-ink) 5%, transparent);
	}
	.aside {
		opacity: 0.75;
	}
	small {
		display: block;
		overflow-wrap: anywhere;
		opacity: 0.8;
	}
	.bad {
		color: var(--color-problem);
	}
	.asked {
		display: grid;
		gap: 0.125rem;
		margin: 0.125rem 0 0.4375rem;
		padding: 0.4375rem 0.625rem;
		border-radius: calc(var(--bubble) * 0.7);
		background-color: color-mix(in oklab, var(--color-ink) 5%, transparent);
		font-size: 0.8125rem;
		line-height: 1.1875rem;

		& .answer {
			font-weight: 600;
		}
	}
</style>
