<script lang="ts">
	import { at } from '../shell/route.svelte';
	import MessageCircle from '@lucide/svelte/icons/message-circle';
	import { crm } from '../crm/crm.svelte';
	import Gist from './Gist.svelte';
	import type { Contact } from '../crm/types';

	// El camino de una ficha a la conversación con ese contacto, con lo último que se dijo.
	let { contact }: { contact: Contact } = $props();
	const last = $derived(crm.talkOf(contact.id)?.said.at(-1));
</script>

<a href={at(`/conversaciones?con=${contact.id}`)}>
	<span class="settings-row-icon"><MessageCircle size={15} strokeWidth={1.75} /></span>
	<span class="what">
		<strong>{last ? 'Conversación' : `Escribirle por ${contact.channel}`}</strong>
		{#if last}<span class="quiet cut">{last.by === 'cliente' ? '' : `${crm.nameOf(last.by)}: `}<Gist one={last} /></span>{/if}
	</span>
</a>

<style>
	a {
		display: flex;
		align-items: center;
		gap: 0.75rem;
		margin-top: 0.75rem;
		padding: 0.5rem;
		border-radius: var(--round-md);
		box-shadow: inset 0 0 0 1px var(--color-line);
		font-size: 0.875rem;
		transition: background-color 180ms var(--ease-fluid);

		&:hover {
			background-color: color-mix(in oklab, var(--color-ink) 5%, transparent);
		}
		&:focus-visible {
			outline: 2px solid var(--color-ink);
		}
	}
	.what {
		display: grid;
		min-width: 0;
	}
	strong {
		font-weight: 500;
	}
</style>
