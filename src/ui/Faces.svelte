<script lang="ts">
	import type { Room } from '../crm/types';
	import Face from './Face.svelte';

	// La cara de una conversación del equipo: la del bot, o en un grupo las de los dos primeros, una sobre otra.
	let { room, size }: { room: Room; size: number } = $props();
</script>

{#if !room.name || room.bots.length < 2}
	<Face who={room.bots.includes(room.id) ? room.id : room.bots[0]} {size} live />
{:else}
	<span class="pair" style:--size="{size}px">
		{#each room.bots.slice(0, 2) as id (id)}<Face who={id} size={size * 0.64} live />{/each}
	</span>
{/if}

<style>
	.pair {
		position: relative;
		flex: none;
		width: var(--size);
		height: var(--size);

		& > :global(*) {
			position: absolute;
			top: 0;
			left: 0;
		}
		& > :global(:last-child) {
			top: auto;
			right: 0;
			bottom: 0;
			left: auto;
		}
	}
</style>
