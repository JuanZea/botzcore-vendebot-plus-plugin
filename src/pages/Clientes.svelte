<script lang="ts">
	import ArrowLeft from '@lucide/svelte/icons/arrow-left';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import Search from '@lucide/svelte/icons/search';
	import { tick } from 'svelte';
	import Customer from '#lib/components/Customer.svelte';
	import CustomerDetails from '#lib/components/CustomerDetails.svelte';
	import Link from '#lib/components/Link.svelte';
	import Reach from '#lib/components/Reach.svelte';
	import Via from '#lib/components/Via.svelte';
	import { customersOf, matchesCustomer } from '#lib/customers.ts';
	import { getSeeing, when } from '#lib/seen.svelte.ts';

	const seeing = getSeeing();
	const customers = $derived(customersOf(seeing.seen.talks, seeing.seen.bots));
	const channels = $derived([...new Map(customers.map(({ via }) => [via.plugin, via.label])).entries()].sort((a, b) => a[1].localeCompare(b[1], 'es')));

	let query = $state('');
	let channel = $state('');
	let status = $state('');
	let selected = $state<string>();
	let search = $state<HTMLInputElement>();
	let heading = $state<HTMLHeadingElement>();
	let opener: HTMLButtonElement | undefined;
	const activeChannel = $derived(channels.some(([id]) => id === channel) ? channel : '');
	const filtered = $derived(customers.filter((one) => (!activeChannel || one.via.plugin === activeChannel) && (status !== 'waiting' || one.waiting) && (status !== 'pending' || one.pending) && matchesCustomer(one, query)));
	const current = $derived(customers.find(({ key }) => key === selected));

	async function pick(key: string, button: HTMLButtonElement) {
		opener = button;
		selected = key;
		await tick();
		heading?.focus();
	}

	async function close() {
		selected = undefined;
		await tick();
		// Si la lista cambió mientras se veía la ficha, el buscador sigue siendo un punto de regreso.
		(opener?.isConnected ? opener : search)?.focus();
	}

	function clear() {
		query = '';
		channel = '';
		status = '';
		search?.focus();
	}
</script>

