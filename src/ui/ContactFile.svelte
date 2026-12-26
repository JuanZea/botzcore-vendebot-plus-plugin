<script lang="ts">
	import { ago, Button, Select } from '@botzcore/ui';
	import Plus from '@lucide/svelte/icons/plus';
	import X from '@lucide/svelte/icons/x';
	import { crm } from '../crm/crm.svelte';
	import { moods } from '../crm/mood';
	import { brief, date } from '../crm/said';
	import { outletOf, stageName, totalOf, type Contact } from '../crm/types';
	import Events from './Events.svelte';
	import MoodFace from './MoodFace.svelte';
	import Face from './Face.svelte';
	import TalkLink from './TalkLink.svelte';
	import { shell } from './shell.svelte';

	let { contact, onshut }: { contact: Contact; onshut: () => void } = $props();
	const mood = $derived(crm.moodOf(contact.id));
	const deals = $derived(crm.dealsOf(contact.id));
	const orders = $derived(crm.orders.filter((one) => one.contact === contact.id));
	// Por dónde llegó: un anuncio, una campaña sin decir cuál de los suyos, o una publicación suelta.
	const origin = $derived(contact.ad ? `ad:${contact.ad}` : contact.post ? `post:${contact.post}` : contact.campaign ? `campaign:${contact.campaign}` : '');
	const origins = $derived([
		{ value: '', label: 'Sin saber' },
		...crm.campaigns.map((one) => ({ value: `campaign:${one.id}`, label: one.name })),
		...crm.ads.map((one) => ({ value: `ad:${one.id}`, label: `Anuncio en ${one.site}: ${one.name}` })),
		...(crm.data.posts ?? []).filter((one) => one.done).sort((a, b) => b.at - a.at).slice(0, 12).map((one) => ({ value: `post:${one.id}`, label: `${outletOf(one.outlet).label}: ${crm.product(one.product)?.name ?? one.text.slice(0, 40)}` }))
	]);
	function from(to: string) {
		const [kind, id] = to.split(':');
		// Lo que es de una campaña cuenta también para ella.
		Object.assign(contact, { campaign: kind === 'campaign' ? id : kind === 'ad' ? crm.ad(id)?.campaign : kind === 'post' ? crm.post(id)?.campaign : undefined, ad: kind === 'ad' ? id : undefined, post: kind === 'post' ? id : undefined });
	}
	// Lo que se dijo está en su conversación; aquí, lo que pasó con sus ventas.
	const happened = $derived(crm.events.filter((one) => one.contact === contact.id && one.deal));
</script>

<header class="file-head person-head">
	<div class="wall" aria-hidden="true"></div>
	<span class="photo"><Face who="cliente" of={contact.id} name={contact.name} size={112} /></span>
	<div class="file-name named">
		<h2>{contact.name}</h2>
		<p class="quiet">{contact.company}</p>
	</div>
	<button type="button" class="tool" aria-label="Cerrar la ficha" title="Cerrar la ficha" onclick={onshut}><X size={16} strokeWidth={1.75} /></button>
</header>

