<script lang="ts">
	import Menu from '@lucide/svelte/icons/menu';
	import Search from '@lucide/svelte/icons/search';
	import Sun from '@lucide/svelte/icons/sun';
	import Moon from '@lucide/svelte/icons/moon';
	import X from '@lucide/svelte/icons/x';
	import { tick } from 'svelte';
	import BotFace from './BotFace.svelte';
	import Link from './Link.svelte';
	import { getGo } from '#lib/go.ts';
	import { allItems } from '#lib/nav.ts';
	import { getPlacing } from '#lib/places.svelte.ts';
	import { getPlugging } from '#lib/plugged.svelte.ts';
	import { getReady } from '#lib/ready.svelte.ts';
	import { getSeeing, when, lastAt } from '#lib/seen.svelte.ts';
	import type { Bot } from '../../kit.ts';

	// La barra de arriba: buscar e ir (secciones, bots, lo dicho en las conversaciones), si los bots pueden responder
	// ahora, el tema, y de quién es la cuenta. Todo lo que dice es de verdad.
	let { onmenu, menuOpen, menuButton = $bindable(), title }: {
		onmenu: () => void;
		menuOpen: boolean;
		menuButton?: HTMLButtonElement;
		title: string;
	} = $props();
	const go = getGo();
	const seeing = getSeeing();
	const placing = getPlacing();
	const plugging = getPlugging();
	const ready = getReady();

	// El tema es el de botzcore, el mismo en todas sus apps: Vendebot lo lleva, y aquí solo se pide cambiarlo.
	let dark = $state(go.theme.worn() === 'dark');
	function turn(event: MouseEvent) {
		dark = !dark;
		go.theme.wear(dark ? 'dark' : 'light', event.currentTarget as Element);
	}

	// Si los bots pueden responder ahora: lo que más importa saber, y dónde se arregla si no.
	const status = $derived.by((): { text: string; good: boolean; to?: string } | undefined => {
		const standing = seeing.seen.standing;
		if (standing === 'starting' || standing === 'reaching') return undefined;
		if (standing === 'out') return { text: 'Sin entrar', good: false };
		if (standing !== 'open') return { text: 'Sin conexión con tu motor', good: false, to: 'ajustes' };
		if (ready.answers === undefined) return undefined;
		return ready.answers ? { text: 'Listo para responder', good: true } : { text: 'Falta conectar Claude', good: false, to: 'ajustes/proveedores' };
	});

	// Buscar: lo que coincide con lo escrito, y a dónde lleva.
	type Found = { key: string; to: string; label: string; aside: string; bot?: Bot };
	let query = $state('');
	let field = $state<HTMLInputElement>();
	let focused = $state(false);
	let searching = $state(false);
	let searchButton = $state<HTMLButtonElement>();
	let at = $state(0);
	const found = $derived.by((): Found[] => {
		const words = query.trim().toLowerCase();
		if (!words) return [];
		const has = (text: string) => text.toLowerCase().includes(words);
		const sections = [...allItems.filter((item) => !item.soon || plugging.paged(item.path)), ...plugging.at('page').filter((one) => !allItems.some((item) => item.path === one.id)).map((one) => ({ path: one.id, label: one.name }))]
			.filter((item) => has(item.label))
			.map((item) => ({ key: `s-${item.path}`, to: item.path, label: item.label, aside: 'Sección' }));
		const bots = seeing.seen.bots.filter((bot) => has(bot.name)).map((bot) => ({ key: `b-${bot.id}`, to: `bots/${bot.id}`, label: bot.name, aside: 'Bot', bot }));
		const talks = seeing.seen.talks.flatMap((talk) => {
			const said = talk.spoken.findLast((one) => has(one.text));
			const bot = said && seeing.bot(talk.bot);
			return said && bot ? [{ key: `t-${talk.bot}-${talk.session}`, to: `bots/${talk.bot}/c/${talk.session}`, label: said.text, aside: `${bot.name} · ${when(lastAt(talk))}`, bot }] : [];
		});
		return [...sections, ...bots, ...talks].slice(0, 8);
	});
	$effect(() => {
		void found.length;
		at = 0;
	});

	function open(one: Found | undefined) {
		if (!one) return;
		go.open(one.to);
		closeSearch();
	}
	function closeSearch() {
		query = '';
		focused = false;
		field?.blur();
		if (searching) {
			searching = false;
			searchButton?.focus();
		}
	}
	async function showSearch() {
		searching = true;
		await tick();
		field?.focus();
	}
	function keys(event: KeyboardEvent) {
		if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
			event.preventDefault();
			if (found.length) at = (at + (event.key === 'ArrowDown' ? 1 : -1) + found.length) % found.length;
		} else if (event.key === 'Enter') open(found[at]);
		else if (event.key === 'Escape') closeSearch();
	}
	// Ctrl K (o ⌘K) lleva al buscador desde cualquier parte.
	function shortcut(event: KeyboardEvent) {
		if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
			event.preventDefault();
			void showSearch();
		}
	}

	const account = $derived(placing.known?.account ?? '');
