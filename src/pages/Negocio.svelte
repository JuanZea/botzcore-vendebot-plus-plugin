<script lang="ts">
	import { botzcore } from '../shell/heart.svelte';
	import { at } from '../shell/route.svelte';
	import Bot from '@lucide/svelte/icons/bot';
	import CalendarClock from '@lucide/svelte/icons/calendar-clock';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import Download from '@lucide/svelte/icons/download';
	import { install } from '../shell/install.svelte';
	import { renew } from '../shell/renew.svelte';
	import Database from '@lucide/svelte/icons/database';
	import LogOut from '@lucide/svelte/icons/log-out';
	import Info from '@lucide/svelte/icons/info';
	import Megaphone from '@lucide/svelte/icons/megaphone';
	import Package from '@lucide/svelte/icons/package';
	import { signOf } from '../ui/signs';
	import Palette from '@lucide/svelte/icons/palette';
	import TrendingUp from '@lucide/svelte/icons/trending-up';
	import Users from '@lucide/svelte/icons/users';
	import { Me } from '@botzcore/ui';
	import { mine } from '../crm/account.svelte';
	import { crm } from '../crm/crm.svelte';
	import { places } from '../crm/places.svelte';
	import { brief, plural } from '../crm/said';
	import { soldNow } from '../crm/results';
	import { isOpen } from '../crm/types';
	import Face from '../ui/Face.svelte';
	import { looks, wearing } from '../ui/looks.svelte';
	import PlaceMenu from '../ui/PlaceMenu.svelte';
	import { shell } from '../ui/shell.svelte';
	import { paper } from '../ui/paper';

	// El negocio, en el teléfono: quién es, pasar a otro, y lo que no cabe en la barra de abajo.
	const here = $derived(places.here);
	const open = $derived(crm.data.deals.filter(isOpen));
	const said = $derived('owner' in here ? `De ${here.ownerName || here.owner}` : [here.principal && 'Principal', here.members.length ? plural(here.members.length + 1, 'persona', 'personas') : 'Solo tú'].filter(Boolean).join(' · '));
	const sold = $derived(soldNow(crm.data));
	const Sold = $derived(signOf[crm.trade.value]);
	const going = $derived(crm.orders.filter((one) => crm.going(one)).length);
	const asks = $derived(crm.data.bots.filter((bot) => bot.links?.some((one) => !one.inside)).length);
</script>

