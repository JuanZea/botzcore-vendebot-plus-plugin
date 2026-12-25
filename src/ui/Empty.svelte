<script lang="ts">
	import { Blank, Button } from '@botzcore/ui';
	import { goto } from '$app/navigation';
	import Plus from '@lucide/svelte/icons/plus';
	import { crm } from '../crm/crm.svelte';
	import { places } from '../crm/places.svelte';
	import { shell } from './shell.svelte';
	const manned = $derived(crm.data.bots.length > 0);
	let { sales = false }: { /** Si lo que falta son ventas, en el embudo. */ sales?: boolean } = $props();
</script>

<!-- Un negocio que empieza: lo que habrá aquí, y cómo se llega a ello. -->
<div>
	{#if sales}
		<Blank title="Aún no hay ventas en el embudo">
			Crea la primera y su cliente quedará guardado como contacto.
			{#snippet actions()}<Button look="primary" icon={Plus} label="Nueva venta" onclick={() => (shell.form = {})} />{/snippet}
		</Blank>
	{:else}
		<Blank title="{places.here.name} empieza aquí">
			Añade lo que ofreces y {manned ? 'conecta un canal' : 'crea un bot'}. Después verás aquí tus tareas, {crm.trade.order.many} y chats de cada día.
			{#snippet actions()}<Button look="primary" icon={Plus} label={crm.trade.catalog.fresh} onclick={() => (shell.product = '')} />{#if manned}<Button look="bordered" label="Conectar un canal" onclick={() => void goto('/bots/navegador')} />{:else}<Button look="bordered" label="Crear un bot" onclick={() => (shell.making = 'bot')} />{/if}{/snippet}
		</Blank>
	{/if}
</div>

<style>
	div {
		display: grid;
		place-items: center;
		height: 100%;
	}
</style>
