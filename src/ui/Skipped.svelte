<script lang="ts">
	import CloudOff from '@lucide/svelte/icons/cloud-off';
	import X from '@lucide/svelte/icons/x';
	import { ago, Button } from '@botzcore/ui';
	import { crm } from '../crm/crm.svelte';
	import { webs } from '../crm/types';

	// Los chats con algo nuevo que un bot vio en la lista y dejó sin abrir, y por qué: si uno era de un cliente, se trae desde aquí. Sin
	// esto, lo que él descarta no se vería en ningún sitio y parecería que no llegó.
	let { bot }: { /** Solo los de este bot. */ bot?: string } = $props();
	const links = $derived(crm.data.bots.filter((one) => !bot || one.id === bot).flatMap((one) => (one.links ?? []).filter((link) => link.inside).map((link) => ({ bot: one, link, skipped: (link.skipped ?? []).filter((it) => it.at !== undefined), name: webs.find((web) => web.channel === link.channel)!.name }))));
	const all = $derived(links.filter((one) => one.skipped.length));
	/** Los que dejaron de recibir mensajes: sin decirlo, parecería que nadie escribió. */
	const late = $derived(links.filter((one) => one.link.late));
</script>

{#each late as { bot: its, link, name } (its.id + link.channel)}
	{@const looking = crm.looking(its.id, link.channel)}
	<section class="skipped late" role="status">
		<p><CloudOff size={18} strokeWidth={1.75} /><span><strong>{name} no está recibiendo mensajes en la pantalla de {its.name}</strong> <span class="quiet">Dice: «{link.late}». Abre la aplicación en tu teléfono, con internet, y déjala abierta un momento. Mientras tanto puede faltar lo último que te escribieron.</span></span></p>
		<Button size="small" look="bordered" label={looking ? 'Leyendo…' : 'Ya lo hice, leer ahora'} disabled={looking || its.paused || !link.reads || crm.holds(its.id)} onclick={() => crm.look(its.id, link.channel)} />
	</section>
{/each}

{#each all as { bot: its, link, name, skipped } (its.id + link.channel)}
	{@const looking = crm.looking(its.id, link.channel)}
	<section class="skipped" aria-label="Chats sin abrir en {name}">
		<p><strong>{skipped.length === 1 ? 'Un chat nuevo sin abrir' : `${skipped.length} chats nuevos sin abrir`}</strong> <span class="quiet">{its.name} no supo si {skipped.length === 1 ? 'era de un cliente' : 'eran de clientes'}. Al traerlo, {name} lo marca como leído.</span></p>
		<ul>
			{#each skipped as one (one.name)}
				<li>
					<span class="who"><span class="cut">{one.name}</span><span class="quiet cut">{[ago(one.at!, crm.now), one.why].filter(Boolean).join(' · ')}</span></span>
					<Button size="small" look="bordered" label="Traer" disabled={looking || its.paused || crm.holds(its.id)} onclick={() => crm.bring(its.id, link.channel, one.name)} />
					<button type="button" class="tool" aria-label="No volver a mostrar a {one.name}" title="No volver a mostrarlo" onclick={() => crm.ignore(its.id, link.channel, one.name)}><X size={15} strokeWidth={2} /></button>
				</li>
			{/each}
		</ul>
	</section>
{/each}

<style>
	.skipped {
		display: grid;
		gap: 0.375rem;
		padding: 0.75rem 0.625rem 0.5rem 1rem;
		border-bottom: 1px solid var(--color-line);
		font-size: 0.875rem;
		line-height: 1.25rem;
		text-align: left;
	}
	.late {
		justify-items: start;
		gap: 0.625rem;
		padding: 0.875rem 1rem;

		& p {
			display: flex;
			gap: 0.625rem;
		}
		& p > :global(svg) {
			flex: none;
			margin-top: 0.0625rem;
		}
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
