<script lang="ts">
	import { Blank, Button, SearchField } from '@botzcore/ui';
	import Plus from '@lucide/svelte/icons/plus';
	import { crm } from '../crm/crm.svelte';
	import { money } from '../crm/said';
	import BusinessHead from '../ui/BusinessHead.svelte';
	import { near } from '../ui/near';
	import { plain } from '../ui/plain';
	import { shell } from '../ui/shell.svelte';
	import Thumb from '../ui/Thumb.svelte';

	// Lo que se vende, a la vista: la foto, el precio y lo que queda. Es lo que los bots consultan antes de responder.
	let asked = $state('');
	let group = $state('');
	let shown = $state(48);
	const all = $derived(crm.data.products ?? []);
	const which = $derived(crm.groups.includes(group) ? group : '');
	const listed = $derived.by(() => {
		const words = plain(asked).split(/\s+/).filter(Boolean);
		return all.filter((one) => (!which || one.group === which) && words.every((word) => plain(`${one.name} ${one.group} ${one.about}`).includes(word)));
	});
	const asks = $derived(new Set(crm.data.proposals.flatMap((one) => (one.does === 'catalogo' ? [one.product] : []))));
</script>

<div class="scroll">
	<div class="column">
		<BusinessHead deed="catalogo">
			{#if all.length}
				<div class="find"><SearchField bind:value={asked} label="Buscar en {crm.trade.catalog.title.toLowerCase()}" placeholder="Buscar un {crm.trade.catalog.one}" /></div>
				<Button look="primary" size="small" icon={Plus} label={crm.trade.catalog.fresh} onclick={() => (shell.product = '')} />
			{/if}
		</BusinessHead>

		{#if crm.groups.length > 1}
			<div class="kinds" role="group" aria-label="Qué se ve">
				<button type="button" class="chip" aria-pressed={!which} onclick={() => (group = '')}>Todo</button>
				{#each crm.groups as one (one)}<button type="button" class="chip" aria-pressed={which === one} onclick={() => (group = one)}>{one}</button>{/each}
			</div>
		{/if}

		{#if listed.length && !crm.trade.stock && !listed.some((one) => one.photos.length)}
			<!-- Lo que no tiene foto que enseñar se lee mejor en una lista. -->
			<ul class="sheet menu">
				{#each listed.slice(0, shown) as product (product.id)}
					<li class={{ off: product.hidden }}>
						<button type="button" onclick={() => (shell.product = product.id)}>
							<span class="named"><strong>{product.name}</strong><span class="quiet">{product.about}</span></span>
							{#if asks.has(product.id)}<span class="asks">Cambio por aprobar</span>{/if}
							<span class="quiet">{product.hidden ? 'No se ofrece' : product.minutes ? `${product.minutes} min` : product.group}</span>
							<span class="figures price">{money(product.price)}{#if crm.trade.value === 'suscripcion'}<span class="quiet"> al mes</span>{/if}</span>
						</button>
					</li>
				{/each}
			</ul>
		{:else if listed.length}
			<ul class="shelf">
				{#each listed.slice(0, shown) as product (product.id)}
					<li class={{ off: product.hidden }}>
						<button type="button" onclick={() => (shell.product = product.id)}>
							<span class="photo"><Thumb {product} />{#if asks.has(product.id)}<span class="asks">Cambio por aprobar</span>{/if}</span>
							<strong>{product.name}</strong>
							<span class="figures">{money(product.price)}</span>
							<span class={['quiet', { late: product.stock === 0 }]}>{product.hidden ? 'No se ofrece' : !crm.trade.stock ? (product.minutes ? `${product.minutes} min` : product.group) : product.stock === undefined ? 'Por encargo' : product.stock ? `${product.stock} en existencia` : 'Agotado'}</span>
						</button>
					</li>
				{/each}
			</ul>
			{#if shown < listed.length}{#key shown}<div {@attach near(() => (shown += 48))}></div>{/key}{/if}
		{:else if all.length}
			<Blank small title="Nada con «{asked.trim()}»">Prueba con menos letras, o míralos todos.</Blank>
		{:else}
			<Blank title="Aún no hay nada en {crm.trade.catalog.title.toLowerCase()}">
				{crm.trade.catalog.empty}
				{#snippet actions()}<Button look="primary" icon={Plus} label={crm.trade.catalog.fresh} onclick={() => (shell.product = '')} />{/snippet}
			</Blank>
		{/if}
	</div>
</div>

<style>
	.menu {
		overflow: hidden;

		& li + li {
			border-top: 1px solid var(--color-line);
		}
		& button {
			display: flex;
			flex-wrap: wrap;
			align-items: center;
			gap: 0.25rem 1.5rem;
			width: 100%;
			min-height: 4.5rem;
			padding: 0.875rem 1.25rem;
			font-size: 0.875rem;
			line-height: 1.375rem;
			text-align: left;
			cursor: pointer;
			outline-offset: -2px;
			transition: background-color 180ms var(--ease-fluid);

			&:hover {
				background-color: color-mix(in oklab, var(--color-ink) 4%, transparent);
			}
			&:focus-visible {
				outline: 2px solid var(--color-ink);
			}
		}
		& .named {
			display: grid;
			flex: 1 1 16rem;
		}
		& .asks {
			position: static;
		}
		& .price {
			min-width: 8rem;
			font-weight: 600;
			text-align: right;

			& .quiet {
				font-weight: 400;
			}
		}
	}
	.scroll {
		height: 100%;
		overflow-y: auto;
		overscroll-behavior: contain;
		container-type: inline-size;
	}
	.column {
		max-width: 76rem;
		margin-inline: auto;
		padding: 1rem 1.25rem 5rem;
	}
	.find {
		flex: 0 1 17rem;
	}
	.kinds {
		display: flex;
		gap: 0.375rem;
		margin: 0 -1.25rem 1.25rem;
		padding-inline: 1.25rem;
		overflow-x: auto;
		scrollbar-width: none;

		& > * {
			flex: none;
		}
	}
	.shelf {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(min(11.5rem, 45%), 1fr));
		gap: 1.5rem 1rem;
	}
	li button {
		display: grid;
		width: 100%;
		border-radius: var(--round-md);
		font-size: 0.875rem;
		line-height: 1.375rem;
		text-align: left;
		cursor: pointer;

		&:focus-visible {
			outline: 2px solid var(--color-ink);
			outline-offset: 4px;
		}
		& strong {
			font-weight: 600;
			text-wrap: balance;
		}
	}
	.photo {
		position: relative;
		margin-bottom: 0.625rem;
		overflow: hidden;
		border-radius: var(--round-lg, 1rem);

		& > :global(.thumb img) {
			transition: scale 420ms var(--ease-fluid);
		}
	}
	li button:hover .photo > :global(.thumb img) {
		scale: 1.035;
	}
	.off {
		opacity: 0.55;
	}
	.asks {
		position: absolute;
		right: 0.5rem;
		bottom: 0.5rem;
		left: 0.5rem;
		width: fit-content;
		padding: 0.125rem 0.5rem;
		border-radius: 999px;
		background-color: var(--color-card);
		color: var(--color-ink);
		font-size: 0.75rem;
		font-weight: 500;
		line-height: 1.25rem;
	}
	@container (width < 40rem) {
		.find {
			order: 1;
			flex: 1 1 100%;
		}
	}
	@media (width < 48rem) {
		li button {
			font-size: 0.9375rem;
		}
		.kinds {
			margin-inline: -1rem;
			padding-inline: 1rem;
		}
	}
</style>