<div class="file-body">
	<dl class="settings-facts">
		<div><dt>Escribe por</dt><dd>{contact.channel}</dd></div>
		{#if contact.phone}<div><dt>Teléfono</dt><dd><a class="lead-to" href="tel:{contact.phone.replaceAll(' ', '')}">{contact.phone}</a></dd></div>{/if}
		{#if contact.email}<div><dt>Correo</dt><dd><a class="lead-to" href="mailto:{contact.email}">{contact.email}</a></dd></div>{/if}
		{#if origins.length > 1}<div><dt>Llegó por</dt><dd><Select value={origin} options={origins} label="Por dónde llegó" onchange={from} /></dd></div>{/if}
		<div><dt>Contacto desde</dt><dd>{date(contact.since)}</dd></div>
	</dl>
	{#if mood}
		<section class="mood">
			<MoodFace level={mood.level} size={52} />
			<div>
				<strong>{mood.name}, {mood.level} % de urgencia</strong>
				<p class="quiet">{mood.why}. {mood.by === 'yo' ? 'Vale hasta que vuelva a escribir.' : `Lo leyó ${crm.nameOf(mood.by)} ${ago(mood.at, Date.now())}.`}</p>
			</div>
			<div class="judge" role="group" aria-label="Corregir cómo está">
				{#each moods as one, at (one.name)}
					<button type="button" aria-pressed={mood.name === one.name} title={one.name} onclick={() => crm.judge(contact.id, [5, 30, 52, 72, 95][at])}><MoodFace level={[5, 30, 52, 72, 95][at]} size={24} title={one.name} /></button>
				{/each}
			</div>
		</section>
	{/if}
	<TalkLink {contact} />

	<section class="file-part">
		<h3>Ventas</h3>
		<ul>
			{#each deals as deal (deal.id)}
				<li>
					<button type="button" onclick={() => shell.show({ venta: deal.id })}>
						<span class="cut">{deal.title}</span><span class="figures">{brief(deal.amount)}</span>
						<span class="quiet">{stageName(deal.stage)}</span>
					</button>
				</li>
			{/each}
		</ul>
		<Button size="small" look="dashed" icon={Plus} label="Nueva venta" onclick={() => (shell.form = { contact: contact.id })} />
	</section>

	{#if orders.length}
		<section class="file-part">
			<h3>{crm.trade.order.title}</h3>
			<ul>
				{#each orders as order (order.id)}
					<li>
						<button type="button" onclick={() => shell.show({ pedido: order.id })}>
							<span class="cut">{crm.titleOf(order)}</span><span class="figures">{brief(totalOf(order.items))}</span>
							<span class="quiet">{crm.stepOf(order)}</span>
						</button>
					</li>
				{/each}
			</ul>
		</section>
	{/if}

	{#if happened.length}
		<section class="file-part">
			<h3>Historial</h3>
			<Events events={happened} named={deals.length > 1} />
		</section>
	{/if}
</div>

<style>
	.mood {
		display: grid;
		grid-template-columns: auto minmax(0, 1fr);
		align-items: center;
		gap: 0.75rem 0.875rem;
		margin-block: 1rem;
		font-size: 0.875rem;
		line-height: 1.3125rem;

		& strong {
			font-weight: 600;
		}
		& p {
			font-size: 0.8125rem;
			text-wrap: pretty;
		}
	}
	.judge {
		display: flex;
		grid-column: 1 / -1;
		gap: 0.25rem;

		& button {
			display: grid;
			flex: 1;
			place-items: center;
			height: 2.5rem;
			border-radius: var(--round-md);
			opacity: 0.55;
			cursor: pointer;
			transition: opacity 180ms var(--ease-fluid);

			&:hover {
				opacity: 1;
			}
			&[aria-pressed='true'] {
				background-color: color-mix(in oklab, var(--color-ink) 8%, transparent);
				opacity: 1;
			}
			&:focus-visible {
				outline: 2px solid var(--color-ink);
				outline-offset: -2px;
			}
		}
	}
	/* Su cara en grande, sobre los dibujitos de los chats, como la del negocio. */
	header.file-head.person-head {
		position: relative;
		flex-direction: column;
		align-items: center;
		padding-top: 2.5rem;
		text-align: center;

		& .tool {
			position: absolute;
			top: 0.625rem;
			right: 0.625rem;
		}
	}
	.wall {
		position: absolute;
		inset: 0 0 auto;
		height: 6rem;
		border-radius: var(--radius) var(--radius) 0 0;
		overflow: hidden;
	}
	.photo {
		position: relative;
		border: 4px solid var(--surface, var(--color-card));
		border-radius: 50%;
	}
	.named {
		flex: none;
		max-width: 100%;
		padding: 0.5rem 1rem 0;
	}
	ul {
		margin: 0 -0.5rem 0.5rem;
	}
	li button {
		display: grid;
		grid-template-columns: minmax(0, 1fr) auto;
		column-gap: 0.75rem;
		width: 100%;
		padding: 0.4375rem 0.5rem;
		border-radius: var(--round-md);
		font-size: 0.875rem;
		text-align: left;
		cursor: pointer;
		outline-offset: -2px;
		transition: background-color 180ms var(--ease-fluid);

		&:hover {
			background-color: color-mix(in oklab, var(--color-ink) 5%, transparent);
		}
		&:focus-visible {
			outline: 2px solid var(--color-ink);
		}
	}
</style>
