<script lang="ts">
	import { firstOf } from '../crm/said';
	import { at } from '../shell/route.svelte';
	import X from '@lucide/svelte/icons/x';
	import { crm } from '../crm/crm.svelte';
	import type { About } from '../crm/types';
	import ChannelMark from './ChannelMark.svelte';
	import Face from './Face.svelte';
	import Gist from './Gist.svelte';

	// El cliente del que se le habla al equipo, y lo que se le señala de su chat. Lleva a ese mensaje; al prepararlo (`onremove`), lo
	// señalado se puede quitar.
	let { about, onremove }: { about: About; onremove?: (id: string) => void } = $props();
	const fits = 3;
	const contact = $derived(crm.contact(about.contact));
	const by = (who: string) => (who === 'cliente' ? firstOf(about.name) : crm.nameOf(who));
	const href = $derived(at(`/conversaciones?con=${about.contact}${about.said[0] ? `&en=${about.said[0].id}` : ''}`));
</script>

{#snippet card()}
	<span class="who"><Face who="cliente" of={about.contact} name={about.name} size={28} /><span class="names"><strong class="cut">{about.name}</strong>{#if contact?.company}<span class="quiet cut">{contact.company}</span>{/if}</span>{#if contact}<ChannelMark channel={contact.channel} size={18} />{/if}</span>
{/snippet}
{#snippet line(one: About['said'][number])}<span class="cited"><b>{by(one.by)}</b> <Gist {one} /></span>{/snippet}

{#if onremove}
	<div class="about">
		{@render card()}
		{#each about.said as one (one.id)}
			<span class="kept">{@render line(one)}<button type="button" class="tool" aria-label="No incluir este mensaje" title="No incluir" onclick={() => onremove(one.id)}><X size={15} strokeWidth={2} /></button></span>
		{/each}
	</div>
{:else}
	<svelte:element this={contact ? 'a' : 'div'} class="about" href={contact ? href : undefined}>
		{@render card()}
		{#each about.said.slice(0, fits) as one (one.id)}{@render line(one)}{/each}
		{#if about.said.length > fits}<span class="quiet">y {about.said.length - fits} más</span>{/if}
	</svelte:element>
{/if}

<style>
	.about {
		display: grid;
		gap: 0.375rem;
		min-width: min(16rem, 100%);
		padding: 0.625rem 0.75rem;
		border-radius: var(--round-md);
		background-color: color-mix(in oklab, var(--color-ink) 7%, transparent);
		color: inherit;
		font-size: 0.875rem;
		line-height: 1.25rem;
		text-align: left;
	}
	a.about {
		margin-block: 0.25rem 0.375rem;
		transition: background-color 180ms var(--ease-fluid);

		&:hover {
			background-color: color-mix(in oklab, var(--color-ink) 11%, transparent);
		}
		&:focus-visible {
			outline: 2px solid var(--color-ink);
			outline-offset: 1px;
		}
	}
	.who {
		display: flex;
		align-items: center;
		gap: 0.5rem;
		min-width: 0;
	}
	.names {
		display: grid;
		flex: 1;
		min-width: 0;
		line-height: 1.125rem;
	}
	strong,
	b {
		font-weight: 600;
	}
	.names .quiet {
		font-size: 0.8125rem;
	}
	.cited {
		display: -webkit-box;
		flex: 1;
		overflow: hidden;
		min-width: 0;
		line-clamp: 3;
		-webkit-box-orient: vertical;
		-webkit-line-clamp: 3;
		overflow-wrap: anywhere;
	}
	.kept {
		display: flex;
		align-items: flex-start;
		gap: 0.25rem;

		& .cited {
			padding-top: 0.25rem;
		}
	}
</style>
