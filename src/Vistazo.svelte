<script lang="ts">
	import { Button } from '@botzcore/ui';
	import type { BotzcoreKit } from './shell/plugin.ts';

	// Lo que se ve de Plus en los ajustes de Vendebot: qué es, y por dónde abrirlo.
	let { kit }: { kit: BotzcoreKit } = $props();
</script>

<div>
	<p class="quiet">El CRM de tu negocio: tus clientes, sus chats, las ventas y los pedidos, atendidos con tus bots.</p>
	<Button look="primary" label="Abrir Vendebot Plus" onclick={() => kit.open('')} />
</div>

<style>
	div {
		display: grid;
		justify-items: start;
		gap: 0.75rem;
	}
</style>
