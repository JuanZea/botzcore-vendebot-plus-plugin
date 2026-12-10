<script lang="ts">
	import { DataView, type DataSign } from '@botzcore/ui';
	import { getGo } from '#lib/go.ts';
	import type { Data } from '../../kit.ts';
	import Mark from './Mark.svelte';
	import System from './System.svelte';

	// Dónde se guardan los datos de la persona y sus copias, como en los ajustes de botzcore: la misma vista, de
	// @botzcore/ui (DataView), con lo que Vendebot cuenta de ellos (kit.data). Aquí se hacen copias, se restauran, se
	// quitan y se borran los datos; mudarlos se hace en botzcore, y cada sitio adonde podrían ir lo dice.
	let { shown }: { shown: boolean } = $props();
	const go = getGo();

	let data = $state.raw<Data>();
	// Preguntado mientras se mira, y dejado de seguir al irse.
	$effect(() => {
		if (shown) return go.data.watch((now) => (data = now));
	});

	const moved = async () => 'Mudar tus datos se hace desde botzcore, en Ajustes → Datos.';
</script>

{#snippet sign(of: DataSign, size: number)}
	{#if of.plugin}<Mark plugin={of.plugin} {size} />{:else}<System os={of.os} {size} />{/if}
{/snippet}

{#if data}
	<DataView
		keeper={data.keeper}
		missing={data.missing}
		others={data.others}
		parts={data.parts}
		hinders={data.hinders}
		told={data.told}
		shelves={data.shelves}
		empty={data.empty}
		copyable={data.copyable}
		unclearable={data.unclearable}
		{sign}
		onmove={moved}
		onplace={moved}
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
		<p class="settings-note">Preguntando a botzcore por tus datos…</p>
	</section>
{/if}
