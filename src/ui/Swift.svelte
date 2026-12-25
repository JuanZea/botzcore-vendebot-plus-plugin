<script lang="ts">
	import { Button, ConfirmButton } from '@botzcore/ui';
	import Off from '@lucide/svelte/icons/power-off';
	import Zap from '@lucide/svelte/icons/zap';
	import { crm } from '../crm/crm.svelte';
	import { quick } from '../crm/quick.svelte';
	import type { Link } from '../crm/types';
	import { shell } from './shell.svelte';

	// El modo rápido de WhatsApp de un bot: si está encendido, y cómo. Se enciende en Join.svelte.
	let { bot, link }: { bot: string; link?: Link } = $props();
	const on = $derived(!!link?.quick?.on);
	const join = () => (shell.joining = bot);
	function stop() {
		const seat = $state.snapshot(crm.data.seat);
		crm.unhasten('WhatsApp');
		if (seat) void quick.ask(seat, 'close').catch(() => undefined);
	}
</script>

<section aria-label="Modo rápido">
	<h2><Zap size={15} strokeWidth={1.75} />Modo rápido{#if on}<span class="on">Encendido</span>{/if}</h2>
	{#if on}
		<p class="settings-description">WhatsApp se lee y se envía en segundos, y {crm.nameOf(bot)} solo piensa las respuestas. Es una sola sesión para todos los bots del negocio.</p>
		{#if link?.trouble}<p class="wrong" role="status">{link.trouble}.</p><Button size="small" look="bordered" label="Escanear el código" onclick={join} />{/if}
		<ConfirmButton size="small" icon={Off} label="Apagar" asked="¿Apagarlo en todos los bots?" onconfirm={stop} />
	{:else}
		<p class="settings-description">{crm.data.seat ? 'Tu WhatsApp ya está conectado: se enciende sin volver a escanear.' : `Un navegador automático lee y envía en segundos, sin que ${crm.nameOf(bot)} vaya paso a paso. Escaneas un código una sola vez, y vale para todos tus bots.`}</p>
		<Button size="small" look="primary" icon={Zap} label="Encender modo rápido" onclick={join} />
	{/if}
</section>

<style>
	section {
		display: grid;
		justify-items: start;
		gap: 0.75rem;
		margin-top: 1rem;
		padding-top: 1rem;
		border-top: 1px solid var(--color-line);
	}
	h2 {
		display: flex;
		align-items: center;
		gap: 0.375rem;
		font-size: 0.8125rem;
		font-weight: 600;
	}
	.on {
		color: var(--accent);
		font-weight: 500;
	}
	.wrong {
		color: var(--color-problem);
		font-size: 0.875rem;
	}
</style>
