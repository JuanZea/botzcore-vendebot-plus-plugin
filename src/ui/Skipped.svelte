<script lang="ts">
	import X from '@lucide/svelte/icons/x';
	import { ago, Button } from '@botzcore/ui';
	import { crm } from '../crm/crm.svelte';
	import { webs, type Web } from '../crm/types';

	// Los chats con algo nuevo que se vieron en la lista y se dejaron sin abrir, y por qué: si uno era de un cliente, se trae desde aquí. Sin
	// esto, lo que él descarta no se vería en ningún sitio y parecería que no llegó.
	let { bot, channel }: { /** Solo los de este bot. */ bot?: string; /** Y de este canal. */ channel?: Web } = $props();
	const links = $derived(crm.data.bots.filter((one) => !bot || one.id === bot).flatMap((one) => (one.links ?? []).filter((link) => link.inside && (!channel || link.channel === channel)).map((link) => ({ bot: one, link, skipped: (link.skipped ?? []).filter((it) => it.at !== undefined), name: webs.find((web) => web.channel === link.channel)!.name }))));
	const all = $derived(links.filter((one) => one.skipped.length));
</script>

{#each all as { bot: its, link, name, skipped } (its.id + link.channel)}
	{@const looking = crm.looking(its.id, link.channel)}
	<section class="skipped" aria-label="Chats sin abrir en {name}">
		<p><strong>{skipped.length === 1 ? 'Un chat nuevo sin abrir' : `${skipped.length} chats nuevos sin abrir`}</strong> <span class="quiet">No se {skipped.length === 1 ? 'abrió por si era personal' : 'abrieron por si eran personales'}. Al traerlo, {name} lo marca como leído.</span></p>
		<ul>
			{#each skipped as one (one.name)}
				<li>
					<span class="who"><span class="cut">{one.name}</span><span class="quiet cut">{[ago(one.at!, crm.now), one.why].filter(Boolean).join(' · ')}</span></span>
					<Button size="small" look="bordered" label="Traer" disabled={looking || its.paused} onclick={() => crm.bring(its.id, link.channel, one.name)} />
					<button type="button" class="tool" aria-label="No volver a mostrar a {one.name}" title="No volver a mostrarlo" onclick={() => crm.ignore(its.id, link.channel, one.name)}><X size={15} strokeWidth={2} /></button>
				</li>
			{/each}
		</ul>
	</section>
{/each}

<style>
	.skipped {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: 0.375rem;
		padding: 0.75rem 0.625rem 0.5rem 1rem;
		border-bottom: 1px solid var(--color-line);
		font-size: 0.875rem;
		line-height: 1.25rem;
		text-align: left;
	}
	ul {
		max-height: 13rem;
		overflow-y: auto;
	}
	li {
		display: flex;
		align-items: center;
		gap: 0.5rem;
		min-height: 2.75rem;
	}
	.who {
		display: grid;
		flex: 1;
		min-width: 0;
	}
</style>
