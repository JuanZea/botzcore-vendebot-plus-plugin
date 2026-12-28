<script lang="ts" module>
	import type { Pend } from '../crm/pending.svelte';
	/** Si hay algo más que contar que lo que ya se ve. */
	export const hasBack = (one: Pend) => !!(one.lead || one.proposal || one.place || one.task?.deal);
</script>

<script lang="ts">
	import { ago } from '@botzcore/ui';
	import Arrow from '@lucide/svelte/icons/arrow-up-right';
	import { crm } from '../crm/crm.svelte';
	import { pending } from '../crm/pending.svelte';
	import { placeOf } from '../crm/types';
	import { at } from '../shell/route.svelte';
	import Proposal from './Proposal.svelte';
	import { shell } from './shell.svelte';

	// La tarjeta por detrás, para quien necesite más antes de decidir: lo que dijo el bot, y por dónde se llega a ello.
	let { one, whole = false }: { one: Pend; /** Con la pregunta al final, donde no se está viendo ya. */ whole?: boolean } = $props();
	const deal = $derived(crm.deal(one.task?.deal ?? one.proposal?.deal));
	const who = $derived(one.proposal ? crm.aboutOf(one.proposal) : crm.contact(deal?.contact));
	/** Lo que ya se lee fuera no se dice otra vez. */
	const lines = $derived(one.lead.split(/\n+/).filter((line) => line && (whole || !one.hint || line.replace(/[.:;,\s]+$/, '') !== one.hint)));
	const session = $derived(!one.place ? undefined : 'session' in one.place ? one.place.session : 'due' in one.place ? (one.place.from ?? one.place.home)?.session : undefined);
	const talk = $derived(one.bot && one.place ? `/equipo?con=${'room' in one.place ? `${one.place.room}&chat=plus` : `${one.bot}${session && session !== one.bot ? `&chat=${session}` : ''}`}` : undefined);
</script>

<div class={['back', { whole }]}>
	{#if one.proposal}<Proposal proposal={one.proposal} bare />
	{:else}{#each lines as line, nth (nth)}<p>{line}</p>{/each}{#if whole && one.hint && !one.lead}<p>{one.hint}</p>{/if}{#if whole}<p class="ask">{one.ask}</p>{/if}{/if}
	<footer>
		{#if talk}<a href={at(talk)}>Conversación<Arrow size={15} strokeWidth={2} /></a>{/if}
		{#if one.place && 'due' in one.place && !one.place.from}<button type="button" title="Ya no hace falta contestarla" onclick={() => pending.drop(one)}>Quitar</button>{/if}
		{#if who}<button type="button" onclick={() => shell.show(deal ? { venta: deal.id } : { contacto: who.id })}>{placeOf(who)}<Arrow size={15} strokeWidth={2} /></button>{/if}
		{#if one.kind !== 'tarea' && !one.stopped}<time datetime={new Date(one.at).toISOString()}>{ago(one.at, crm.now)}</time>{/if}
	</footer>
</div>

<style>
	.back {
		display: flex;
		flex-direction: column;
		gap: 0.75rem;
		min-height: 100%;
		padding: 1.25rem 1.375rem;
		font-size: 1rem;
		line-height: 1.5rem;
		overflow-wrap: anywhere;
	}
	/* El botón de volver está en esa esquina. */
	.whole > :global(:first-child) {
		padding-right: 2.25rem;
	}
	.ask {
		font-weight: 600;
	}
	.back :global(.said) {
		padding: 0;
	}
	footer {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0 1.25rem;
		margin-top: auto;
		padding-top: 0.5rem;
		font-size: 0.875rem;
		font-weight: 500;
		white-space: nowrap;

		& > :is(a, button) {
			display: flex;
			align-items: center;
			gap: 0.25rem;
			min-height: 2.25rem;
			cursor: pointer;
		}
		& time {
			margin-left: auto;
			color: var(--color-muted);
			font-weight: 400;
		}
	}
</style>
