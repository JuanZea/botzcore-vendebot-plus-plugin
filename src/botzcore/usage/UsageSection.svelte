<script lang="ts">
	import { Columns, type ColumnSeries } from '@botzcore/ui';
	import { getGo } from '#lib/go.ts';
	import { modelOf, signedIn } from '#lib/models.svelte.ts';
	import type { Body } from '../../kit.ts';
	import type { Spent, Usage } from '../../shell/botzcore.d.ts';
	import AccountLimits from './AccountLimits.svelte';
	import { cost, count, daily, replies, tokens } from './usage.ts';

	let { connected, machine, bodies }: { connected: boolean; machine?: string; bodies?: Body[] } = $props();
	const go = getGo();
	const accounts = $derived(bodies?.filter(signedIn) ?? []);
	let usage = $state.raw<Usage>();
	let revision = $state(0);
	let problem = $state('');
	let loading = $state(false);

	$effect(() => {
		void revision;
		void machine;
		usage = undefined;
		problem = '';
		loading = connected;
		if (!connected) return;
		let active = true;
		void go.machine.usage(new Date().setHours(0, 0, 0, 0)).then(
			(got) => { if (active) usage = got; },
			(wrong) => { if (active) problem = wrong instanceof Error ? wrong.message : 'No se pudo consultar el consumo.'; }
		).finally(() => {
			if (active) loading = false;
		});
		return () => { active = false; };
	});

	const periods = [
		{ id: 'today', name: 'Hoy' },
		{ id: 'week', name: 'Últimos 7 días' },
		{ id: 'month', name: 'Últimos 30 días' },
		{ id: 'all', name: 'Desde el inicio del registro' }
	] as const;
	const series: ColumnSeries[] = [{ id: 'total', name: 'Total', color: 'var(--color-accent)' }];
	const priced = $derived((usage?.periods.month.cost ?? 0) > 0);
	const withTokens = $derived(usage !== undefined && tokens(usage.periods.month) > 0);
	const measure = $derived(priced ? (spent: Spent) => spent.cost : withTokens ? tokens : (spent: Spent) => spent.replies);
	const columns = $derived(usage ? daily(usage, measure) : []);
	const valueOf = (value: number) => priced ? cost(value) : withTokens ? `${count(value)} tokens` : replies(value);
</script>

{#snippet row(name: string, spent: Spent)}
	<li class="settings-row">
		<div class="settings-row-what">
			<p class="settings-row-name wrap-anywhere">{name}</p>
			<p class="settings-row-aside">{replies(spent.replies)}{#if tokens(spent) > 0} · {count(tokens(spent))} tokens{/if}</p>
		</div>
		{#if spent.cost > 0}<p class="text-sm font-medium tabular-nums">{cost(spent.cost)}</p>{/if}
	</li>
{/snippet}

<section class="settings-part usage">
	<header class="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
		<div>
			<h3 class="settings-heading">Consumo</h3>
			<p class="settings-description">Respuestas registradas por el motor de este negocio.</p>
		</div>
		<button type="button" class="settings-button" disabled={!connected || loading} onclick={() => revision++}>Actualizar</button>
	</header>

	{#if !connected}
		<p class="settings-note">Conecta el motor de botzcore para consultar el consumo.</p>
	{:else if problem}
		<p class="settings-note" role="alert">{problem}</p>
	{:else if loading}
		<p class="settings-note" role="status">Consultando el consumo…</p>
	{:else if usage?.periods.all.replies}
		<ul class="settings-rows" aria-label="Consumo por período">
			{#each periods as { id, name } (id)}
				{@render row(name, usage.periods[id])}
			{/each}
		</ul>
		{#if columns.length}
			<section class="breakdown">
				<h4>{priced ? 'Costo registrado' : withTokens ? 'Tokens usados' : 'Respuestas'} en los últimos 30 días</h4>
				<p class="settings-row-aside">Días con respuestas registradas</p>
				<Columns {series} {columns} label="Consumo por día con respuestas registradas" said={valueOf} tall={145} />
			</section>
		{/if}
		{#if usage.bots.length}
			<section class="breakdown">
				<h4>Por bot</h4>
				<p class="settings-row-aside">Hasta 20 bots con más consumo en los últimos 30 días</p>
				<ul class="settings-rows">
					{#each usage.bots as bot}{@render row(bot.name, bot)}{/each}
				</ul>
			</section>
		{/if}
		{#if usage.models.length}
			<section class="breakdown">
				<h4>Por modelo</h4>
				<p class="settings-row-aside">Hasta 20 modelos con más consumo en los últimos 30 días</p>
				<ul class="settings-rows">
					{#each usage.models as model (model.name)}{@render row(modelOf(model.name).name, model)}{/each}
				</ul>
			</section>
		{/if}
	{:else if usage}
		<p class="settings-note">Todavía no hay respuestas con consumo registrado.</p>
	{/if}

	{#if connected && accounts.length}
		<section class="breakdown">
			<h4>Límites por cuenta</h4>
			<p class="settings-row-aside">Abre una cuenta para consultar cuánto lleva usado.</p>
			<ul class="settings-rows">
				{#each accounts as body (body.id)}
					<li class="limit-row"><AccountLimits {body} {revision} /></li>
				{/each}
			</ul>
		</section>
	{/if}
</section>

<style>
	.usage { min-width: 0; }
	.breakdown { display: grid; min-width: 0; margin-top: 1.25rem; gap: 0.375rem; }
	h4 { font-size: 0.875rem; font-weight: 600; }
	.usage :global(.settings-row) { flex-wrap: wrap; }
	.limit-row { padding: 0.75rem; }
	.limit-row + .limit-row { border-top: 1px solid var(--color-line); }
</style>
