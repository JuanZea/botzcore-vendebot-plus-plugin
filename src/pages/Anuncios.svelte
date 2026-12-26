<script lang="ts">
	import { at } from '../shell/route.svelte';
	import { Button, TextInput } from '@botzcore/ui';
	import AppWindow from '@lucide/svelte/icons/app-window';
	import Plus from '@lucide/svelte/icons/plus';
	import { crm } from '../crm/crm.svelte';
	import { brief, money } from '../crm/said';
	import { adsites, areaOf, type AdSite } from '../crm/types';
	import AdRows from '../ui/AdRows.svelte';
	import BusinessHead from '../ui/BusinessHead.svelte';
	import ChannelMark from '../ui/ChannelMark.svelte';
	import Face from '../ui/Face.svelte';
	import Proposal from '../ui/Proposal.svelte';
	import { shell } from '../ui/shell.svelte';

	// Lo que se paga por aparecer: las cuentas de Meta, TikTok y Google, qué bot lleva cada una y hasta cuánto puede gastar; debajo,
	// cada anuncio con lo que trajo.
	const bots = $derived(crm.data.bots.filter((one) => areaOf(one) === 'marketing' || crm.data.adAccounts?.some((link) => link.bot === one.id)));
	const asked = $derived(crm.data.proposals.filter((one) => one.does === 'anuncios'));
	const lead = $derived(bots[0]?.id);
	/** El tope lo pone la persona, y ningún bot lo pasa. */
	function cap(site: AdSite, field: HTMLInputElement) {
		const link = crm.adAccount(site);
		if (link) link.cap = Number(field.value.replace(/\D/g, '')) || undefined;
		field.value = link?.cap ? money(link.cap) : '';
	}
</script>

<div class="scroll">
	<div class="column">
		<BusinessHead area="marketing" deed="anuncios" {bots} />
		{#if !bots.length}
			<div class="sheet hire">
				<p><strong>Aún no hay un bot de marketing.</strong> <span class="quiet">Entra en tus cuentas de anuncios desde su navegador, los vigila y te propone qué cambiar.</span></p>
				<Button look="bordered" icon={Plus} label="Crear bot de marketing" onclick={() => ((shell.area = 'marketing'), (shell.making = 'bot'))} />
			</div>
		{/if}
		<ul class="sites">
			{#each adsites as site (site.value)}
				{@const link = crm.adAccount(site.value)}
				{@const daily = crm.dailyOf(site.value)}
				{@const href = at(`/bots/navegador?bot=${link?.bot ?? lead}&en=${site.value}`)}
				<li class="sheet">
					<header>
						<ChannelMark channel={site.value} size={40} />
						<span><strong>{site.name}</strong><span class={['quiet cut', { late: link && !link.inside }]}>{link ? (link.inside ? link.account : 'Sesión cerrada') : site.shown}</span></span>
					</header>
					{#if link?.inside}
						<dl>
							<div><dt>Gasta al día</dt><dd class="figures">{brief(daily)}</dd></div>
							<div>
								<dt><label for="tope-{site.value}">Tope al día</label></dt>
								<dd><TextInput label="Tope al día en {site.name}" inline id="tope-{site.value}" class="figures" inputmode="numeric" placeholder="Sin tope" value={link.cap ? money(link.cap) : ''} onfocus={(event) => (event.currentTarget.value = String(link.cap ?? ''))} onblur={(event) => cap(site.value, event.currentTarget)} onkeydown={(event) => event.key === 'Enter' && event.currentTarget.blur()} /></dd>
							</div>
						</dl>
						<a class="foot" {href}><Face who={link.bot} size={24} /><span class="cut">Lo lleva {crm.nameOf(link.bot)}</span><AppWindow size={16} strokeWidth={1.75} /></a>
					{:else}
						<p class="quiet">Un bot entra desde su navegador, vigila los anuncios y te propone qué cambiar.</p>
						<span class="join"><Button look="bordered" label={link ? 'Volver a entrar' : `Conectar ${site.name}`} href={lead ? href : undefined} disabled={!lead} /></span>
					{/if}
				</li>
			{/each}
		</ul>

		{#if asked.length}
			<h2 class="part-title">Esperan tu visto bueno <span class="quiet figures">{asked.length}</span></h2>
			<div class="asked">{#each asked as proposal (proposal.id)}<Proposal {proposal} />{/each}</div>
		{/if}
		{#if crm.ads.length}
			<section class="sheet" aria-label="Anuncios"><AdRows ads={crm.ads} /></section>
			<p class="quiet">«Escribieron» cuenta a quienes llegaron a Conversaciones por ese anuncio, no los clics. Encenderlo o subir su gasto por encima del tope siempre te espera a ti.</p>
		{/if}
	</div>
</div>

<style>
	.scroll {
		height: 100%;
		overflow-y: auto;
		overscroll-behavior: contain;
		container-type: inline-size;
	}
	.column {
		max-width: 76rem;
		margin-inline: auto;
		padding: 1rem 1.25rem 4rem;

		& > .quiet {
			max-width: 46rem;
			margin-top: 0.75rem;
		}
	}
	.hire {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: 0.75rem 1rem;
		margin-bottom: 1rem;
		padding: 0.875rem 1.25rem;
	}
	strong {
		font-size: 0.9375rem;
		font-weight: 600;
	}
	.sites {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(17rem, 1fr));
		gap: 1rem;
		margin-bottom: 1rem;

		& li {
			display: flex;
			flex-direction: column;
			gap: 0.875rem;
			min-width: 0;
			padding: 1.125rem 1.25rem;
			overflow: hidden;
		}
		& header {
			display: flex;
			align-items: center;
			gap: 0.875rem;

			& > span:last-child {
				display: grid;
				min-width: 0;
				line-height: 1.375rem;
			}
		}
	}
	dl {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 1rem;
	}
	dt {
		margin-bottom: 0.25rem;
		color: var(--color-muted);
		font-size: 0.8125rem;
		line-height: 1.25rem;
	}
	dd {
		font-size: 1.125rem;
		font-weight: 600;
		line-height: 2.125rem;

		& :global(input) {
			width: 100%;
			min-width: 0;
			height: 2.125rem;
			font-size: 0.875rem;
		}
	}
	.join {
		margin-top: auto;
	}
	.foot {
		display: flex;
		align-items: center;
		gap: 0.625rem;
		margin: auto -1.25rem -1.125rem;
		padding: 0.75rem 1.25rem;
		border-top: 1px solid var(--color-line);
		font-size: 0.875rem;
		outline-offset: -2px;
		transition: background-color 180ms var(--ease-fluid);

		& :global(svg:last-child) {
			margin-left: auto;
			opacity: 0.6;
		}
		&:hover {
			background-color: color-mix(in oklab, var(--color-ink) 4%, transparent);
		}
		&:focus-visible {
			outline: 2px solid var(--color-ink);
		}
	}
	h2 {
		margin: 1.5rem 0 0.625rem;
	}
	.asked {
		display: grid;
		gap: 1rem;
		margin-bottom: 1rem;
	}
</style>
