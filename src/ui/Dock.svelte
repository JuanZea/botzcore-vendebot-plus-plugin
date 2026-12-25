<script lang="ts">
	import { at as way } from '../shell/route.svelte';
	import Calendar from '@lucide/svelte/icons/calendar-days';
	import CircleCheck from '@lucide/svelte/icons/circle-check';
	import Messages from '@lucide/svelte/icons/messages-square';
	import Download from '@lucide/svelte/icons/download';
	import { install } from '../shell/install.svelte';
	import Settings from '@lucide/svelte/icons/settings';
	import Team from '@lucide/svelte/icons/bot-message-square';
	import CalendarClock from '@lucide/svelte/icons/calendar-clock';
	import Bot from '@lucide/svelte/icons/bot';
	import Kanban from '@lucide/svelte/icons/square-kanban';
	import Megaphone from '@lucide/svelte/icons/megaphone';
	import { signOf } from './signs';
	import Store from '@lucide/svelte/icons/store';
	import Users from '@lucide/svelte/icons/users';
	import Plus from '@lucide/svelte/icons/plus';
	import Target from '@lucide/svelte/icons/mouse-pointer-click';
	import TrendingUp from '@lucide/svelte/icons/trending-up';
	import { page } from '$app/state';
	import { Me } from '@botzcore/ui';
	import { mine } from '../crm/account.svelte';
	import { crm } from '../crm/crm.svelte';
	import { isOpen } from '../crm/types';
	import { shell } from './shell.svelte';

	// El lateral, hecho como el de los bots de botzcore: abierto, cada sección con su nombre; cerrado, donde hay sitio,
	// solo sus iconos.
	const areas = $derived([
		{ name: '', ways: [{ href: '/', name: 'Hoy', icon: CircleCheck, many: crm.soon.length + crm.data.proposals.length }, { href: '/resultados', name: 'Resultados', icon: TrendingUp, many: 0 }] },
		{
			name: 'Ventas',
			ways: [
				{ href: '/conversaciones', name: 'Conversaciones', icon: Messages, many: crm.data.talks.filter((one) => one.unread || one.marked || crm.waits(one)).length },
				...(crm.trade.funnel || crm.data.deals.length ? [{ href: '/embudo', name: 'Embudo', icon: Kanban, many: crm.data.deals.filter(isOpen).length }] : []),
				{ href: '/pedidos', name: crm.trade.order.title, icon: signOf[crm.trade.value], many: crm.orders.filter(crm.going).length },
				{ href: '/contactos', name: 'Contactos', icon: Users, many: crm.data.contacts.length }
			]
		},
		{
			name: 'Marketing',
			ways: [
				{ href: '/marketing', name: 'Campañas', icon: Megaphone, many: crm.campaigns.filter((one) => one.phase === 'marcha').length },
				{ href: '/marketing/anuncios', name: 'Anuncios', icon: Target, many: crm.ads.filter((one) => one.on).length },
				{ href: '/marketing/publicaciones', name: 'Publicaciones', icon: Calendar, many: crm.data.proposals.filter((one) => one.does === 'publicar').length }
			]
		},
		{
			name: 'Negocio',
			ways: [
				{ href: '/negocio/catalogo', name: crm.trade.catalog.title, icon: Store, many: crm.data.products?.length ?? 0 },
				{ href: '/equipo', name: 'Equipo', icon: Team, many: crm.rooms.filter((one) => one.unread).length },
				{ href: '/bots', name: 'Bots', icon: Bot, many: crm.data.bots.length },
				{ href: '/bots/programadas', name: 'Programadas', icon: CalendarClock, many: crm.planned.length }
			]
		}
	]);
	const over = $derived(!shell.roomy.current);
	const leave = () => over && (shell.dock = false);
</script>

<svelte:window onkeydown={(event) => event.key === 'Escape' && over && (shell.dock = false)} />

