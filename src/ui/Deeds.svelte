<script lang="ts">
	import Activity from '@lucide/svelte/icons/activity';
	import Chevron from '@lucide/svelte/icons/chevron-right';
	import type { Deed } from '../shell/heart.svelte';
	import { lasted, placeIn, stepOf } from '../shell/deeds';
	import { plainOf } from '../crm/asking';

	// Lo que hizo un bot antes de contestar, en un renglón que se abre, como en botzcore. Mientras trabaja, en qué está.
	let { deed, live = false }: { deed?: Deed; live?: boolean } = $props();
	const steps = $derived(deed?.steps ?? []);
	const last = $derived(steps.at(-1));
	const place = $derived(deed && placeIn(deed));
	const talked = $derived((deed?.dialogue?.entries ?? []).filter((one) => one.prompt && one.answer !== null));
</script>

{#if live}
	<p class="deed now" role="status"><Activity size={14} strokeWidth={2} />{last ? stepOf(last) : 'Pensando'}…</p>
{:else if deed && (steps.length || deed.elapsed)}
	<details class="deed">
		<summary><Activity size={14} strokeWidth={2} />Actividad <span class="figures">{lasted(deed.elapsed ?? 0)}</span>{#if deed.failure || last?.failed}<span class="bad">No se completó</span>{:else if place}<span>{place}</span>{/if}<Chevron size={13} /></summary>
		<ul>
			{#each steps as step, nth (nth)}<li class={{ bad: step.failed }}>{stepOf(step)}{#if step.count > 1}{' '}<span class="figures">× {step.count}</span>{/if}{#if step.ms >= 100}{' '}<span class="figures quiet">{lasted(step.ms)}</span>{/if}{#if step.summary}<small>{plainOf(step.summary).slice(0, 240)}</small>{/if}</li>{/each}
		</ul>
	</details>
{/if}
{#each talked as one (one.id)}
	<div class="asked"><p>{plainOf(one.prompt!)}</p><p class="answer">{one.answer}</p></div>
{/each}

<style>
	.deed {
		color: var(--color-muted);
		font-size: 0.8125rem;
		line-height: 1.25rem;
	}
	.now,
	summary {
		display: flex;
		align-items: center;
		gap: 0.5rem;
		min-height: 1.75rem;
	}
	summary {
		width: fit-content;
		cursor: pointer;
		list-style: none;

		& :global(svg:last-child) {
			transition: transform 160ms;
		}
	}
	[open] summary :global(svg:last-child) {
		transform: rotate(90deg);
	}
	ul {
		display: grid;
		gap: 0.25rem;
		margin: 0.25rem 0 0.5rem 0.4375rem;
		padding-left: 0.9375rem;
		border-left: 1px solid var(--color-line);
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
		gap: 0.25rem;
		margin-block: 0.375rem;
		padding: 0.625rem 0.875rem;
		border-radius: var(--round-md);
		background-color: color-mix(in oklab, var(--color-ink) 4%, transparent);
		font-size: 0.875rem;
		line-height: 1.3125rem;

		& .answer {
			font-weight: 600;
		}
	}
</style>
