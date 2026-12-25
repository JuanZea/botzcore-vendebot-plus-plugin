<script lang="ts">
	import { at } from '../shell/route.svelte';
	import { ActionMenu, Button, Select, type Act } from '@botzcore/ui';
	import Pencil from '@lucide/svelte/icons/pencil';
	import Plus from '@lucide/svelte/icons/plus';
	import Team from '@lucide/svelte/icons/bot-message-square';
	import Trash from '@lucide/svelte/icons/trash-2';
	import X from '@lucide/svelte/icons/x';
	import { goto } from '$app/navigation';
	import { crm } from '../crm/crm.svelte';
	import { brief, date, moment, money, plural } from '../crm/said';
	import { outletOf, phases, spentOf, type Campaign } from '../crm/types';
	import ChannelMark from './ChannelMark.svelte';
	import Face from './Face.svelte';
	import { shell } from './shell.svelte';

	let { campaign, onshut }: { campaign: Campaign; onshut: () => void } = $props();
	const got = $derived(crm.broughtBy(campaign.id));
	const posts = $derived((crm.data.posts ?? []).filter((one) => one.campaign === campaign.id).sort((a, b) => b.at - a.at));
	const product = $derived(crm.product(campaign.product));
	const ads = $derived(crm.ads.filter((one) => one.campaign === campaign.id));
	const spent = $derived(spentOf(campaign, crm.data.ads));
	const share = $derived(campaign.budget ? Math.min(1, spent / campaign.budget) : undefined);
	const acts: Act[] = [
		{ value: 'edit', label: 'Editar', icon: Pencil },
		{ value: 'remove', label: 'Eliminar', icon: Trash, danger: true }
	];
	function act(what: string) {
		if (what === 'edit') shell.campaigning = { id: campaign.id };
		if (what === 'remove') (onshut(), crm.withdraw(campaign.id));
	}
	function talk() {
		const room = crm.huddle(campaign.id);
		if (room) void goto(`/equipo?con=${room}`);
	}
</script>

<header class="file-head">
	<div class="file-name">
		<h2>{campaign.name}</h2>
		{#if campaign.goal}<p class="quiet">{campaign.goal}</p>{/if}
	</div>
	<ActionMenu label="Más acciones" {acts} onact={act} />
	<button type="button" class="tool" aria-label="Cerrar la ficha" title="Cerrar la ficha" onclick={onshut}><X size={16} strokeWidth={1.75} /></button>
</header>

<div class="file-body">
	<dl>
		<div><dt>Estado</dt><dd><Select value={campaign.phase} options={[...phases]} label="Estado" onchange={(phase) => (campaign.phase = phase)} /></dd></div>
		<div><dt>Fechas</dt><dd>{campaign.until ? `Del ${date(campaign.from)} al ${date(campaign.until)}` : `Desde el ${date(campaign.from)}`}</dd></div>
		<div><dt>La lleva</dt><dd class="with"><Face who={campaign.owner} size={20} />{crm.nameOf(campaign.owner)}</dd></div>
		{#if product}<div><dt>Producto</dt><dd><button type="button" class="lead-to cut" onclick={() => (shell.product = product.id)}>{product.name}</button></dd></div>{/if}
		{#if campaign.budget}
			<div><dt>Presupuesto</dt><dd class="spent"><span class="figures">{money(spent)} de {money(campaign.budget)}</span><span class="bar" style:--share={share} aria-hidden="true"></span></dd></div>
		{/if}
	</dl>
	{#if crm.data.bots.length}<Button icon={Team} look="bordered" label="Hablarlo con el equipo" onclick={talk} />{/if}

	<section class="file-part">
		<h3>Lo que trajo</h3>
		{#if got.people.length}
			<p>{plural(got.people.length, 'persona', 'personas')}, {got.open.length ? `${plural(got.open.length, 'venta abierta', 'ventas abiertas')} por ${brief(got.open.reduce((sum, one) => sum + one.amount, 0))}` : 'ninguna venta abierta'}{got.won ? ` y ${brief(got.won)} ya vendidos` : ''}.</p>
			<ul>
				{#each got.people as who (who.id)}
					<li><button type="button" onclick={() => shell.show({ contacto: who.id })}><Face who="cliente" of={who.id} name={who.name} size={32} /><span class="what"><strong class="cut">{who.name}</strong><span class="quiet cut">{who.company || who.channel}</span></span><ChannelMark channel={who.channel} size={18} /></button></li>
				{/each}
			</ul>
		{:else}<p class="quiet">Aún nadie. En la ficha de un contacto puedes decir qué campaña lo trajo.</p>{/if}
	</section>
	{#if ads.length}
		<section class="file-part">
			<h3>Anuncios pagados</h3>
			<ul>
				{#each ads as ad (ad.id)}
					<li><a href={at(`/marketing/anuncios`)}><ChannelMark channel={ad.site} size={22} /><span class="what"><span class="cut">{ad.name}</span><span class="quiet">{ad.on ? `Encendido, ${money(ad.daily)} al día` : 'En pausa'}</span></span></a></li>
				{/each}
			</ul>
		</section>
	{/if}
	<section class="file-part">
		<h3>Publicaciones</h3>
		<ul>
			{#each posts as post (post.id)}
				<li><button type="button" onclick={() => (shell.post = { id: post.id })}><ChannelMark channel={outletOf(post.outlet).mark} size={22} /><span class="what"><span class="cut">{post.text}</span><span class="quiet">{post.done ? 'Salió. ' : ''}{moment(post.at)}</span></span></button></li>
			{/each}
		</ul>
		{#if campaign.phase !== 'fin'}<Button size="small" look="dashed" icon={Plus} label="Nueva publicación" onclick={() => (shell.post = { campaign: campaign.id })} />{/if}
	</section>
</div>

<style>
	dl {
		margin-bottom: 0.875rem;
	}
	dl > div {
		display: grid;
		grid-template-columns: 6rem minmax(0, 1fr);
		align-items: center;
		min-height: 2.5rem;
		font-size: 0.875rem;
	}
	dt {
		color: var(--color-muted);
		font-size: 0.8125rem;
	}
	.with {
		display: flex;
		align-items: center;
		gap: 0.375rem;
	}
	.spent {
		display: grid;
		gap: 0.375rem;
	}
	.bar {
		height: 0.25rem;
		border-radius: 999px;
		background: linear-gradient(var(--accent), var(--accent)) 0 / calc(var(--share) * 100%) 100% no-repeat color-mix(in oklab, var(--color-ink) 12%, transparent);
	}
	li button {
		display: flex;
		align-items: center;
		gap: 0.75rem;
		width: 100%;
		min-height: 3.25rem;
		border-bottom: 1px solid var(--color-line);
		font-size: 0.875rem;
		text-align: left;
		cursor: pointer;

		&:focus-visible {
			outline: 2px solid var(--color-ink);
			outline-offset: 2px;
		}
	}
	.what {
		display: grid;
		flex: 1;
		min-width: 0;
		line-height: 1.25rem;
	}
	strong {
		font-weight: 600;
	}
	ul {
		margin-bottom: 0.625rem;
	}
</style>
