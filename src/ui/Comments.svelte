<script lang="ts">
	import { firstOf } from '../crm/said';
	import { at } from '../shell/route.svelte';
	import { ago } from '@botzcore/ui';
	import { eased } from '@botzcore/ui/look';
	import ArrowUpRight from '@lucide/svelte/icons/arrow-up-right';
	import { slide } from 'svelte/transition';
	import { crm } from '../crm/crm.svelte';
	import { bare, gistOf } from '../crm/gist';
	import type { Bot, Contact, Line } from '../crm/types';
	import BotWords from './BotWords.svelte';
	import Choices from './Choices.svelte';
	import Face from './Face.svelte';
	import { simple } from './rooms';

	// Lo último que se comentó con un bot sobre un cliente, encima de donde se le escribe: así se lee su respuesta sin dejar el chat. Está
	// entero en Equipo, que es donde queda.
	let { bot, contact }: { bot: Bot; contact: Contact } = $props();
	const most = 6;
	const lines = $derived.by(() => {
		const out: Line[] = [];
		let its = false;
		for (const one of crm.rooms.find((room) => room.id === bot.id)?.said ?? []) {
			if (one.by === 'yo') its = one.about?.contact === contact.id;
			if (its && !one.rule && one.call === undefined) out.push(one);
		}
		return out.slice(-most);
	});
	const typing = $derived(crm.typing?.room === bot.id ? crm.typing : undefined);
	/** Si preguntó algo y espera, se le contesta aquí mismo. */
	const asked = $derived(crm.askedIn(bot.id)?.id);
	let list = $state<HTMLElement>();
	$effect(() => {
		void [lines.length, lines.at(-1)?.text, typing];
		list?.scrollTo({ top: list.scrollHeight });
	});
</script>

<div class="comments" transition:slide={eased(200)}>
	{#if lines.length || typing}
		<ol bind:this={list} role="log" aria-label="Lo que comentas con {bot.name} sobre {contact.name}">
			{#each lines as one (one.id)}
				<li class={{ mine: one.by === 'yo' }}>
					{#if one.by !== 'yo'}<Face who={one.by} size={22} />{/if}
					<div class="what">{#if one.by !== 'yo' && one.text}<BotWords text={one.text} />{:else}{bare(simple(one.text)) || (one.media ? gistOf(one) : '')}{/if}{#if one.choices}<Choices choices={one.choices} open={one.id === asked} onpick={(text) => crm.ask(bot.id, text, false, { contact: contact.id, name: contact.name, said: [] })} />{/if}<time datetime={new Date(one.at).toISOString()}>{ago(one.at, crm.now).replace('hace ', '')}</time></div>
				</li>
			{/each}
			{#if typing}<li role="status"><Face who={typing.bot} size={22} live /><p class="quiet">{typing.words}{asked ? '' : '…'}</p></li>{/if}
		</ol>
	{/if}
	<p class="note"><span>{firstOf(contact.name)} no ve esto.</span>{#if lines.length}<a href={at(`/equipo?con=${bot.id}`)}>Ver todo en Equipo<ArrowUpRight size={13} strokeWidth={2} /></a>{/if}</p>
</div>

<style>
	.comments {
		display: grid;
		gap: 0.375rem;
		padding: 0.125rem 0.25rem 0.5rem;
	}
	ol {
		display: grid;
		gap: 0.375rem;
		max-height: min(16rem, 34dvh);
		overflow-y: auto;
		overscroll-behavior: contain;
	}
	li {
		display: flex;
		align-items: flex-start;
		gap: 0.5rem;
		font-size: 0.875rem;
		line-height: 1.3125rem;

		& :is(p, .what) {
			min-width: 0;
			padding-top: 0.0625rem;
			overflow-wrap: anywhere;
			white-space: pre-wrap;
		}
		&.mine {
			justify-self: end;
			max-width: 85%;
			padding: 0.25rem 0.625rem;
			border-radius: 0.75rem;
			background-color: color-mix(in oklab, var(--tint) 20%, var(--color-card));
		}
	}
	time {
		margin-left: 0.5rem;
		color: var(--color-muted);
		font-size: 0.6875rem;
		white-space: nowrap;
	}
	.note {
		display: flex;
		flex-wrap: wrap;
		justify-content: space-between;
		gap: 0 0.75rem;
		color: var(--color-muted);
		font-size: 0.75rem;

		& a {
			display: inline-flex;
			align-items: center;
			gap: 0.125rem;
			color: var(--color-ink);
			font-weight: 500;
		}
	}
</style>
