<script lang="ts">
	import { at } from '../shell/route.svelte';
	import { crm } from '../crm/crm.svelte';
	import { adsites, areaOf, webs, type Bot } from '../crm/types';
	import Monitor from '@lucide/svelte/icons/monitor';
	import Plus from '@lucide/svelte/icons/plus';
	import ChannelMark from './ChannelMark.svelte';

	// Los canales que un bot atiende con las cuentas del negocio, y cómo está cada uno. Debajo, en pequeño, los que se pueden conectar
	// y su propia pantalla, la que usa para publicar y para los anuncios.
	let { bot, current }: { bot: Bot; current?: string } = $props();
	/** Las cuentas de anuncios son cosa de los de marketing, o de quien ya lleve alguna. */
	const sites = $derived(areaOf(bot) === 'marketing' || crm.data.adAccounts?.some((one) => one.bot === bot.id) || adsites.some((one) => one.value === current) ? adsites.map((site) => ({ site, link: crm.adAccount(site.value) })) : []);
	const all = $derived(webs.map((web) => ({ web, link: bot.links?.find((one) => one.channel === web.channel) })));
	const shown = $derived(all.filter((one) => one.link));
</script>

{#if sites.length}
	<p class="quiet">Anuncios</p>
	<ul>
		{#each sites as { site, link } (site.value)}
			{@const mine = link?.bot === bot.id}
			<li>
				<a href={at(`/bots/navegador?bot=${bot.id}&en=${site.value}`)} class={{ current: current === site.value }} aria-current={current === site.value ? 'page' : undefined}>
					<ChannelMark channel={site.value} size={28} />
					<span class="what">
						<strong>{site.name}</strong>
						<span class={['quiet cut', { late: mine && !link!.inside }]}>{!link ? 'Sin conectar' : !mine ? `Lo lleva ${crm.nameOf(link.bot)}` : link.inside ? link.account : 'Falta entrar'}</span>
					</span>
					{#if mine && link!.inside}<span class="quiet">{{ no: 'Solo mira', pide: 'Pide permiso', solo: 'Lo hace solo' }[crm.can(bot.id, 'anuncios')]}</span>{/if}
				</a>
			</li>
		{/each}
	</ul>
	<p class="quiet">Chats</p>
{/if}
{#if shown.length}
	<ul>
		{#each shown as { web, link } (web.channel)}
			<li>
				<a href={at(`/bots/navegador?bot=${bot.id}&en=${web.channel}`)} class={{ current: current === web.channel }} aria-current={current === web.channel ? 'page' : undefined}>
					<ChannelMark channel={web.channel} size={28} />
					<span class="what">
						<strong>{web.name}</strong>
						<span class={['quiet cut', { late: !link!.inside || !link!.reads }]}>{!link!.inside ? 'Falta entrar' : !link!.reads ? 'Falta elegir qué abre' : { lee: 'Solo lee', prepara: 'Prepara la respuesta', responde: 'Lee y responde' }[crm.mannerOf(link!)]}</span>
					</span>
				</a>
			</li>
		{/each}
	</ul>
{/if}
<div class="more">
	{#each all.filter((one) => !one.link) as { web } (web.channel)}
		<a href={at(`/bots/navegador?bot=${bot.id}&en=${web.channel}`)} class={{ current: current === web.channel }} aria-current={current === web.channel ? 'page' : undefined} aria-label="Conectar {web.name}" title="Conectar {web.name}"><ChannelMark channel={web.channel} size={20} /><Plus size={14} strokeWidth={2} /></a>
	{/each}
	<a href={at(`/bots/navegador?bot=${bot.id}&en=propia`)} class={{ current: current === 'propia' }} aria-current={current === 'propia' ? 'page' : undefined} title="La usa para publicar y para los anuncios"><Monitor size={16} strokeWidth={1.75} />Su pantalla</a>
</div>

<style>
	p {
		padding: 0.5rem 0.625rem 0.25rem;
		font-size: 0.75rem;
	}
	ul {
		display: grid;
		gap: 0.125rem;
	}
	.more {
		display: flex;
		flex-wrap: wrap;
		gap: 0.375rem;
		padding: 0.5rem 0.625rem 0;

		& a {
			gap: 0.375rem;
			min-height: 2.25rem;
			padding: 0.25rem 0.75rem;
			border: 1px solid var(--color-line);
			border-radius: 999px;
			font-size: 0.8125rem;
		}
	}
	a {
		display: flex;
		align-items: center;
		gap: 0.75rem;
		min-height: 3.25rem;
		padding: 0.375rem 0.625rem;
		border-radius: var(--round-md);
		transition: background-color 180ms var(--ease-fluid);

		&:hover {
			background-color: color-mix(in oklab, var(--color-ink) 4%, transparent);
		}
		&.current {
			background-color: color-mix(in oklab, var(--color-ink) 8%, transparent);
		}
		&:focus-visible {
			outline: 2px solid var(--color-ink);
		}
	}
	.what {
		display: grid;
		flex: 1;
		min-width: 0;
	}
	strong {
		font-size: 0.875rem;
		font-weight: 500;
	}
	.late {
		color: var(--color-problem);
	}
</style>
