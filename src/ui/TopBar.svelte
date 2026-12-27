<script lang="ts">
	import { at } from '../shell/route.svelte';
	import { ThemeToggle } from '@botzcore/ui';
	import Bot from '@lucide/svelte/icons/bot';
	import CalendarClock from '@lucide/svelte/icons/calendar-clock';
	import ChevronLeft from '@lucide/svelte/icons/chevron-left';
	import Handshake from '@lucide/svelte/icons/handshake';
	import MessagePlus from '@lucide/svelte/icons/message-square-plus';
	import ImagePlus from '@lucide/svelte/icons/image-plus';
	import Megaphone from '@lucide/svelte/icons/megaphone';
	import Package from '@lucide/svelte/icons/package';
	import { signOf } from './signs';
	import Plus from '@lucide/svelte/icons/plus';
	import Search from '@lucide/svelte/icons/search';
	import Users from '@lucide/svelte/icons/users';
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { crm } from '../crm/crm.svelte';
	import { lens } from './lens';
	import type { Option } from './option';
	import Options from './Options.svelte';
	import PlaceMenu from './PlaceMenu.svelte';
	import { shell } from './shell.svelte';

	// En el teléfono, lo de arriba: el negocio, o volver a él desde lo que cuelga de su pantalla, y buscar y crear. Flota, y lo
	// que se desliza pasa por debajo.
	const path = $derived(page.url.pathname);
	const under = $derived((path !== '/pedidos' || crm.trade.funnel) && ['/resultados', '/contactos', '/bots', '/bots/programadas', '/pedidos', '/marketing', '/marketing/anuncios', '/marketing/publicaciones', '/negocio/catalogo', '/negocio/informacion'].includes(path));
	/** Lo de la pantalla en que se está va primero. */
	const near = $derived(({ '/marketing': ['campana', 'publicacion'], '/marketing/publicaciones': ['publicacion', 'campana'], '/negocio/catalogo': ['producto'], '/pedidos': ['pedido'], '/embudo': ['venta'], '/bots': ['bot', 'tarea'], '/bots/programadas': ['tarea'], '/equipo': ['grupo', 'bot'] } as Record<string, string[]>)[path] ?? ['chat']);
	const makes = $derived.by<Option[][]>(() => {
		const all: Option[] = [
			...(crm.chatting ? [{ value: 'chat', label: 'Nuevo chat', icon: MessagePlus }] : []),
			{ value: 'venta', label: 'Nueva venta', icon: Handshake },
			{ value: 'pedido', label: crm.trade.order.fresh, icon: signOf[crm.trade.value] },
			{ value: 'producto', label: crm.trade.catalog.fresh, icon: Package },
			{ value: 'campana', label: 'Nueva campaña', icon: Megaphone },
			{ value: 'publicacion', label: 'Nueva publicación', icon: ImagePlus },
			...(crm.data.bots.length ? [{ value: 'tarea', label: 'Nueva tarea programada', icon: CalendarClock }] : []),
			...(crm.data.bots.length > 1 ? [{ value: 'grupo', label: 'Nuevo grupo de bots', icon: Users }] : []),
			{ value: 'bot', label: 'Nuevo bot', icon: Bot }
		];
		return [near.flatMap((one) => all.find((other) => other.value === one) ?? []), all.filter((one) => !near.includes(one.value))].filter((one) => one.length);
	});
	async function make(what: string) {
		if (what === 'venta') shell.form = {};
		else if (what === 'pedido') shell.order = {};
		else if (what === 'campana') shell.campaigning = {};
		else if (what === 'publicacion') shell.post = {};
		else if (what === 'producto') shell.product = '';
		else if (what === 'tarea') shell.job = {};
		else if (what === 'chat') shell.making = 'chat';
		else {
			// Un grupo se crea en su pantalla, que es donde se ve después.
			if (what === 'grupo' && path !== '/equipo') await goto('/equipo');
			shell.making = what === 'bot' ? 'bot' : 'grupo';
		}
	}
</script>

{#snippet search()}<button type="button" class="round" {@attach lens} aria-label="Buscar" onclick={() => (shell.searching = true)}><Search size={21} strokeWidth={1.75} /></button>{/snippet}

<div class="top-bar">
	{#if under}
		<a class="round" {@attach lens} href={at(`/negocio`)} aria-label="Volver al negocio" onclick={(event) => shell.back(event)}><ChevronLeft size={24} strokeWidth={1.75} /></a>
	{:else if path !== '/negocio'}
		<PlaceMenu look="chip" />
	{:else}
		<!-- En su pantalla el negocio ya se ve en grande: ese lado queda para buscar. -->
		{@render search()}
	{/if}
	<span class="gap"></span>
	{#if path === '/negocio'}<span class="round" {@attach lens}><ThemeToggle /></span>{/if}
	{#if !['/negocio', '/conversaciones', '/contactos', '/pedidos', '/negocio/catalogo'].includes(path)}{@render search()}{/if}
	<Options class="round make" label="Crear" groups={makes} onact={make}>{#snippet trigger()}<Plus size={24} strokeWidth={2} />{/snippet}</Options>
</div>

<style>
	.top-bar {
		position: fixed;
		inset: 0 0 auto;
		z-index: 19;
		display: flex;
		align-items: center;
		gap: 0.5rem;
		padding: calc(env(safe-area-inset-top) + 0.625rem) 1rem 0.875rem;
		pointer-events: none;

		/* Lo que pasa por debajo se desvanece en el papel, sin una raya que lo corte. */
		&::before {
			content: '';
			position: absolute;
			inset: 0;
			z-index: -1;
			background: linear-gradient(var(--paper), color-mix(in oklab, var(--paper) 60%, transparent) 55%, transparent);
		}
		& > :global(*) {
			pointer-events: auto;
		}
	}
	.gap {
		flex: 1;
		pointer-events: none;
	}
</style>