</script>

<svelte:window onkeydown={shortcut} />

<header class="flex min-h-[var(--plus-bar)] shrink-0 flex-wrap items-center gap-x-1 px-2 lg:gap-2 lg:px-5">
	<button class="icon-btn lg:hidden" bind:this={menuButton} onclick={onmenu} aria-label="Abrir menú" aria-expanded={menuOpen} aria-controls={menuOpen ? 'plus-menu' : undefined}><Menu class="size-5" /></button>
	<h1 class="min-w-0 flex-1 truncate text-[0.95rem] font-semibold lg:hidden" {title}>{title}</h1>

	<div id="plus-search" class={['relative order-last min-w-0 basis-full pb-2 lg:order-none lg:block lg:max-w-sm lg:flex-1 lg:pb-0', !searching && 'hidden']}>
		<label class="relative flex items-center">
			<Search class="pointer-events-none absolute left-2.5 size-4 text-muted" />
			<input
				bind:this={field}
				bind:value={query}
				class="field w-full pl-8 lg:pr-14"
				placeholder="Buscar bots, conversaciones…"
				role="combobox"
				aria-label="Buscar"
				aria-expanded={focused && found.length > 0}
				aria-controls="plus-found"
				aria-autocomplete="list"
				onkeydown={keys}
				onfocus={() => (focused = true)}
				onblur={() => (focused = false)}
			/>
			<kbd class="pointer-events-none absolute right-2 hidden rounded border border-line px-1 text-[0.65rem] text-muted lg:block">Ctrl K</kbd>
		</label>
		{#if focused && query.trim()}
			<ul id="plus-found" class="found" role="listbox">
				{#each found as one, index (one.key)}
					<li role="option" aria-selected={index === at}>
						<button type="button" tabindex="-1" class={['row', index === at && 'on']} onpointerdown={(event) => event.preventDefault()} onclick={() => open(one)} onmouseenter={() => (at = index)}>
							{#if one.bot}<BotFace bot={one.bot} size={22} still />{:else}<Search class="size-4 text-muted" />{/if}
							<span class="min-w-0 flex-1 truncate">{one.label}</span>
							<span class="max-w-[40%] shrink-0 truncate text-xs text-muted">{one.aside}</span>
						</button>
					</li>
				{:else}
					<li class="wrap-anywhere px-3 py-3 text-center text-muted">Nada coincide con «{query.trim()}».</li>
				{/each}
			</ul>
		{/if}
	</div>

	<div class="ml-auto flex shrink-0 items-center lg:gap-1">
		<button class="icon-btn lg:hidden" bind:this={searchButton} onclick={() => (searching ? closeSearch() : void showSearch())} aria-label={searching ? 'Cerrar búsqueda' : 'Buscar'} aria-expanded={searching} aria-controls="plus-search">
			{#if searching}<X class="size-5" />{:else}<Search class="size-5" />{/if}
		</button>
		{#if status}
			{#if status.to}
				<Link to={status.to} class="chip chip-warn mr-1 hidden lg:inline-flex">{status.text}</Link>
			{:else}
				<span class={['chip mr-1 hidden lg:inline-flex', status.good ? 'chip-ok' : 'chip-warn']}>
					{#if status.good}<span class="size-1.5 rounded-full bg-accent"></span>{/if}
					{status.text}
				</span>
			{/if}
		{/if}
		<button class="icon-btn" onclick={turn} aria-label="Cambiar tema">
			{#if dark}<Sun class="size-4" />{:else}<Moon class="size-4" />{/if}
		</button>
		{#if account}
			<a class="grid size-[44px] place-items-center rounded-full lg:ml-1 lg:size-8" href={go.botzcore('settings/account')} target="_blank" rel="noreferrer" title="{account} · tu cuenta en botzcore" aria-label="Tu cuenta en botzcore">
				<span class="grid size-8 place-items-center rounded-full bg-accent-soft text-xs font-semibold text-accent">{account[0]?.toUpperCase()}</span>
			</a>
		{/if}
	</div>
</header>

<style>
	/* Lo encontrado, una hoja bajo el buscador. */
	.found {
		position: absolute;
		top: 100%;
		right: 0;
		left: 0;
		z-index: 30;
		max-height: min(22rem, 50dvh);
		overflow-y: auto;
		overscroll-behavior: contain;
		padding: 0.25rem;
		border-radius: var(--radius);
		background: var(--color-card);
		box-shadow: var(--paper-raised);
	}

	.row {
		display: flex;
		width: 100%;
		align-items: center;
		gap: 0.625rem;
		padding: 0.375rem 0.5rem;
		border-radius: calc(var(--radius) - 0.25rem);
		text-align: left;
		cursor: pointer;
	}

	.row.on {
		background: color-mix(in oklab, var(--color-ink) 6%, transparent);
	}

	@media (width < 64rem) {
		.row {
			min-height: 44px;
		}
	}
</style>
