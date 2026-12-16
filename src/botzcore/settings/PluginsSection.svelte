<script lang="ts">
	import { PluginsView, type PluginOpened, type PluginShown } from '@botzcore/ui';
	import { getGo } from '#lib/go.ts';
	import PluginPlace from '#lib/components/PluginPlace.svelte';
	import { getPlacing } from '#lib/places.svelte.ts';
	import { getPlugging } from '#lib/plugged.svelte.ts';
	import type { Door } from '../../kit.ts';

	// Los plugins de Vendebot, en los ajustes, como los enseña toda app de botzcore (PluginsView, de @botzcore/ui): los
	// mismos que en Integraciones, que es su página. Los lista y los guarda botzcore, y lo que cada uno pinta en su caja
	// abierta es suyo.
	const go = getGo();
	const plugging = getPlugging();
	// Cada negocio tiene sus plugins, y los cambia su dueño: quien está de invitado los usa como estén.
	const placing = getPlacing();

	let door = $state.raw<Door>();
	$effect(() => go.door.watch((now) => (door = now)));

	const shown = $derived<PluginShown[]>(plugging.list.map(({ places, ...plugin }) => ({ ...plugin, ui: places.includes('page') })));
	const guest = $derived(placing.owned ? undefined : `Los plugins de «${placing.name}» los añade y los enciende quien creó el negocio.`);
	/** Lo hace, salvo de invitado: entonces dice por qué no. */
	const owned = async (doing: () => Promise<void>) => {
		if (guest) throw new Error(guest);
		await doing();
	};

	let opened = $state<PluginOpened>();
</script>

{#snippet page(one: PluginShown, path: string)}
	<div class="placed"><PluginPlace id={one.id} place="page" {path} /></div>
{/snippet}

<PluginsView
	plugins={shown}
	app="Vendebot"
	turn={(id, on) => owned(() => go.plugins.turn(id, on))}
	add={(link) => owned(() => go.plugins.add(link))}
	remove={(id) => owned(() => go.plugins.remove(id))}
	held={() => guest}
	iconOf={(id) => door?.client.iconOf(id, door.lines) ?? Promise.resolve(undefined)}
	bind:opened
	{page}
/>
