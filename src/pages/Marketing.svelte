<script lang="ts">
	import { Blank, Button } from '@botzcore/ui';
	import Plus from '@lucide/svelte/icons/plus';
	import { crm } from '../crm/crm.svelte';
	import { brief, date, moment } from '../crm/said';
	import { areaOf, isOpen, outletOf, phaseName, spentOf } from '../crm/types';
	import BusinessHead from '../ui/BusinessHead.svelte';
	import ChannelMark from '../ui/ChannelMark.svelte';
	import Panel from '../ui/Panel.svelte';
	import '../ui/rows.css';
	import Face from '../ui/Face.svelte';
	import { shell } from '../ui/shell.svelte';
	import Thumb from '../ui/Thumb.svelte';

	// Lo que se hace para que lleguen clientes. Las campañas dicen lo que trajeron, porque es el mismo CRM el que sabe quién escribió
	// y quién compró. Los bots de marketing lo proponen, y hablan con los de ventas en Equipo.
	const bots = $derived(crm.data.bots.filter((one) => areaOf(one) === 'marketing'));
	const posts = $derived(
		[
			...(crm.data.posts ?? []).filter((one) => !one.done).map((one) => ({ ...one, asked: '' })),
			...crm.data.proposals.flatMap((one) => (one.does === 'publicar' ? [{ ...one.post, id: one.id, asked: one.id }] : []))
		].sort((a, b) => a.at - b.at)
	);
	const people = $derived(
		crm.data.contacts
			.filter((one) => crm.originOf(one))
			.map((one) => ({ ...one, much: crm.dealsOf(one.id).filter(isOpen).reduce((sum, deal) => sum + deal.amount, 0) + crm.sales.filter((sale) => sale.contact === one.id).reduce((sum, sale) => sum + sale.amount, 0) }))
			.sort((a, b) => b.much - a.much)
	);
</script>

