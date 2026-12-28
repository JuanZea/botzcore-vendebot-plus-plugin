<script lang="ts" module>
	import type { Pend } from '../crm/pending.svelte';
	/** Si hay algo más que contar que lo que ya se ve. */
	export const hasBack = (one: Pend) => !!(one.lead || one.proposal || one.place || one.task?.deal);
</script>

<script lang="ts">
	import { ago } from '@botzcore/ui';
	import Arrow from '@lucide/svelte/icons/arrow-up-right';
	import Sparkles from '@lucide/svelte/icons/sparkles';
	import { tells } from '../crm/context';
	import { told } from '../crm/front';
	import { crm } from '../crm/crm.svelte';
	import { pending } from '../crm/pending.svelte';
	import { moment } from '../crm/said';
	import { placeOf } from '../crm/types';
	import { at } from '../shell/route.svelte';
	import Face from './Face.svelte';
	import Proposal from './Proposal.svelte';
	import { shell } from './shell.svelte';

	// La tarjeta por detrás, para quien necesite más antes de decidir: qué pasa, qué dijo el cliente, qué haría el bot y qué se habló antes. Cada
	// cosa con su nombre, para ir directo a la que falta. Si con eso no basta, se le pide al bot que lo cuente mejor.
	let { one, whole = false }: { one: Pend; /** Con la pregunta, donde no se está viendo ya. */ whole?: boolean } = $props();
	const deal = $derived(crm.deal(one.task?.deal ?? one.proposal?.deal));
	const who = $derived(one.proposal ? crm.aboutOf(one.proposal) : crm.contact(deal?.contact));
	const name = $derived(one.bot ? crm.nameOf(one.bot) : '');
	const known = $derived(one.kind === 'pregunta' ? pending.context(one) : { said: one.lead, earlier: [], brief: undefined });
	const busy = $derived(pending.explaining.has(one.id));
	const bare = (text: string) => text.replace(/[.:;,\s]+$/, '');
	/** Lo que ya se lee fuera no se dice otra vez, si allí cabe entero. */
	const lines = $derived(known.said.split(/\n+/).filter((line) => line && (whole || !one.hint || one.hint.length > 36 || bare(line) !== bare(one.hint))));
	/** Lo que contó al preguntarlo, si el caso no lo recoge ya. */
	const first = $derived(known.brief && known.said && !told(Object.values(known.brief).join(' '), known.said) ? known.said : '');
	/** La frase que la explica, si no va ya en lo demás. */
	const hint = $derived(whole && one.hint && one.hint !== one.title && !known.brief?.pasa && !known.said.includes(bare(one.hint)) ? one.hint : '');
	const picks = $derived(Object.entries(one.details ?? {}));
	const session = $derived(!one.place ? undefined : 'session' in one.place ? one.place.session : 'due' in one.place ? (one.place.from ?? one.place.home)?.session : undefined);
	const talk = $derived(one.bot && one.place ? `/equipo?con=${'room' in one.place ? `${one.place.room}&chat=plus` : `${one.bot}${session && session !== one.bot ? `&chat=${session}` : ''}`}` : undefined);
</script>

{#snippet row(label: string, text: string, theirs = false)}<div><dt>{label}</dt><dd class={['lines', { theirs }]}>{text}</dd></div>{/snippet}

<div class={['back', { whole }]}>
	{#if one.proposal}<Proposal proposal={one.proposal} bare />
	{:else}
		{#if whole}<p class="ask">{#if one.title}<small>{one.title}</small>{/if}{one.ask}</p>{/if}
		{#if known.brief && tells(known.brief)}
			<dl>
				{#if known.brief.pasa}{@render row('Qué pasa', known.brief.pasa)}{/if}
				{#if known.brief.dijo}{@render row('El cliente dijo', known.brief.dijo, true)}{/if}
				{#if known.brief.propone}{@render row(`${name} propone`, known.brief.propone)}{/if}
				{#if known.brief.si}{@render row('Si dices que sí', known.brief.si)}{/if}
				{#if known.brief.no}{@render row('Si dices que no', known.brief.no)}{/if}
				{#if first}{@render row('Al preguntarlo dijo', first)}{/if}
			</dl>
		{:else}
			{#if hint}<p>{hint}</p>{/if}
			{#each lines as line, nth (nth)}<p>{line}</p>{/each}
		{/if}
		{#if picks.length || one.best}
			<dl>{#each picks as [label, text] (label)}{@render row(label === one.best ? `${label} · recomendada` : label, text)}{/each}{#if one.best && !one.details?.[one.best]}{@render row(`${name} recomienda`, one.best)}{/if}</dl>
		{/if}
		{#if known.earlier.length && !(known.brief?.pasa && known.brief.dijo)}
			<dl class="earlier">{#each known.earlier as { at, by, text } (at)}<div><dt>{by === 'person' ? 'Tú, ' : ''}{by === 'person' ? moment(at).toLowerCase() : moment(at)}</dt><dd>{text}</dd></div>{/each}</dl>
		{/if}
		{#if busy}<p class="busy" role="status"><Face who={one.bot!} size={28} still={false} />{name} está reuniendo el caso…</p>
		{:else if pending.explains(one)}<button type="button" class="wider" title="{name} te cuenta mejor el caso" onclick={() => void pending.explain(one)}><Sparkles size={15} strokeWidth={2} />Más contexto</button>{/if}
	{/if}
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
		font-size: 1.0625rem;
		font-weight: 600;

		& small {
			display: block;
			color: var(--color-muted);
			font-size: 0.875rem;
			font-weight: 500;
			line-height: 1.25rem;
		}
	}
	.back :global(.said) {
		padding: 0;
	}
	dl {
		display: grid;
		gap: 0.75rem;
	}
	dt {
		color: var(--color-muted);
		font-size: 0.8125rem;
		font-weight: 500;
		line-height: 1.125rem;
	}
	/* Lo que dijo el cliente, con sus palabras. */
	.lines {
		white-space: pre-line;
	}
	.theirs {
		width: fit-content;
		margin-top: 0.25rem;
		padding: 0.4375rem 0.8125rem;
		border-radius: 1.125rem 1.125rem 1.125rem 0.3125rem;
		background-color: color-mix(in oklab, var(--color-ink) 6%, transparent);
	}
	.earlier {
		font-size: 0.9375rem;
		line-height: 1.375rem;

		& dt::first-letter {
			text-transform: uppercase;
		}
	}
	.busy {
		display: flex;
		align-items: center;
		gap: 0.5rem;
		color: var(--color-muted);
		font-size: 0.9375rem;
	}
	.wider {
		display: flex;
		align-items: center;
		gap: 0.4375rem;
		width: fit-content;
		min-height: 2.25rem;
		font-size: 0.9375rem;
		font-weight: 500;
		cursor: pointer;
	}
	footer {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0 1.25rem;
		margin-top: auto;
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
