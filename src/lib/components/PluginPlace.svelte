<script lang="ts">
	import { getGo } from '#lib/go.ts';
	import type { Place } from '../../kit.ts';

	// Una caja que es de un plugin: Vendebot hace que pinte ahí su página, o lo que tiene para un bot (`path`: lo que
	// dice la dirección tras su nombre, o qué bot). Lo que hay dentro es cosa del plugin.
	// Un plugin puede pedir más sitio para lo que pinta (Vendebot lo dice en la caja, con `vendebot-room`): `onroom`.
	let { id, place, path = '', onroom }: { id: string; place: Place; path?: string; onroom?: (wide: boolean) => void } = $props();
	const go = getGo();
	let into = $state<HTMLElement>();

	// Solo se vuelve a pintar si cambia de verdad cuál es o dónde: no cada vez que quien lo pone se repinta.
	const which = $derived(id);
	const where = $derived(place);
	const at = $derived(path);
	$effect(() => {
		const box = into;
		if (!box) return;
		// Oído antes de que pinte, que es cuando lo suele pedir.
		const asked = (event: Event) => onroom?.((event as CustomEvent<boolean>).detail === true);
		box.addEventListener('vendebot-room', asked);
		const undo = go.plugins.place(which, where, box, at);
		return () => {
			undo();
			box.removeEventListener('vendebot-room', asked);
		};
	});
</script>

<div bind:this={into} class="h-full min-h-0" data-plugin={id}></div>