<div class="scroll">
	<div class="column">
		<BusinessHead area="marketing" deed="publicar" {bots}><Button size="small" look="primary" icon={Plus} label="Nueva campaña" onclick={() => (shell.campaigning = {})} /></BusinessHead>
		{#if !bots.length}
			<div class="sheet hire">
				<p><strong>Aún no hay un bot de marketing.</strong> <span class="quiet">Te propone qué publicar y se pone de acuerdo con los de ventas.</span></p>
				<Button look="bordered" icon={Plus} label="Crear bot de marketing" onclick={() => ((shell.area = 'marketing'), (shell.making = 'bot'))} />
			</div>
		{/if}
			{#if crm.campaigns.length}
				<section class="sheet campaigns" aria-label="Campañas">
					<div class="campaign head" aria-hidden="true"><span></span><span>Campaña</span><span>Fechas</span><span class="end">Personas</span><span class="end">Ventas abiertas</span><span class="end">Vendido</span><span class="money">Presupuesto</span></div>
					<ul>
						{#each crm.campaigns as one (one.id)}
							{@const got = crm.broughtBy(one.id)}
							<li>
								<button type="button" class={['campaign', { over: one.phase === 'fin', current: shell.campaign === one.id }]} onclick={() => shell.show({ campana: one.id })}>
									<span class="photo"><Thumb product={crm.product(one.product)} /></span>
									<span class="name"><strong>{one.name}</strong><span class="quiet"><i class={['light', one.phase]}></i>{phaseName(one.phase)}, la lleva {one.owner === 'yo' ? 'tu cuenta' : crm.nameOf(one.owner)}</span></span>
									<span class="dates quiet">{date(one.from)}{one.until ? ` a ${date(one.until)}` : ' en adelante'}</span>
									<span class="end got"><b class="figures">{got.people.length}</b><i>{got.people.length === 1 ? 'persona' : 'personas'}</i></span>
									<span class="end got"><b class="figures">{got.open.length}</b><i>{got.open.length === 1 ? 'venta abierta' : 'ventas abiertas'}</i></span>
									<span class="end got"><b class="figures">{got.won ? brief(got.won) : '$\u00a00'}</b><i>vendido</i></span>
									<span class="spent">
										{#if one.budget}
											<span class="figures">{brief(spentOf(one, crm.data.ads))} <span class="quiet">de {brief(one.budget)}</span></span>
											<span class="bar" aria-hidden="true"><i style:width="{Math.min(100, ((spentOf(one, crm.data.ads)) / one.budget) * 100)}%"></i></span>
										{:else}<span class="quiet">Sin presupuesto</span>{/if}
									</span>
								</button>
							</li>
						{/each}
					</ul>
				</section>
				<div class="halves">
					<Panel name="Lo próximo en salir" many={posts.length} none="No hay nada programado." more={{ href: '/marketing/publicaciones', label: 'Ver la semana' }}>
						<ul class="rows">
							{#each posts.slice(0, 5) as post (post.id)}
								<li><button type="button" onclick={() => (shell.post = post.asked ? { proposal: post.asked } : { id: post.id })}>
									<span class="who"><span class="shot"><Thumb photo={post.photo} /></span><span class="from"><ChannelMark channel={outletOf(post.outlet).mark} size={15} /></span></span>
									<span class="what"><strong class="cut">{post.text}</strong><span class="quiet cut">{moment(post.at)}{post.asked ? '. Por aprobar' : ''}</span></span>
								</button></li>
							{/each}
						</ul>
					</Panel>
					<Panel name="Quién llegó por tu marketing" many={people.length} none="Aún nadie. En la ficha de un contacto puedes decir por dónde llegó." more={{ href: '/contactos', label: 'Ver contactos' }}>
						<ul class="rows">
							{#each people.slice(0, 5) as one (one.id)}
								<li><button type="button" onclick={() => shell.show({ contacto: one.id })}>
									<span class="who"><Face who="cliente" of={one.id} name={one.name} size={36} /><span class="from"><ChannelMark channel={one.channel} size={15} /></span></span>
									<span class="what"><strong class="cut">{one.name}</strong><span class="quiet cut">{crm.originOf(one)}</span></span>
									<span class="when quiet figures">{one.much ? brief(one.much) : 'Sin venta'}</span>
								</button></li>
							{/each}
						</ul>
					</Panel>
				</div>
			{:else}
				<Blank small title="Aún no hay campañas">
					Júntalas con lo que publicas y sabrás qué trajo cada una.
					{#snippet actions()}<Button look="primary" icon={Plus} label="Nueva campaña" onclick={() => (shell.campaigning = {})} />{/snippet}
				</Blank>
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
	.campaigns {
		margin-bottom: 1rem;
		overflow: hidden;
	}
	.campaign {
		display: grid;
		grid-template-columns: 3rem minmax(0, 1fr) 9.5rem 5rem 7rem 6rem 11rem;
		align-items: center;
		gap: 0.25rem 1rem;
		width: 100%;
		min-height: 4.75rem;
		padding: 0.75rem 1.25rem;
		font-size: 0.875rem;
		line-height: 1.25rem;
		text-align: left;

		&.head {
			min-height: 2.5rem;
			padding-block: 0.25rem;
			color: var(--color-muted);
			font-size: 0.75rem;
			font-weight: 500;
		}
		& .photo {
			overflow: hidden;
			border-radius: var(--round-md);
		}
	}
	.campaigns li {
		border-top: 1px solid var(--color-line);
	}
	button.campaign {
		cursor: pointer;
		transition: background-color 180ms var(--ease-fluid);

		&:is(:hover, .current) {
			background-color: color-mix(in oklab, var(--color-ink) 4%, transparent);
		}
		&:focus-visible {
			outline: 2px solid var(--color-ink);
			outline-offset: -2px;
		}
	}
	.over > * {
		opacity: 0.7;
	}
	.end {
		text-align: right;
	}
	.name {
		display: grid;
		min-width: 0;
		line-height: 1.375rem;
	}
	.light {
		display: inline-block;
		width: 0.4375rem;
		height: 0.4375rem;
		margin-right: 0.375rem;
		border-radius: 50%;
		background-color: color-mix(in oklab, var(--color-ink) 30%, transparent);
		vertical-align: 0.0625rem;

		&.marcha {
			background-color: var(--color-good);
		}
		&.pausa {
			background-color: var(--color-acting);
		}
	}
	.got {
		& b {
			font-weight: 600;
			white-space: nowrap;
		}
		& i {
			display: none;
			color: var(--color-muted);
			font-size: 0.75rem;
			font-style: normal;
			line-height: 1.125rem;
		}
	}
	.money {
		padding-left: 0.5rem;
	}
	.spent {
		display: grid;
		gap: 0.375rem;
		padding-left: 0.5rem;
		font-size: 0.8125rem;
		white-space: nowrap;
	}
	.bar {
		height: 0.375rem;
		overflow: hidden;
		border-radius: 999px;
		background-color: color-mix(in oklab, var(--color-ink) 10%, transparent);

		& i {
			display: block;
			height: 100%;
			border-radius: inherit;
			background-color: var(--accent);
		}
	}
	/* Donde no cabe la tabla: quién es, y debajo, sus cifras de tres en tres. */
	@container (width < 60rem) {
		.campaign {
			grid-template-columns: 3rem repeat(3, minmax(0, 1fr));
			gap: 0.75rem;
			padding: 1rem;

			&.head {
				display: none;
			}
			& .name {
				grid-column: 2 / -1;
			}
		}
		.campaigns li:first-child {
			border-top: 0;
		}
		.dates {
			display: none;
		}
		.campaign .got {
			grid-column: span 1;
			text-align: left;

			& i {
				display: block;
			}
		}
		.campaign .got:nth-child(4) {
			grid-column: 1 / span 2;
		}
		.spent {
			grid-column: 1 / -1;
			padding-left: 0;
		}
	}
</style>