{#if seeing.seen.standing !== 'open'}
	<div class="mx-auto max-w-6xl p-4 md:p-6"><Reach standing={seeing.seen.standing} /></div>
{:else if !customers.length}
	<div class="empty">
		{#if seeing.seen.talksLoading}
			<p role="status">Cargando clientes…</p>
		{:else if seeing.seen.talksUnavailable}
			<p role="status">No se pudieron cargar todas las conversaciones.</p>
		{:else}
			<h2 class="text-lg font-semibold text-ink">Aún no hay clientes</h2>
			<p>Enciende un canal en Integraciones. Cuando alguien te escriba por ahí, lo verás aquí.</p>
			<Link to="integraciones" class="btn btn-primary mt-2">Ir a Integraciones</Link>
		{/if}
	</div>
{:else}
	<div class="customers" class:opened={!!current}>
		<section class="list-pane" aria-label="Lista de clientes">
			<div class="filters">
				<label class="find">
					<Search class="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted" />
					<input type="search" class="field w-full" aria-label="Buscar clientes" placeholder="Buscar clientes" bind:value={query} bind:this={search} />
				</label>
				<label class="filter">
					<span>Canal</span>
					<select class="field" bind:value={() => activeChannel, (value) => (channel = value)}>
						<option value="">Todos</option>
						{#each channels as [id, label] (id)}<option value={id}>{label}</option>{/each}
					</select>
				</label>
				<label class="filter">
					<span>Estado</span>
					<select class="field" bind:value={status}>
						<option value="">Todos</option>
						<option value="waiting">Esperando respuesta</option>
						<option value="pending">Por aprobar</option>
					</select>
				</label>
			</div>

			{#if !seeing.seen.talksLoading && seeing.seen.talksUnavailable}
				<p class="px-3 py-2 text-sm text-muted" role="status">Faltan conversaciones por cargar.</p>
			{/if}
			<ul aria-label="Clientes">
				{#each filtered as one (one.key)}
					{@const botNames = one.bots.map(({ name }) => name).join(', ')}
					<li>
						<button type="button" class="customer-row" aria-current={current?.key === one.key ? 'true' : undefined} onclick={(event) => void pick(one.key, event.currentTarget)}>
							<Customer via={one.via} size={40} />
							<span class="row-body">
								<span class="row-top">
									<span class="truncate font-semibold" title={one.via.name}>{one.via.name}</span>
									<time datetime={new Date(one.last.at).toISOString()}>{when(one.last.at)}</time>
								</span>
								<span class="row-meta"><Via via={one.via} />{#if one.via.handle}<span class="truncate" title={one.via.handle}>· {one.via.handle}</span>{/if}</span>
								<span class="preview" title={one.last.text}>{one.last.text}</span>
								<span class="row-meta footer">
									<span class="truncate" title={botNames}>{one.bots.length === 1 ? 'Atiende' : 'Atienden'} {botNames}</span>
									{#if one.pending}<span class="chip chip-warn">Por aprobar</span>{/if}
								</span>
							</span>
							<ChevronRight class="size-4 shrink-0 text-muted" />
						</button>
					</li>
				{/each}
			</ul>
			{#if !filtered.length}
				<div class="empty">
					<p role="status">No hay clientes que coincidan con estos filtros.</p>
					<button type="button" class="btn" onclick={clear}>Limpiar filtros</button>
				</div>
			{/if}
		</section>
		<section class="details" aria-label="Ficha del cliente">
			{#if current}
				<button type="button" class="btn btn-ghost back" onclick={() => void close()}><ArrowLeft class="size-4" /> Volver a clientes</button>
				{#key current.key}<CustomerDetails customer={current} bind:heading />{/key}
			{:else}
				<p class="empty">Elige un cliente para ver su ficha.</p>
			{/if}
		</section>
	</div>
{/if}

<style>
	.customers {
		display: grid;
		grid-template: minmax(0, 1fr) / minmax(0, 1fr);
		height: 100%;
		padding: 0 0.75rem 0.75rem;
	}

	.list-pane, .details {
		min-width: 0;
		overflow-y: auto;
		overscroll-behavior-y: contain;
	}

	.details {
		display: none;
		padding: 0.75rem;
	}

	.opened .list-pane { display: none; }
	.opened .details { display: block; }
	.back { margin-bottom: 1rem; }

	.filters {
		display: grid;
		grid-template-columns: minmax(0, 2fr) minmax(0, 3fr);
		gap: 0.625rem;
		align-items: end;
		padding: 0.75rem;
		border-bottom: 1px solid var(--color-line);
	}

	.find {
		position: relative;
		grid-column: 1 / -1;
	}

	.find input { padding-inline-start: 2.125rem; }

	.filter {
		display: grid;
		gap: 0.25rem;
		min-width: 0;
		color: var(--color-muted);
		font-size: 0.8125rem;
	}

	.filter select {
		width: 100%;
		min-width: 0;
		color: var(--color-ink);
	}

	.customer-row {
		display: flex;
		align-items: center;
		gap: 0.75rem;
		width: 100%;
		padding: 0.75rem;
		border-bottom: 1px solid var(--color-line);
		text-align: left;
		cursor: pointer;
	}

	.customer-row:hover { background: color-mix(in oklab, var(--color-ink) 4%, transparent); }
	.customer-row[aria-current] { background: color-mix(in oklab, var(--color-ink) 8%, transparent); }
	.customer-row:focus-visible { outline-offset: -2px; }

	.row-body {
		display: grid;
		flex: 1;
		gap: 0.25rem;
		min-width: 0;
	}

	.row-top, .row-meta {
		display: flex;
		align-items: center;
		gap: 0.5rem;
		min-width: 0;
	}

	.row-top, .footer { justify-content: space-between; }

	.row-meta, time {
		color: var(--color-muted);
		font-size: 0.75rem;
	}

	time { flex: none; }
	.footer .chip { flex: none; }

	.preview {
		overflow: hidden;
		display: -webkit-box;
		-webkit-box-orient: vertical;
		-webkit-line-clamp: 2;
		line-clamp: 2;
		overflow-wrap: anywhere;
	}

	.empty {
		display: grid;
		justify-items: center;
		gap: 0.5rem;
		margin-inline: auto;
		max-width: 34rem;
		padding: 3rem 1rem;
		color: var(--color-muted);
		text-align: center;
	}

	@media (width >= 64rem) {
		.customers { grid-template-columns: minmax(19rem, 26rem) minmax(0, 1fr); }
		.opened .list-pane { display: block; }
		.details {
			display: block;
			border-inline-start: 1px solid var(--color-line);
			padding-inline: clamp(1rem, 3vw, 2.5rem);
		}
		.back { display: none; }
	}
</style>
