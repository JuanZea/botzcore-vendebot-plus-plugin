<script lang="ts">
	import { DataCopies, FeatureCard, Row, Skeleton, SystemMark, type DataSign } from '@botzcore/ui';
	import Monitor from '@lucide/svelte/icons/monitor';
	import { getGo } from '#lib/go.ts';
	import { getPlacing } from '#lib/places.svelte.ts';
	import type { Data, DataCard } from '../../kit.ts';
	import Mark from './Mark.svelte';

	// Dónde se guardan los datos de la persona y sus copias, como en los ajustes de botzcore, con las mismas piezas de
	// @botzcore/ui: cada sitio en su tarjeta (FeatureCard), a dónde podrían ir (Row) y sus copias (DataCopies), con lo
	// que Vendebot cuenta de ellos (kit.data). Aquí se hacen copias, se restauran, se quitan y se borran los datos;
	// mudarlos se hace en botzcore, y cada sitio adonde podrían ir lo dice.
	let { shown }: { shown: boolean } = $props();
	const go = getGo();
	const placing = getPlacing();

	let data = $state.raw<Data>();
	// Preguntado mientras se mira, y dejado de seguir al irse.
	$effect(() => {
		if (shown) return go.data.watch((now) => (data = now));
	});
</script>

{#snippet sign(of: DataSign, size: number)}
	{#if of.plugin}<Mark plugin={of.plugin} {size} />{:else}<SystemMark os={of.os} {size} />{/if}
{/snippet}

{#snippet card(keeper: DataCard)}
	<FeatureCard name={keeper.name} tag={keeper.here ? { label: 'Este equipo', icon: Monitor, tone: 'warning' } : undefined} state={keeper.state} stats={keeper.stats} facts={keeper.facts}>
		{#snippet backdrop()}{@render sign(keeper.sign, keeper.sign.plugin ? 150 : 170)}{/snippet}
	</FeatureCard>
{/snippet}

{#if data}
	<section class="settings-part">
		<h3 class="settings-heading">Dónde se guardan</h3>
		<p class="settings-description">Los datos de «{placing.name}»: sus bots, lo que se les dijo y lo que guarda cada app. Mudarlos se hace desde botzcore.</p>
		{#if data.keeper}
			{@render card(data.keeper)}
		{:else if data.missing}
			<p class="settings-note">{data.missing}</p>
		{/if}
		{#each data.parts as part (part.id)}
			<p class="label">{part.id}</p>
			{@render card(part.keeper)}
		{/each}
		{#if data.others.length}
			<p class="label">Pueden ir a</p>
			<ul class="settings-rows">
				{#each data.others as one (one.id)}
					<Row name={one.name}>
						{#snippet face()}{@render sign(one.sign, 16)}{/snippet}
						{#snippet aside()}{one.hinders ?? [one.on ? 'En línea' : 'Apagada', one.system].filter(Boolean).join(' · ')}{/snippet}
					</Row>
				{/each}
			</ul>
		{/if}
		{#if data.told && data.hinders}<p class="settings-note">{data.hinders}</p>{/if}
	</section>
	<DataCopies
		subject={placing.name}
		shelves={data.shelves}
		empty={data.empty}
		copyable={data.copyable}
		unclearable={data.unclearable}
		oncopy={() => go.data.copy()}
		onrestore={(shelf, name) => go.data.restore(shelf, name)}
		onremove={(shelf, name) => go.data.uncopy(shelf, name)}
		onreveal={(shelf) => go.data.reveal(shelf)}
		onkeep={() => {}}
		onclear={() => go.data.clear()}
	/>
{:else}
	<section class="settings-part">
		<h3 class="settings-heading">Dónde se guardan</h3>
		<Skeleton width="100%" height="7rem" />
	</section>
{/if}

<style>
	.label {
		margin: 1.25rem 0 0.5rem;
		color: var(--color-muted);
		font-size: 0.75rem;
		font-weight: 500;
	}
</style>
