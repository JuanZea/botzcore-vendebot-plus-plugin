<script lang="ts">
	import { ago, Button, TextArea } from '@botzcore/ui';
	import ArrowRight from '@lucide/svelte/icons/arrow-right';
	import { crm } from '../crm/crm.svelte';
	import { due, moment, money, firstOf } from '../crm/said';
	import { outletOf, placeOf, stageName, totalOf, type Proposal } from '../crm/types';
	import ChannelMark from './ChannelMark.svelte';
	import Face from './Face.svelte';
	import PriceField from './PriceField.svelte';
	import Thumb from './Thumb.svelte';
	import { shell } from './shell.svelte';

	// Lo que un bot quiere hacer, dicho como un mensaje suyo: por qué, qué hará exactamente y el visto bueno.
	let { proposal, inside = false, whole = false, bare = false }: { proposal: Proposal; /** Solo lo que quiere hacer: quién lo pide y qué se le contesta ya se dicen alrededor. */ bare?: boolean; /** Ocupa todo el alto que se le da. */ whole?: boolean; /** Dentro de la ficha de la venta, que ya dice de cuál es. */ inside?: boolean } = $props();
	const deal = $derived(crm.deal(proposal.deal));
	const contact = $derived(crm.aboutOf(proposal));
	const name = $derived(crm.nameOf(proposal.bot));
	/** Si quiere escribir en un chat que no lleva. */
	const outside = $derived(proposal.does === 'mensaje' && !crm.owns(proposal.bot, contact?.id));
	const approves = $derived({ consulta: 'Preguntar', mensaje: outside ? 'Enviar solo este' : 'Aprobar mensaje', tomar: `Dejarle el chat`, mover: 'Mover venta', tarea: 'Crear tarea', pedido: `Registrar ${crm.sayOf(proposal.does === 'pedido' ? proposal : undefined).one}`, catalogo: `Cambiar ${crm.trade.catalog.title.toLowerCase()}`, negocio: 'Cambiar información', publicar: 'Programar publicación', anuncios: 'Aprobar cambio' });
	const ad = $derived(proposal.does === 'anuncios' ? crm.ad(proposal.ad) : undefined);
	const product = $derived(proposal.does === 'catalogo' ? crm.product(proposal.product) : undefined);
	const fact = $derived(proposal.does === 'negocio' ? crm.data.business?.facts.find((one) => one.id === proposal.fact) : undefined);
	/** Lo que cambia de un producto, antes y después. Las fotos se ven. */
	const edits = $derived.by(() => {
		if (proposal.does !== 'catalogo' || !product) return [];
		const { price, stock, name, group, about } = proposal.change;
		const left = (many?: number) => (many === undefined ? 'por encargo' : many ? String(many) : 'agotado');
		return [
			...(name !== undefined ? [{ name: 'Nombre', was: product.name, now: name }] : []),
			...(price !== undefined ? [{ name: 'Precio', was: money(product.price), now: money(price) }] : []),
			...(stock !== undefined ? [{ name: 'Existencias', was: left(product.stock), now: left(stock) }] : []),
			...(group !== undefined ? [{ name: 'Categoría', was: product.group, now: group }] : []),
			...(about !== undefined ? [{ name: 'Descripción', was: product.about, now: about }] : [])
		];
	});
</script>