<div class="scroll">
	<div class="wall" {@attach paper} aria-hidden="true"></div>
	<div class="column">
		<header>
			<span class="face"><Face who="cliente" name={here.name} size={112} /></span>
			<h1><PlaceMenu look="title" /></h1>
			<p class="quiet">{said}</p>
			{#if open.length}<p class="quiet">{plural(open.length, 'venta abierta', 'ventas abiertas')} por <span class="figures">{brief(open.reduce((sum, one) => sum + one.amount, 0))}</span></p>{/if}
		</header>

		<ul class="sheet">
			<li><a href={at(`/resultados`)}><TrendingUp size={22} strokeWidth={1.75} /><span class="name">Resultados</span><span class="quiet figures">{sold ? `${brief(sold)} este mes` : ''}</span><ChevronRight size={18} strokeWidth={1.75} /></a></li>
			<li><a href={at(`/pedidos`)}><Sold size={22} strokeWidth={1.75} /><span class="name">{crm.trade.order.title}</span><span class="quiet figures">{going || ''}</span><ChevronRight size={18} strokeWidth={1.75} /></a></li>
			<li><a href={at(`/negocio/catalogo`)}><Package size={22} strokeWidth={1.75} /><span class="name">{crm.trade.catalog.title}</span><span class="quiet figures">{crm.data.products?.length || ''}</span><ChevronRight size={18} strokeWidth={1.75} /></a></li>
			<li><a href={at(`/negocio/informacion`)}><Info size={22} strokeWidth={1.75} /><span class="name">Información</span><ChevronRight size={18} strokeWidth={1.75} /></a></li>
			<li><a href={at(`/marketing`)}><Megaphone size={22} strokeWidth={1.75} /><span class="name">Marketing</span><span class="quiet figures">{crm.campaigns.filter((one) => one.phase === 'marcha').length || ''}</span><ChevronRight size={18} strokeWidth={1.75} /></a></li>
		</ul>
		<ul class="sheet">
			<li><a href={at(`/contactos`)}><Users size={22} strokeWidth={1.75} /><span class="name">Contactos</span><span class="quiet figures">{crm.people.length || ''}</span><ChevronRight size={18} strokeWidth={1.75} /></a></li>
			<li><a href={at(`/bots`)}><Bot size={22} strokeWidth={1.75} /><span class="name">Bots</span>{#if asks}<span class="late">Sesión cerrada</span>{:else}<span class="quiet figures">{crm.data.bots.length || ''}</span>{/if}<ChevronRight size={18} strokeWidth={1.75} /></a></li>
			<li><a href={at(`/bots/programadas`)}><CalendarClock size={22} strokeWidth={1.75} /><span class="name">Tareas programadas</span><span class="quiet figures">{crm.planned.length || ''}</span><ChevronRight size={18} strokeWidth={1.75} /></a></li>
		</ul>
		<ul class="sheet">
			<li><button type="button" onclick={() => (shell.settings = 'cuenta')}><Me email={mine.email} size={24} /><span class="name">Tu cuenta</span><span class="quiet cut">{mine.email}</span><ChevronRight size={18} strokeWidth={1.75} /></button></li>
			<li><button type="button" onclick={() => (shell.settings = 'aspecto')}><Palette size={22} strokeWidth={1.75} /><span class="name">Aspecto</span><span class="quiet">{looks.find((one) => one.value === wearing.worn)?.label}</span><ChevronRight size={18} strokeWidth={1.75} /></button></li>
			<li><button type="button" onclick={() => (shell.settings = 'datos')}><Database size={22} strokeWidth={1.75} /><span class="name">Datos</span><ChevronRight size={18} strokeWidth={1.75} /></button></li>
			<li><button type="button" onclick={() => (shell.settings = 'app')}><Download size={22} strokeWidth={1.75} /><span class="name">Aplicación</span><span class="quiet">{renew.newer ? 'Versión nueva' : install.inside ? renew.version : 'Instalar'}</span><ChevronRight size={18} strokeWidth={1.75} /></button></li>
			<li><a href={botzcore() ?? '/'}><LogOut size={22} strokeWidth={1.75} /><span class="name">Ir a botzcore</span><ChevronRight size={18} strokeWidth={1.75} /></a></li>
		</ul>
	</div>
</div>

<style>
	.scroll {
		position: relative;
		height: 100%;
		overflow-y: auto;
		overscroll-behavior: contain;
	}
	/* Los dibujitos de los chats, detrás de la cara; el papel los tapa donde empieza lo demás. */
	.wall {
		position: absolute;
		inset: 0 0 auto;
		height: calc(env(safe-area-inset-top) + 9rem);
	}
	.column {
		position: relative;
		max-width: 34rem;
		margin-inline: auto;
		padding: calc(env(safe-area-inset-top) + 5rem) 1rem 5rem;
	}
	header {
		display: grid;
		justify-items: center;
		margin-bottom: 1.75rem;
		text-align: center;
	}
	.face {
		border: 4px solid var(--paper);
		border-radius: 50%;
	}
	h1 {
		max-width: 100%;
		margin-top: 0.5rem;
	}
	ul {
		margin-bottom: 1.25rem;
		overflow: hidden;
	}
	li :is(a, button) {
		position: relative;
		display: flex;
		align-items: center;
		gap: 0.875rem;
		width: 100%;
		min-height: 3.5rem;
		padding-inline: 1rem;
		text-align: left;
		cursor: pointer;
		outline-offset: -2px;
		transition: background-color 180ms var(--ease-fluid);

		&:is(:hover, :active) {
			background-color: color-mix(in oklab, var(--color-ink) 5%, transparent);
		}
		&:focus-visible {
			outline: 2px solid var(--color-ink);
		}
		& > :global(svg:last-child) {
			margin-left: -0.375rem;
			color: var(--color-muted);
		}
	}
	/* La raya empieza donde las palabras. */
	li + li > ::before {
		content: '';
		position: absolute;
		inset: 0 0 auto 3.25rem;
		border-top: 1px solid var(--color-line);
	}
	.name {
		flex: 1 0 auto;
	}
	.late {
		font-size: 0.8125rem;
	}
</style>
