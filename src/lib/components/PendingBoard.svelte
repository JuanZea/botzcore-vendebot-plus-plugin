<script lang="ts">
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import CircleCheck from '@lucide/svelte/icons/circle-check';
	import Clock from '@lucide/svelte/icons/clock-3';
	import Search from '@lucide/svelte/icons/search';
	import Customer from './Customer.svelte';
	import PendingScore from './PendingScore.svelte';
	import PendingSettings from './PendingSettings.svelte';
	import { noted } from '#lib/said.ts';
	import { getSeeing, when } from '#lib/seen.svelte.ts';
	import type { byCustomer, Pending, PendingRules } from '#lib/pending.ts';

	let { groups, rules = $bindable(), history = $bindable(), onpick }: {
		groups: ReturnType<typeof byCustomer>;
		rules: PendingRules;
		history: boolean;
		onpick: (item: Pending, button: HTMLButtonElement) => void;
	} = $props();

	const seeing = getSeeing();
	let query = $state('');
	let oldest = $state(false);
	const normalize = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
	const words = $derived(normalize(query.trim()));
	const matches = (item: Pending) => {
		const via = item.talk.via!;
		return normalize([via.name, via.handle, via.label, seeing.bot(item.talk.bot)?.name, item.text, item.customer].join(' ')).includes(words);
	};
	const shown = $derived.by(() => {
		const filtered = groups.filter((group) => !words || group.cases.some(matches));
		if (oldest && !history) filtered.sort((a, b) => a.first.at - b.first.at);
		return filtered;
	});
	const elapsed = (minutes: number) => minutes < 1 ? 'Ahora' : minutes < 60 ? `${minutes} min` :
		minutes < 1440 ? `${Math.floor(minutes / 60)} h ${minutes % 60} min` : `${Math.floor(minutes / 1440)} d ${Math.floor(minutes / 60) % 24} h`;
</script>

<div class="flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-line pb-3">
	<div class="flex gap-4">
		{#each [false, true] as done}
			<button class={['min-h-[44px] cursor-pointer border-b-2 font-medium', history === done ? 'border-ink' : 'border-transparent text-muted hover:text-ink']}
				aria-pressed={history === done} onclick={() => (history = done)}>
				{done ? 'Resueltos' : 'Por resolver'} <span class="ml-1 tabular-nums">{done ? seeing.requests.length - seeing.pending.length : seeing.pending.length}</span>
			</button>
		{/each}
	</div>
	<label class="relative min-w-0 flex-1 basis-48 sm:ml-auto sm:max-w-sm">
		<Search class="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted" />
		<input type="search" class="field w-full pl-8" placeholder="Buscar pendientes" aria-label="Buscar pendientes" bind:value={query} />
	</label>
	<PendingSettings bind:rules />
</div>

{#if shown.length}
	<div class="my-3 flex flex-wrap items-center justify-between gap-2 text-sm">
		<p class="text-muted">{shown.length} {shown.length === 1 ? 'cliente' : 'clientes'}</p>
		{#if !history}
			<select class="field" aria-label="Orden de los pendientes" bind:value={oldest}>
				<option value={false}>Mayor prioridad</option>
				<option value={true}>Mayor espera</option>
			</select>
		{/if}
	</div>
	<ul class="customers grid gap-3">
		{#each shown as { key, cases, first, score, minutes, multiple } (key)}
			{@const focus = (words && cases.find(matches)) || first}
			{@const via = focus.talk.via!}
			{@const draft = cases.some((item) => item.draft)}
			<li class="min-w-0">
				<button class="card case flex h-full w-full cursor-pointer flex-col gap-3 p-4 text-left"
					onclick={(event) => onpick(focus, event.currentTarget)}>
					<span class="flex w-full items-center gap-3">
						<Customer {via} size={36} />
						<span class="min-w-0 flex-1">
							<span class="block truncate font-semibold">{via.name}</span>
							<span class="block truncate text-sm text-muted">{via.label} · {seeing.bot(focus.talk.bot)?.name ?? 'Bot'}</span>
						</span>
						{#if !history}
							<PendingScore {score} {rules} />
						{:else}
							<CircleCheck class="size-5 shrink-0 text-accent" />
						{/if}
					</span>
					<span class="w-full flex-1">
						<span class="line-clamp-2 wrap-anywhere">{noted(focus.text).title}</span>
					</span>
					<span class="flex w-full flex-wrap items-center gap-2 text-sm text-muted">
						{#if multiple && !history}
							<span class="chip chip-warn">{cases.length} acumulados</span>
						{:else}
							<span>{cases.length} {history ? (cases.length === 1 ? 'resuelto' : 'resueltos') : (cases.length === 1 ? 'pendiente' : 'pendientes')}</span>
						{/if}
						{#if draft && !history}<span class="chip chip-ok">Por enviar</span>{/if}
						<span class="ml-auto flex items-center gap-1 tabular-nums">
							<Clock class="size-3.5" />{first.closed ? when(first.closed) : elapsed(minutes)}
						</span>
						<ChevronRight class="size-4" />
					</span>
				</button>
			</li>
		{/each}
	</ul>
{:else}
	<div class="mx-auto flex max-w-sm flex-col items-center gap-2 py-16 text-center">
		{#if words}<Search class="size-7 text-muted" />{:else}<CircleCheck class="size-8 text-muted" />{/if}
		<h2 class="font-semibold">{words ? 'No hay coincidencias' : history ? 'Aún no hay casos resueltos' : 'Todo al día'}</h2>
		{#if words}
			<button class="btn" onclick={() => (query = '')}>Limpiar búsqueda</button>
		{:else}
			<p class="text-muted">{history ? 'Aquí podrás consultar los casos que cierre tu equipo.' : 'Cuando un bot necesite ayuda, verás aquí los pendientes de cada cliente.'}</p>
		{/if}
	</div>
{/if}

<style>
	.customers { grid-template-columns: repeat(auto-fill, minmax(min(100%, 20rem), 1fr)); }
	.case { transition: box-shadow 150ms var(--ease-fluid); }
	.case:hover, .case:focus-visible { box-shadow: var(--paper-raised); }
</style>