<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
{#if over}<div class="scrim" class:open={shell.dock} onclick={leave}></div>{/if}

<aside id="lateral" class="dock" class:open={shell.dock} class:over inert={over && !shell.dock} aria-label="Vendebot Plus">
	<div class="head" inert={!shell.dock}>
		<h2>Vendebot Plus</h2>
		<button type="button" class="tool" aria-label="Nueva venta" title="Nueva venta" onclick={() => (leave(), (shell.form = {}))}><Plus size={15} strokeWidth={1.75} /></button>
	</div>
	<nav aria-label="Secciones">
		{#each areas as area (area.name)}
			<div class="area" role="group" aria-label={area.name || undefined}>
				{#if area.name}<p class="quiet" aria-hidden="true">{area.name}</p>{/if}
				{#each area.ways as { href, name, icon: Icon, many } (href)}
					{@const at = page.url.pathname}
					{@const current = at === href || (href === '/negocio/catalogo' ? at.startsWith('/negocio') : href === '/bots' && at.startsWith('/bots/navegador'))}
					<a href={way(href)} class="way" class:current aria-current={current ? 'page' : undefined} title={shell.dock ? undefined : name} onclick={leave}>
						<span class="sign"><Icon size={17} strokeWidth={1.75} /></span>
						<span class="name">{name}</span>
						<span class="many figures">{many || ''}</span>
					</a>
				{/each}
			</div>
		{/each}
	</nav>
	<div class="last">
		<button type="button" class="way" title={shell.dock ? undefined : 'Tu cuenta'} onclick={() => (leave(), (shell.settings = 'cuenta'))}>
			<span class="sign"><Me email={mine.email} size={22} /></span>
			<span class="name cut" title={mine.email}>{mine.email}</span>
		</button>
		{#if install.ready && !install.inside}
			<button type="button" class="way" title={shell.dock ? undefined : 'Instalar la aplicación'} onclick={() => (leave(), (shell.settings = 'app'))}>
				<span class="sign"><Download size={17} strokeWidth={1.75} /></span>
				<span class="name">Instalar la aplicación</span>
			</button>
		{/if}
		<button type="button" class="way" title={shell.dock ? undefined : 'Configuración'} onclick={() => (leave(), (shell.settings = 'aspecto'))}>
			<span class="sign"><Settings size={17} strokeWidth={1.75} /></span>
			<span class="name">Configuración</span>
		</button>
	</div>
</aside>

<style>
	.dock {
		--inset: 0.375rem;
		--tool: 2.25rem;
		position: fixed;
		top: calc(var(--under) + 0.75rem - var(--inset));
		left: max(0.375rem, env(safe-area-inset-left));
		z-index: 22;
		max-height: calc(100dvh - var(--under) - 1.5rem);
		display: flex;
		flex-direction: column;
		gap: 0.125rem;
		width: calc(var(--tool) + 2 * var(--inset));
		padding: var(--inset);
		overflow: hidden;
		border-radius: var(--radius);
		transition:
			width 320ms var(--ease-fluid),
			background-color 240ms var(--ease-fluid),
			box-shadow 240ms var(--ease-fluid),
			opacity 180ms var(--ease-fluid),
			translate 220ms var(--ease-fluid);

		&.open {
			width: var(--dock);
			background-color: var(--surface);
			box-shadow:
				inset 0 0 0 1px var(--color-line),
				inset 0 1px 0 var(--sheen),
				0 1px 2px rgb(0 0 0 / 0.04),
				0 8px 24px -16px rgb(0 0 0 / 0.25);
		}
		&.over {
			width: var(--dock);
			background-color: var(--color-card);
			box-shadow:
				inset 0 0 0 1px var(--color-line-strong),
				0 24px 56px -24px rgb(0 0 0 / 0.5);
		}
		&.over:not(.open) {
			opacity: 0;
			translate: -0.75rem 0;
			pointer-events: none;
		}
	}

	.head {
		display: flex;
		align-items: center;
		justify-content: space-between;
		height: 2rem;
		padding-left: 0.375rem;
		overflow: hidden;
		transition:
			height 320ms var(--ease-fluid),
			opacity 200ms var(--ease-fluid);

		& h2 {
			font-size: 0.8125rem;
			font-weight: 600;
			letter-spacing: -0.01em;
		}
		&[inert] {
			height: 0;
			opacity: 0;
		}
	}

	nav {
		min-height: 0;
		overflow-y: auto;
		scrollbar-width: none;
	}
	/* Cada área, con su nombre; con el lateral cerrado, una raya. */
	.area {
		display: grid;
		gap: 0.125rem;

		& p {
			position: relative;
			height: 1.75rem;
			padding: 0.625rem 0.5rem 0;
			overflow: hidden;
			font-size: 0.75rem;
			line-height: 1rem;
			white-space: nowrap;
			transition:
				height 320ms var(--ease-fluid),
				color 200ms var(--ease-fluid);
		}
	}
	.dock:not(.open, .over) .area p {
		height: 0.5625rem;
		color: transparent;

		&::after {
			content: '';
			position: absolute;
			inset: 0.25rem 0.5rem auto;
			height: 1px;
			background-color: var(--color-line);
		}
	}

	.way {
		display: flex;
		width: 100%;
		text-align: left;
		cursor: pointer;
		align-items: center;
		height: var(--tool);
		border-radius: max(var(--round-sm), calc(var(--radius) - var(--inset)));
		color: var(--color-muted);
		font-size: 0.875rem;
		font-weight: 500;
		outline-offset: -2px;
		transition:
			color 180ms var(--ease-fluid),
			background-color 180ms var(--ease-fluid),
			transform 180ms var(--ease-fluid);

		@media (hover: hover) {
			&:not(.current):hover {
				background-color: color-mix(in oklab, var(--color-ink) 5%, transparent);
				color: var(--color-ink);
			}
		}
		&:active {
			transform: scale(0.97);
		}
		&:focus-visible {
			outline: 2px solid var(--color-ink);
		}
		&.current {
			background-color: var(--color-line);
			color: var(--color-ink);
		}
	}
	.sign {
		display: grid;
		flex: none;
		place-items: center;
		width: var(--tool);
		height: var(--tool);
	}
	.name {
		flex: 1;
		min-width: 0;
	}
	.many {
		padding-right: 0.625rem;
		color: var(--color-muted);
		font-size: 0.75rem;
	}
	.name,
	.many {
		white-space: nowrap;
		transition: opacity 200ms var(--ease-fluid);
	}
	.dock:not(.open, .over) :is(.name, .many) {
		opacity: 0;
	}

	.last {
		margin-top: 0.25rem;
		padding-top: 0.25rem;
		border-top: 1px solid var(--color-line);
	}

	.scrim {
		position: fixed;
		inset: var(--under) 0 0;
		z-index: 21;
		background-color: var(--scrim);
		opacity: 0;
		pointer-events: none;
		transition: opacity 200ms var(--ease-fluid);

		&.open {
			opacity: 0.7;
			pointer-events: auto;
		}
	}
</style>
