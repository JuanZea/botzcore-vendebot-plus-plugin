<script lang="ts">
	import { Blank, Button } from '@botzcore/ui';
	import { places } from '../crm/places.svelte';
	import { botzcore, heart } from '../shell/heart.svelte';
	import { shell } from './shell.svelte';

	// Mientras no se puede entrar: qué falta, y cómo seguir.
	let { trouble, onagain }: { trouble?: string; onagain: () => void } = $props();
	const now = $derived(trouble ? 'mal' : heart.standing);
	// Lo que tarda un instante no se anuncia.
	let slow = $state(false);
	$effect(() => {
		void now;
		slow = false;
		const timer = setTimeout(() => (slow = true), 700);
		return () => clearTimeout(timer);
	});
</script>

<div class="gate">
	{#if now === 'mal'}
		<Blank title="No se pudo abrir tu negocio">{trouble}{#snippet actions()}<Button look="primary" label="Volver a intentar" onclick={onagain} />{/snippet}</Blank>
	{:else if now === 'out'}
		<Blank title="Entra con tu cuenta">Vendebot Plus usa tu cuenta y tus bots de botzcore.{#snippet actions()}<Button look="primary" label="Entrar" href="{botzcore() ?? '/'}login?to=vendebot" />{/snippet}</Blank>
	{:else if now === 'unasked'}
		<Blank title="Conecta con tus bots">Tus bots viven en este equipo. El navegador te va a preguntar si esta página puede hablar con él: dile que sí.{#snippet actions()}<Button look="primary" label="Conectar" onclick={() => void heart.allow()} />{/snippet}</Blank>
	{:else if now === 'away'}
		<Blank title="El motor de botzcore no contesta">Es el que guarda tu negocio y mueve a tus bots. Revisa que el equipo donde está instalado esté encendido y con botzcore abierto.{#snippet actions()}<Button look="primary" label="Volver a intentar" onclick={() => void heart.allow()} />{/snippet}</Blank>
	{:else if places.entering}
		<p class="quiet" role="status">Pasando a {places.entering}…</p>
	{:else if slow}
		<p class="quiet" role="status">Abriendo tu negocio…</p>
	{/if}
	<!-- En el teléfono no hay barra: se sale por aquí. -->
	{#if shell.phone.current && slow}<p><a href={botzcore() ?? '/'}>Ir a botzcore</a></p>{/if}
</div>

<style>
	.gate {
		display: grid;
		place-items: center;
		place-content: center;
		gap: 1rem;
		height: 100%;
		padding: 1.5rem;
	}
	a {
		text-decoration: underline;
		text-underline-offset: 0.2em;
	}
</style>