<article class={{ inside, whole, bare }} aria-label="Propuesta de {name}">
	<div class={['said offer', { sheet: !inside && !bare }]}>
		{#if !bare}<header>
			<Face who={proposal.bot} size={26} still={inside} />
			<strong>{name}</strong>
			{#if !inside && contact}
				<button type="button" class="lead-to cut" onclick={() => shell.show(deal ? { venta: deal.id } : { contacto: contact.id })}>{placeOf(contact)}</button>
			{/if}
			<time class="quiet" datetime={new Date(proposal.at).toISOString()}>{ago(proposal.at, Date.now())}</time>
		</header>{/if}
		<p>{proposal.said}</p>
		{#if proposal.does === 'tomar'}<p class="quiet">{name} pide llevar el chat con {firstOf(contact?.name ?? 'este cliente')}. Si se lo dejas, {contact && crm.freely(proposal.bot, contact.channel) ? 'le contestará sin preguntarte' : 'te preparará las respuestas'}.</p>
		{:else if outside}<p class="quiet">{name} no lleva este chat: necesita tu permiso para escribir en él.</p>{/if}

		{#if proposal.does === 'consulta'}
			<div class="draft">
				<span class="quiet">Pregunta para «{crm.contact(proposal.group)?.name ?? 'un grupo'}». {contact ? `${firstOf(contact.name)} no la ve.` : ''} Puedes cambiarla antes de que salga.</span>
				<TextArea label="Pregunta para el grupo" inline rows={2} bind:value={proposal.draft} />
			</div>
		{:else if proposal.does === 'mensaje'}
			<div class="draft">
				<span class="quiet">Mensaje para {firstOf(contact?.name ?? 'un cliente')}. Puedes cambiarlo antes de aprobar.</span>
				<TextArea label="Mensaje para {firstOf(contact?.name ?? 'un cliente')}" inline rows={2} bind:value={proposal.draft} />
			</div>
		{:else if proposal.does === 'mover'}
			<p class="change"><span class="quiet">{deal && stageName(deal.stage)}</span><ArrowRight size={14} strokeWidth={1.75} aria-label="pasa a" /><strong>{stageName(proposal.to)}</strong></p>
		{:else if proposal.does === 'pedido'}
			<ul class="items">
				{#each proposal.items as item, index (index)}<li>{#if crm.pictured}<span class="photo"><Thumb product={crm.product(item.product)} /></span>{/if}<span class="cut">{item.many} × {item.name}</span>{#if item.price}<span class="figures">{money(item.price * item.many)}</span>{:else}<PriceField {item} />{/if}</li>{/each}
			</ul>
			<p class="change">{#if proposal.items.every((item) => item.price)}<strong class="figures">{money(totalOf(proposal.items))}</strong>{:else}<span class="quiet">Falta el precio de lo que no está en tu catálogo.</span>{/if}{#if proposal.due}<span class="quiet">{crm.sayOf(proposal).when}: {crm.trade.timed ? moment(proposal.due).toLowerCase() : due(proposal.due).toLowerCase()}</span>{/if}</p>
		{:else if proposal.does === 'catalogo'}
			{#if product}
				<div class="edits">
					<button type="button" class="lead-to" onclick={() => (shell.product = product.id)}>{product.name}</button>
					{#if proposal.change.photos}<p class="shots"><span class="photo"><Thumb {product} /></span><ArrowRight size={14} strokeWidth={1.75} aria-label="pasa a" />{#each proposal.change.photos.slice(0, 3) as photo (photo)}<span class="photo"><Thumb {photo} /></span>{/each}</p>{/if}
					{#each edits as edit (edit.name)}<p class="change"><span class="quiet">{edit.name}</span>{#if edit.was}<s class="quiet">{edit.was}</s>{/if}<strong>{edit.now}</strong></p>{/each}
				</div>
			{:else}<p class="quiet">Ese producto ya no está en el catálogo.</p>{/if}
		{:else if proposal.does === 'negocio'}
			<div class="edits">
				<p class="quiet">{fact?.title ?? 'Información'}</p>
				{#if fact?.text}<p><s class="quiet">{fact.text}</s></p>{/if}
				<p><strong>{proposal.text}</strong></p>
			</div>
		{:else if proposal.does === 'publicar'}
			<div class="post">
				{#if proposal.post.photo}<span class="photo"><Thumb photo={proposal.post.photo} /></span>{/if}
				<div class="draft">
					<span class="quiet where"><ChannelMark channel={outletOf(proposal.post.outlet).mark} size={16} />{outletOf(proposal.post.outlet).label}. {moment(proposal.post.at)}</span>
					<TextArea label="Texto de la publicación" inline rows={2} bind:value={proposal.post.text} />
				</div>
			</div>
		{:else if proposal.does === 'anuncios'}
			{#if ad}
				<div class="post">
					{#if ad.photo}<span class="photo"><Thumb photo={ad.photo} /></span>{/if}
					<div class="edits">
						<p class="where"><ChannelMark channel={ad.site} size={16} /> <strong>{ad.name}</strong></p>
						{#if proposal.change.on !== undefined}<p class="change"><span class="quiet">{ad.on ? 'Encendido' : 'En pausa'}</span><ArrowRight size={14} strokeWidth={1.75} aria-label="pasa a" /><strong>{proposal.change.on ? 'Encendido' : 'En pausa'}</strong></p>{/if}
						{#if proposal.change.daily}<p class="change"><span class="quiet figures">{money(ad.daily)} al día</span><ArrowRight size={14} strokeWidth={1.75} aria-label="pasa a" /><strong class="figures">{money(proposal.change.daily)} al día</strong></p>{/if}
						{#if crm.exceeds(ad.id, proposal.change)}<p class="late">Pasa de tu tope diario en {ad.site}.</p>{/if}
					</div>
				</div>
			{:else}<p class="quiet">Ese anuncio ya no está.</p>{/if}
		{:else if proposal.does === 'tarea'}
			<p class="change"><strong>{proposal.task}</strong><span class="quiet">{due(proposal.due)}</span></p>
		{/if}

		{#if !bare}<div class="ends">
			<Button size="small" label="Descartar" onclick={() => crm.dismiss(proposal.id)} />
			{#if outside && proposal.does === 'mensaje'}<Button size="small" look="bordered" label="Enviar y dejarle el chat" disabled={!proposal.draft.trim()} onclick={() => crm.approve(proposal.id, true)} />{/if}
			<Button size="small" look="primary" label={approves[proposal.does]} disabled={((proposal.does === 'mensaje' || proposal.does === 'consulta') && !proposal.draft.trim()) || (proposal.does === 'publicar' && !proposal.post.text.trim())} onclick={() => crm.approve(proposal.id)} />
		</div>{/if}
	</div>
</article>

<style>
	/* Entera, llena el alto: lo que propone arriba, y lo que se decide, siempre en el mismo sitio. */
	article.whole {
		height: 100%;

		& .said {
			display: flex;
			flex-direction: column;
			height: 100%;
			overflow-y: auto;
		}
		& .ends {
			margin-top: auto;
			padding-top: 0.75rem;
		}
	}
	.said {
		padding: 0.875rem 1.125rem 1rem;
		font-size: 0.9375rem;
		line-height: 1.5rem;
	}
	.inside .said {
		border-radius: var(--round-md);
		background-color: color-mix(in oklab, var(--color-ink) 4%, transparent);
		padding: 0.625rem 0.75rem;
		font-size: 0.875rem;
		line-height: 1.375rem;
	}
	header {
		display: flex;
		align-items: center;
		gap: 0.5rem;
		margin-bottom: 0.5rem;
		font-size: 0.875rem;
	}
	time {
		flex: none;
		margin-left: auto;
		font-size: 0.75rem;
	}
	strong {
		font-weight: 600;
	}
	.draft {
		display: grid;
		gap: 0.375rem;
		margin-top: 0.625rem;

		& :global(textarea) {
			field-sizing: content;
			resize: none;
		}
	}
	.change {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.25rem 0.5rem;
		margin-top: 0.5rem;
		font-size: 0.875rem;
	}
	.edits,
	.items {
		margin-top: 0.625rem;
		font-size: 0.875rem;
		line-height: 1.375rem;
	}
	.items li,
	.shots {
		display: flex;
		align-items: center;
		gap: 0.5rem;
	}
	.items li + li,
	.shots {
		margin-top: 0.375rem;
	}
	.items .cut {
		flex: 1;
	}
	.items .figures {
		margin-left: auto;
	}
	.photo {
		flex: none;
		width: 2.25rem;
		overflow: hidden;
		border-radius: var(--round-sm);
	}
	.shots .photo {
		width: 3.5rem;
	}
	.post {
		display: flex;
		align-items: flex-start;
		gap: 0.75rem;

		& .photo {
			width: 5.5rem;
			margin-top: 0.625rem;
			border-radius: var(--round-md);
		}
		& .draft {
			flex: 1;
			min-width: 0;
		}
	}
	.where {
		display: flex;
		align-items: center;
		gap: 0.375rem;
	}
	.ends {
		display: flex;
		flex-wrap: wrap;
		justify-content: flex-end;
		gap: 0.25rem;
		margin-top: 0.75rem;
	}

	@media (width < 48rem) {
		.said,
		.inside .said {
			padding: 0.75rem 0.875rem 0.875rem;
			font-size: 1rem;
			line-height: 1.5rem;
		}
		.ends {
			display: grid;
			grid-template-columns: 1fr 1.5fr;
			gap: 0.5rem;
		}
	}
</style>
