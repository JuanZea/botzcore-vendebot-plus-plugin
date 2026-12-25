<script lang="ts">
	import { ago, Button } from '@botzcore/ui';
	import { crm } from '../crm/crm.svelte';
	import { brief } from '../crm/said';
	import { siteOf, type AdSite, type Bot } from '../crm/types';
	import AdRows from './AdRows.svelte';
	import ChannelMark from './ChannelMark.svelte';
	import Drive from './Drive.svelte';
	import Proposal from './Proposal.svelte';

	// Un administrador de anuncios, dentro del navegador de un bot: o se entra en él, o se ve lo que hay encendido y lo que el bot
	// quiere cambiar. Lo lee y lo cambia él en su página.
	let { bot, site }: { bot: Bot; site: AdSite } = $props();
	const web = $derived(siteOf(site));
	const link = $derived(crm.adAccount(site));
	const here = $derived(link?.inside && link.bot === bot.id);
	const other = $derived(link?.inside && link.bot !== bot.id ? crm.bot(link.bot) : undefined);
	const ads = $derived(crm.ads.filter((one) => one.site === site));
	const asked = $derived(crm.data.proposals.filter((one) => one.does === 'anuncios' && one.bot === bot.id && crm.ad(one.ad)?.site === site));
	const looking = $derived(crm.looking(bot.id, site));
</script>

{#if link && !here && link.bot === bot.id}
	<Drive {bot} site={{ name: web.name, url: web.url, enter: web.enter, inside: false, seen: link.seen, trouble: link.trouble, looking, check: () => crm.readAds(site) }} />
{:else if !here}
	<div class="enter">
		<ChannelMark channel={site} size={56} />
		<h2 class="page-title">{other ? `${web.name} lo maneja ${other.name}` : `Conecta ${web.name}`}</h2>
		<p>{other ? `Solo un bot maneja cada cuenta, para que no suban el gasto a la vez. Si entras aquí, pasará a ${bot.name}.` : `Aquí se abrirá el administrador de anuncios en el navegador de ${bot.name}.`} {web.enter} La sesión queda guardada en tu equipo, y el CRM nunca ve tu contraseña ni tu tarjeta.</p>
		<Button look="primary" label="Abrir {web.name}" onclick={() => crm.openAds(site, bot.id, link?.account ?? '')} />
	</div>
{:else}
	<div class="desk">
		<p class="account"><strong>{link!.account}</strong><span class="quiet figures">{brief(crm.dailyOf(site))} al día{link!.cap ? `, de un tope de ${brief(link!.cap)}` : ''}</span></p>
		{#each asked as proposal (proposal.id)}<div class="asked"><Proposal {proposal} inside /></div>{/each}
		{#if ads.length}<AdRows {ads} sites={false} />
		{:else}<p class="quiet none">{link!.seen ? 'No hay anuncios en esta cuenta.' : `${bot.name} aún no los ha leído.`}</p>{/if}
	</div>
	<div class="foot">
		<p class="quiet">{link!.trouble ? `No se pudo leer: ${link!.trouble}` : link!.seen ? `Leído ${ago(link!.seen, crm.now)}. Lo de los últimos 30 días.` : ''}</p>
		<Button size="small" label={looking ? 'Leyendo…' : 'Leer ahora'} disabled={looking} onclick={() => crm.readAds(site)} />
	</div>
{/if}

<style>
	.enter {
		display: grid;
		flex: 1;
		justify-items: center;
		align-content: safe center;
		gap: 0.75rem;
		min-height: 0;
		padding: 2rem max(1.25rem, 50% - 13.5rem);
		border-top: 1px solid var(--color-line);
		overflow-y: auto;
		text-align: center;
		text-wrap: pretty;

	}
	.desk {
		flex: 1;
		min-height: 0;
		border-top: 1px solid var(--color-line);
		overflow-y: auto;
	}
	.account {
		display: flex;
		flex-wrap: wrap;
		align-items: baseline;
		justify-content: space-between;
		gap: 0.25rem 1rem;
		padding: 1rem 1.25rem;
	}
	strong {
		font-weight: 600;
	}
	.asked {
		margin: 0 1.25rem 1rem;
	}
	.none {
		padding: 3rem 1.5rem;
		text-align: center;
	}
	.foot {
		display: flex;
		flex: none;
		align-items: center;
		justify-content: space-between;
		gap: 0.75rem;
		padding: 0.75rem 1.25rem;
		border-top: 1px solid var(--color-line);
	}
</style>
