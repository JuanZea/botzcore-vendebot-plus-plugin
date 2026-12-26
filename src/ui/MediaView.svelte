<script lang="ts">
	import { Whole } from '@botzcore/ui';
	import Download from '@lucide/svelte/icons/download';
	import FileText from '@lucide/svelte/icons/file-text';
	import MapPin from '@lucide/svelte/icons/map-pin';
	import Play from '@lucide/svelte/icons/play';
	import { fade } from 'svelte/transition';
	import { goto } from '$app/navigation';
	import { crm } from '../crm/crm.svelte';
	import { urlOf, voiceOf } from '../crm/files';
	import { money } from '../crm/said';
	import { carries, type Contact, type Media, type Said } from '../crm/types';
	import Face from './Face.svelte';
	import OnItsWay from './OnItsWay.svelte';
	import Thumb from './Thumb.svelte';
	import Voice from './Voice.svelte';
	import { shell } from './shell.svelte';

	// Lo que va en un mensaje además de sus palabras, cada cosa con su forma: las fotos juntas y a pantalla completa al tocarlas, el
	// audio que se oye y se lee, el sticker sin burbuja, y lo demás en una tarjeta con lo que se puede hacer con ello.
	let { one, contact, quiet = false }: { one: Said; contact: Contact; /** Solo para verse: nada en él se toca. */ quiet?: boolean } = $props();
	const seen = $derived((one.media ?? []).filter((it) => it.kind === 'foto' || it.kind === 'video'));
	const rest = $derived((one.media ?? []).filter((it) => it.kind !== 'foto' && it.kind !== 'video'));
	/** Por dónde va de camino, mientras sale. */
	const sending = $derived(one.state === 'saliendo' && one.by !== 'cliente' ? contact.channel : undefined);
	/** Con más de cuatro, la cuarta dice cuántas faltan. */
	const shown = $derived(seen.length > 4 ? seen.slice(0, 4) : seen);

	let whole = $state<{ it: Extract<Media, { kind: 'foto' | 'video' }>; origin: HTMLElement }>();
	const size = (bytes: number) => (bytes >= 1_000_000 ? `${(bytes / 1_000_000).toLocaleString('es', { maximumFractionDigits: 1 })} MB` : `${Math.max(1, Math.round(bytes / 1000))} kB`);

	/** Escribirle a quien viene en una tarjeta: se guarda como contacto si no estaba. */
	function meet(it: Extract<Media, { kind: 'contacto' }>) {
		void goto(`/conversaciones?con=${crm.meet(it.name, it.phone)}`);
	}
	const mapOf = (it: Extract<Media, { kind: 'lugar' }>) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(it.at ? it.at.join(',') : it.place)}`;
</script>

{#if seen.length}
	<div class={['seen', `of-${shown.length}`]}>
		{#each shown as it, index (index)}
			{@const src = urlOf(it.src)}
			<button
				type="button"
				disabled={quiet || !src}
				aria-label="{it.kind === 'foto' ? 'Ver la foto' : 'Ver el video'}{seen.length > 1 ? ` ${index + 1} de ${seen.length}` : ''}"
				style:aspect-ratio={shown.length === 1 && it.kind === 'foto' && it.width && it.height ? Math.min(1.8, Math.max(0.75, it.width / it.height)) : undefined}
				onclick={(event) => (whole = { it, origin: event.currentTarget })}
			>
				{#if it.kind === 'foto'}<img {src} alt="" loading="lazy" decoding="async" draggable="false" />
				{:else}<video {src} preload="metadata" muted playsinline></video><span class="start"><Play size={26} fill="currentColor" strokeWidth={0} /></span>{/if}
				{#if index === 3 && seen.length > 4}<span class="more-of figures">+{seen.length - 3}</span>{/if}
			</button>
		{/each}
		{#if sending}<span class="leaving" out:fade={{ duration: 180 }}><OnItsWay channel={sending} size={52} /></span>{/if}
	</div>
{/if}
{#each rest as it, index (index)}
	{#if it.kind === 'audio'}
		<Voice audio={it} {sending} bring={quiet || it.src || !carries(contact.channel).hears || !one.wa ? undefined : { name: voiceOf(one.wa), sound: () => crm.listen(contact, one) }} face={one.by === 'cliente' ? { who: 'cliente', ...(contact.group ? { name: one.from ?? contact.name } : { of: contact.id, name: contact.name }) } : { who: one.by }} />
	{:else if it.kind === 'sticker'}
		{@const src = urlOf(it.src)}
		{#if src}<img class="sticker" {src} alt="Sticker" draggable="false" />{:else}<p class="aside">Sticker, guardado en el equipo que lo leyó</p>{/if}
	{:else if it.kind === 'archivo'}
		{@const src = urlOf(it.src)}
		<svelte:element this={src && !quiet ? 'a' : 'div'} class="card" href={src && !quiet ? src : undefined} download={src && !quiet ? it.name : undefined}>
			<span class="paper"><FileText size={20} strokeWidth={1.75} /></span>
			<span class="what"><strong class="cut">{it.name}</strong><span class="aside">{it.name.split('.').at(-1)?.toUpperCase()} · {size(it.size)}</span></span>
			{#if sending}<OnItsWay channel={sending} size={34} />{:else if src && !quiet}<Download size={18} strokeWidth={1.75} />{/if}
		</svelte:element>
	{:else if it.kind === 'contacto'}
		<div class="card"><Face who="cliente" name={it.name} size={40} /><span class="what"><strong class="cut">{it.name}</strong><span class="aside figures">{it.phone}</span></span></div>
		{#if !quiet}<button type="button" class="does" onclick={() => meet(it)}>Escribirle</button>{/if}
	{:else if it.kind === 'lugar'}
		<svelte:element this={quiet ? 'div' : 'a'} class="place" href={quiet ? undefined : mapOf(it)} target="_blank" rel="noreferrer">
			<!-- Un mapa dibujado: pedir el de verdad le diría a otro dónde están tus clientes cada vez que abres el chat. -->
			<svg viewBox="0 0 280 130" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
				<path class="land" d="M0 0h280v130H0z" /><path class="park" d="M196-8h92v58l-70 12zM-8 88l64-14 20 62H-8z" />
				<path class="road" d="M-10 52l300-34M-10 108l300-26M66-10l34 150M168-10l22 150M238-10l14 150" /><path class="road wide" d="M-10 80C70 60 150 96 290 48" />
			</svg>
			<span class="pin"><MapPin size={30} strokeWidth={1.5} /></span>
			<span class="what"><strong class="cut">{it.name}</strong><span class="aside">{it.place}</span></span>
		</svelte:element>
	{:else}
		{@const product = crm.product(it.id)}
		{#if product}
			<svelte:element this={quiet ? 'div' : 'button'} type={quiet ? undefined : 'button'} class="product" onclick={quiet ? undefined : () => (shell.product = product.id)} role={quiet ? undefined : 'button'}>
				<Thumb {product} />
				<span class="what"><strong class="cut">{product.name}</strong><span class="aside figures">{money(product.price)}</span></span>
			</svelte:element>
		{:else}<p class="gone">Este producto ya no está en el catálogo.</p>{/if}
	{/if}
{/each}

{#if whole}
	<Whole src={urlOf(whole.it.src) ?? ''} name={whole.it.kind === 'foto' ? `Foto de ${contact.name}` : `Video de ${contact.name}`} kind={whole.it.kind === 'foto' ? 'picture' : 'film'} origin={whole.origin} onclose={() => (whole = undefined)} />
{/if}

<style>
	/* De camino: la marca de su plataforma encima, sin tapar la foto. */
	.leaving {
		position: absolute;
		inset: 0;
		display: grid;
		place-items: center;
		color: #fff;
		pointer-events: none;

		&::before {
			content: '';
			position: absolute;
			width: 4rem;
			height: 4rem;
			border-radius: 50%;
			background-color: rgb(0 0 0 / 0.5);
		}
	}
	.seen {
		position: relative;
		display: grid;
		gap: 0.1875rem;
		width: min(20rem, 72cqi);
		max-width: 100%;
		overflow: hidden;
		border-radius: calc(var(--bubble) - 0.1875rem);

		&:not(.of-1) {
			grid-template-columns: 1fr 1fr;
		}
		& button {
			position: relative;
			min-width: 0;
			aspect-ratio: 1;
			overflow: hidden;
			background-color: color-mix(in oklab, currentColor 8%, transparent);
			cursor: pointer;
			outline-offset: -3px;

			&:focus-visible {
				outline: 2px solid #fff;
			}
			&:disabled {
				cursor: default;
			}
		}
		&.of-1 button {
			aspect-ratio: 4 / 3;
		}
		/* Con tres, la primera a lo ancho. */
		&.of-3 button:first-child {
			grid-column: 1 / -1;
			aspect-ratio: 2;
		}
		& :is(img, video) {
			display: block;
			width: 100%;
			height: 100%;
			object-fit: cover;
		}
	}
	.start,
	.more-of {
		position: absolute;
		inset: 0;
		display: grid;
		place-items: center;
		color: #fff;
	}
	.start :global(svg) {
		width: 3.25rem;
		height: 3.25rem;
		padding: 0.8125rem;
		border-radius: 50%;
		background-color: rgb(0 0 0 / 0.5);
	}
	.more-of {
		background-color: rgb(0 0 0 / 0.5);
		font-size: 1.375rem;
		font-weight: 600;
	}
	.sticker {
		display: block;
		width: 9.5rem;
		height: 9.5rem;
		object-fit: contain;
	}
	.what {
		display: grid;
		flex: 1;
		min-width: 0;
		line-height: 1.25rem;
		text-align: left;
	}
	.what strong {
		font-size: 0.9375rem;
		font-weight: 600;
	}
	.aside {
		font-size: 0.8125rem;
		opacity: 0.75;
	}
	.card {
		display: flex;
		align-items: center;
		gap: 0.625rem;
		width: min(17.5rem, 68cqi);
		max-width: 100%;
		margin: 0.0625rem 0 0.25rem -0.125rem;
		padding: 0.5rem 0.625rem;
		border-radius: calc(var(--bubble) * 0.7);
		background-color: color-mix(in oklab, currentColor 7%, transparent);
	}
	.paper {
		display: grid;
		flex: none;
		place-items: center;
		width: 2.25rem;
		height: 2.5rem;
		border-radius: 0.375rem;
		background-color: color-mix(in oklab, currentColor 12%, transparent);
	}
	.does {
		width: 100%;
		min-height: 2.25rem;
		border-radius: calc(var(--bubble) * 0.7);
		font-size: 0.875rem;
		font-weight: 600;
		cursor: pointer;

		&:hover {
			background-color: color-mix(in oklab, currentColor 7%, transparent);
		}
	}
	:is(a.card, .does, .place, .product):focus-visible {
		outline: 2px solid currentColor;
		outline-offset: 1px;
	}
	.place,
	.product {
		position: relative;
		display: block;
		width: min(17.5rem, 68cqi);
		max-width: 100%;
		overflow: hidden;
		border-radius: calc(var(--bubble) - 0.1875rem);
		background-color: color-mix(in oklab, currentColor 7%, transparent);
		cursor: pointer;

		& .what {
			padding: 0.5rem 0.625rem;
		}
	}
	.place svg {
		display: block;
		width: 100%;
		height: 8rem;
	}
	.land {
		fill: light-dark(#ece9e2, #2b2d2e);
	}
	.park {
		fill: light-dark(#cfe3c4, #2c3b30);
	}
	.road {
		fill: none;
		stroke: light-dark(#fff, #414446);
		stroke-width: 7;

		&.wide {
			stroke: light-dark(#f7dd9b, #6a5a34);
			stroke-width: 10;
		}
	}
	.pin {
		position: absolute;
		top: 4rem;
		left: 50%;
		color: #fff;
		transform: translate(-50%, -100%);

		& :global(svg) {
			fill: #d93b30;
		}
	}
	div:is(.place, .product) {
		cursor: default;
	}
	.gone {
		font-style: italic;
		opacity: 0.75;
	}
</style>
