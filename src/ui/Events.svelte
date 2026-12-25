<script lang="ts">
	import { firstOf } from '../crm/said';
	import { at } from '../shell/route.svelte';
	import { ago } from '@botzcore/ui';
	import { crm } from '../crm/crm.svelte';
	import { placeOf, type Happening } from '../crm/types';
	import Face from './Face.svelte';
	import { shell } from './shell.svelte';

	// Lo que pasó, lo último primero. Lo que se dijo se lee entero; lo demás es una línea.
	let { events, named = false }: { events: Happening[]; /** Si dice de qué es cada cosa. */ named?: boolean } = $props();
</script>

<ol>
	{#each events as event (event.id)}
		{@const deal = crm.deal(event.deal)}
		{@const contact = crm.contact(event.contact)}
		{@const client = contact?.name ?? ''}
		<li>
			<Face who={event.by} name={client} size={22} />
			<div>
				<p class="head">
					<strong>{event.by === 'cliente' ? firstOf(client) : crm.nameOf(event.by)}</strong>
					{#if named && deal}<button type="button" class="lead-to cut" onclick={() => shell.show({ venta: deal.id })}>{deal.title}</button>
					{:else if named && contact}<a class="lead-to cut" href={at(`/conversaciones?con=${contact.id}`)}>{placeOf(contact)}</a>{/if}
					<time datetime={new Date(event.at).toISOString()}>{ago(event.at, Date.now())}</time>
				</p>
				<p class={{ plain: event.kind !== 'mensaje' && event.kind !== 'nota' }}>{event.text}</p>
			</div>
		</li>
	{/each}
</ol>

<style>
	ol {
		display: grid;
		gap: 0.875rem;
	}
	li {
		display: grid;
		grid-template-columns: 1.375rem minmax(0, 1fr);
		align-items: start;
		gap: 0.625rem;
		font-size: 0.875rem;
		line-height: 1.3125rem;
	}
	.head {
		display: flex;
		align-items: baseline;
		gap: 0.5rem;
		font-size: 0.8125rem;
	}
	strong {
		flex: none;
		font-weight: 600;
	}
	time {
		flex: none;
		margin-left: auto;
		color: var(--color-muted);
		font-size: 0.75rem;
	}
	.lead-to,
	.plain {
		color: var(--color-muted);
	}
	p {
		overflow-wrap: anywhere;
	}
</style>
