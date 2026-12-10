<script lang="ts">
	import Menu from '@lucide/svelte/icons/menu';
	import Search from '@lucide/svelte/icons/search';
	import Sun from '@lucide/svelte/icons/sun';
	import Moon from '@lucide/svelte/icons/moon';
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
	let { onmenu, title }: { onmenu: () => void; title: string } = $props();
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
		query = '';
		field?.blur();
	}
	function keys(event: KeyboardEvent) {
		if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
			event.preventDefault();
			if (found.length) at = (at + (event.key === 'ArrowDown' ? 1 : -1) + found.length) % found.length;
		} else if (event.key === 'Enter') open(found[at]);
		else if (event.key === 'Escape') {
			query = '';
			field?.blur();
		}
	}
	// Ctrl K (o ⌘K) lleva al buscador desde cualquier parte.
	function shortcut(event: KeyboardEvent) {
		if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
			event.preventDefault();
			field?.focus();
		}
	}

	const account = $derived(placing.known?.account ?? '');
</script>

<svelte:window onkeydown={shortcut} />

<header class="flex h-[var(--plus-bar)] shrink-0 items-center gap-2 px-3 md:px-5">
	<button class="icon-btn md:hidden" onclick={onmenu} aria-label="Abrir menú"><Menu class="size-5" /></button>
	<h1 class="text-[0.95rem] font-semibold md:hidden">{title}</h1>

	<div class="relative ml-auto hidden w-full max-w-sm sm:block md:ml-0">
		<label class="relative flex items-center">
			<Search class="pointer-events-none absolute left-2.5 size-4 text-muted" />
			<input
				bind:this={field}
				bind:value={query}
				class="field w-full pl-8"
				placeholder="Buscar bots, conversaciones…"
				role="combobox"
				aria-label="Buscar"
				aria-expanded={focused && found.length > 0}
				aria-controls="plus-found"
				aria-autocomplete="list"
				onkeydown={keys}
				onfocus={() => (focused = true)}
				onblur={() => setTimeout(() => (focused = false), 120)}
			/>
			<kbd class="absolute right-2 rounded border border-line px-1 text-[0.65rem] text-muted">Ctrl K</kbd>
		</label>
		{#if focused && query.trim()}
			<ul id="plus-found" class="found" role="listbox">
				{#each found as one, index (one.key)}
					<li role="option" aria-selected={index === at}>
						<!-- svelte-ignore a11y_click_events_have_key_events -->
						<!-- svelte-ignore a11y_no_static_element_interactions -->
						<div class={['row', index === at && 'on']} onmousedown={(event) => (event.preventDefault(), open(one))} onmouseenter={() => (at = index)}>
							{#if one.bot}<BotFace bot={one.bot} size={22} still />{:else}<Search class="size-4 text-muted" />{/if}
							<span class="min-w-0 flex-1 truncate">{one.label}</span>
							<span class="shrink-0 text-xs text-muted">{one.aside}</span>
						</div>
					</li>
				{:else}
					<li class="px-3 py-3 text-center text-muted">Nada coincide con «{query.trim()}».</li>
				{/each}
			</ul>
		{/if}
	</div>

	<div class="ml-auto flex items-center gap-1">
		{#if status}
			{#if status.to}
				<Link to={status.to} class="chip chip-warn mr-1 hidden sm:inline-flex">{status.text}</Link>
			{:else}
				<span class={['chip mr-1 hidden sm:inline-flex', status.good ? 'chip-ok' : 'chip-warn']}>
					{#if status.good}<span class="size-1.5 rounded-full bg-accent"></span>{/if}
					{status.text}
				</span>
			{/if}
		{/if}
		<button class="icon-btn" onclick={turn} aria-label="Cambiar tema">
			{#if dark}<Sun class="size-4" />{:else}<Moon class="size-4" />{/if}
		</button>
		{#if account}
			<a class="ml-1 grid size-8 place-items-center rounded-full bg-accent-soft text-xs font-semibold text-accent" href={go.botzcore('settings/account')} target="_blank" rel="noreferrer" title="{account} · tu cuenta en botzcore" aria-label="Tu cuenta en botzcore">
				{account[0]?.toUpperCase()}
			</a>
		{/if}
	</div>
</header>

<style>
	/* Lo encontrado, una hoja bajo el buscador. */
	.found {
		position: absolute;
		top: calc(100% + 0.25rem);
		right: 0;
		left: 0;
		z-index: 30;
		padding: 0.25rem;
		border-radius: var(--radius);
		background: var(--color-card);
		box-shadow: var(--paper-raised);
	}

	.row {
		display: flex;
		align-items: center;
		gap: 0.625rem;
		padding: 0.375rem 0.5rem;
		border-radius: calc(var(--radius) - 0.25rem);
		cursor: pointer;
	}

	.row.on {
		background: color-mix(in oklab, var(--color-ink) 6%, transparent);
	}
</style>
