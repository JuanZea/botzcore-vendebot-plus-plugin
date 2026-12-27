<script lang="ts">
	import CircleCheck from '@lucide/svelte/icons/circle-check';
	import Waiting from '@lucide/svelte/icons/layers';
	import Kanban from '@lucide/svelte/icons/square-kanban';
	import Messages from '@lucide/svelte/icons/messages-square';
	import Team from '@lucide/svelte/icons/bot-message-square';
	import { afterNavigate } from '$app/navigation';
	import { page } from '$app/state';
	import { at as way } from '../shell/route.svelte';
	import { crm } from '../crm/crm.svelte';
	import { pending } from '../crm/pending.svelte';
	import { places } from '../crm/places.svelte';
	import Face from './Face.svelte';
	import { lens } from './lens';
	import { signOf } from './signs';

	// En el teléfono, las secciones al alcance del pulgar: una barra que flota abajo, con lo de cada día. Lo demás (contactos,
	// bots, ajustes) está en la última, la del negocio.
	const tabs = $derived([
		{ href: '/', name: 'Hoy', icon: CircleCheck, many: 0 },
		// Con los chats de los clientes aquí, el embudo se va a la pantalla del negocio.
		crm.chatting ? { href: '/conversaciones', name: 'Chats', icon: Messages, many: crm.data.talks.filter((one) => one.unread || one.marked || crm.waits(one)).length } : crm.trade.funnel ? { href: '/embudo', name: 'Embudo', icon: Kanban, many: 0 } : { href: '/pedidos', name: crm.trade.order.title, icon: signOf[crm.trade.value], many: 0 },
		{ href: '/equipo', name: 'Equipo', icon: Team, many: crm.rooms.filter((one) => one.unread).length },
		{ href: '/pendientes', name: 'Pendientes', icon: Waiting, many: pending.many },
		{ href: '/negocio', name: 'Negocio', icon: undefined, many: 0 }
	]);
	const at = $derived(Math.max(0, tabs.some((one) => one.href === page.url.pathname) ? tabs.findIndex((one) => one.href === page.url.pathname) : ['/contactos', '/bots', '/pedidos', '/marketing', '/negocio', '/resultados'].some((one) => page.url.pathname.startsWith(one)) ? 4 : tabs.findIndex((one) => one.href === page.url.pathname)));

	// La seña es una gota: el lado hacia el que va llega antes, y se estira hasta que la alcanza el otro.
	let was = 0;
	let back = $state(false);
	$effect.pre(() => {
		if (at !== was) back = at < was;
		was = at;
	});

	// Con el teclado abierto la página se queda con lo que deja libre, y la barra subiría encima de lo que se escribe: se aparta
	// hasta que se acabe de escribir.
	let writing = $state(false);
	const look = () => (writing = !!document.activeElement?.matches('textarea, [contenteditable]:not([contenteditable="false"]), input:not([type="checkbox"], [type="radio"], [type="range"], [type="file"], [type="color"], [type="button"])'));
	// Un campo que se quita mientras se escribe en él no siempre avisa: se vuelve a mirar al cambiar de pantalla y al tocar.
	afterNavigate(look);
</script>

<svelte:document onfocusin={look} onfocusout={look} onclick={() => setTimeout(look)} />

<div class={['veil', { writing }]} aria-hidden="true"></div>
<nav class={['tab-bar', { writing }]} aria-label="Secciones" inert={writing} style:--at={at} {@attach lens}>
	<span class={['drop', { back }]} aria-hidden="true"></span>
	{#each tabs as { href, name, icon: Icon, many }, index (href)}
		<a href={way(href)} class={{ current: index === at }} aria-current={index === at ? 'page' : undefined}>
			<span class="sign">
				{#if Icon}<Icon size={23} strokeWidth={1.75} />{:else}<Face who="cliente" name={places.here.name} size={25} />{/if}
				{#if many}<span class="many figures">{many}</span>{/if}
			</span>
			<span class="name">{name}</span>
		</a>
	{/each}
</nav>

<style>
	nav {
		--inset: 0.25rem;
		position: fixed;
		right: max(0.75rem, env(safe-area-inset-right));
		bottom: max(0.75rem, env(safe-area-inset-bottom));
		left: max(0.75rem, env(safe-area-inset-left));
		z-index: 20;
		display: grid;
		grid-template-columns: repeat(5, 1fr);
		max-width: 30rem;
		margin-inline: auto;
		padding: var(--inset);
		border-radius: 999px;
		transition:
			translate 220ms var(--ease-fluid),
			visibility 220ms;
	}
	nav.writing {
		visibility: hidden;
		translate: 0 calc(100% + 2rem);
	}
	/* Lo que pasa por debajo se desvanece en el papel, como arriba: si no, se mezcla con los iconos. */
	.veil {
		position: fixed;
		inset: auto 0 0;
		z-index: 19;
		height: calc(max(0.75rem, env(safe-area-inset-bottom)) + 4.75rem);
		background: linear-gradient(transparent, color-mix(in oklab, var(--paper) 80%, transparent) 45%, var(--paper));
		pointer-events: none;

		&.writing {
			display: none;
		}
	}
	/* La que se ve, señalada. */
	.drop {
		--each: calc((100% - 2 * var(--inset)) / 5);
		position: absolute;
		top: var(--inset);
		bottom: var(--inset);
		left: calc(var(--inset) + var(--at) * var(--each));
		right: calc(var(--inset) + (4 - var(--at)) * var(--each));
		border-radius: 999px;
		background-color: var(--tab-current, color-mix(in oklab, var(--color-ink) 12%, transparent));
		box-shadow: var(--drop-rim, none);
		transition:
			left 520ms var(--ease-fluid),
			right 260ms var(--ease-fluid);

		&.back {
			transition:
				left 260ms var(--ease-fluid),
				right 520ms var(--ease-fluid);
		}
	}
	a {
		position: relative;
		display: grid;
		justify-items: center;
		align-content: center;
		gap: 0.125rem;
		height: 3.375rem;
		border-radius: 999px;
		color: var(--color-muted);
		font-size: 0.6875rem;
		font-weight: 500;
		line-height: 0.875rem;
		transition: color 180ms var(--ease-fluid);

		&.current {
			color: var(--on-tab, var(--color-ink));
			font-weight: 600;
		}
		&:focus-visible {
			outline: 2px solid var(--color-ink);
			outline-offset: -2px;
		}
		&:active .sign {
			transform: scale(0.9);
		}
	}
	.sign {
		position: relative;
		display: grid;
		place-items: center;
		height: 1.5625rem;
		transition: transform 180ms var(--ease-fluid);
	}
	.many {
		position: absolute;
		top: -0.25rem;
		left: calc(100% - 0.5rem);
		display: grid;
		place-items: center;
		min-width: 1.125rem;
		height: 1.125rem;
		padding-inline: 0.25rem;
		border-radius: 999px;
		background-color: var(--accent);
		color: var(--on-accent);
		font-size: 0.6875rem;
		font-weight: 700;
	}
	@media (width < 22rem) {
		a {
			font-size: 0.625rem;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		nav,
		.drop {
			transition: none;
		}
	}
</style>
