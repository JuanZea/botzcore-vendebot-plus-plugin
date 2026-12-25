<script lang="ts">
	import Check from '@lucide/svelte/icons/check';
	import Hand from '@lucide/svelte/icons/hand';
	import Ban from '@lucide/svelte/icons/ban';
	import { crm } from '../crm/crm.svelte';
	import { deedsOf, permits, type Bot, type Deed, type Permit } from '../crm/types';
	import Face from './Face.svelte';
	import Options from './Options.svelte';

	// Quién más puede tocar esto: cada bot con lo que se le deja, y se cambia aquí mismo. Leerlo, lo leen todos.
	let { deed, bots = crm.data.bots }: { deed: Deed; /** Los que se ven, si no son todos. */ bots?: Bot[] } = $props();
	const icons = { no: Ban, pide: Hand, solo: Check };
	const said = { no: 'solo lo consulta', pide: 'te propone los cambios', solo: 'lo cambia solo' };
	const what = $derived(deedsOf(crm.trade).find((one) => one.value === deed)!.label.toLowerCase());
</script>

<ul>
	{#each bots as bot (bot.id)}
		{@const may = crm.can(bot.id, deed)}
		<li>
			<Options class="access" label="{bot.name} {said[may]}. Cambiar" groups={[permits.map((one) => ({ value: one.value, label: `${one.label}${one.value === may ? ' (ahora)' : ''}`, icon: icons[one.value] }))]} onact={(to) => crm.permit(bot.id, deed, to as Permit)}>
				{#snippet trigger()}<Face who={bot.id} size={26} /><span><strong>{bot.name}</strong> {said[may]}</span>{/snippet}
			</Options>
		</li>
	{/each}
</ul>
<p class="quiet hidden">Lo consultan todos los bots del negocio. Aquí eliges quién puede {what}.</p>

<style>
	ul {
		display: flex;
		flex-wrap: wrap;
		gap: 0.375rem;
		margin-bottom: 1.25rem;
	}
	/* En el teléfono, en una sola fila que se desliza. */
	@media (width < 48rem) {
		ul {
			flex-wrap: nowrap;
			margin-inline: -1rem;
			padding-inline: 1rem;
			overflow-x: auto;
			scrollbar-width: none;
		}
		li {
			flex: none;
		}
		li :global(.access) {
			min-height: 2.5rem;
			white-space: nowrap;
		}
	}
	li :global(.access) {
		display: flex;
		align-items: center;
		gap: 0.375rem;
		min-height: 2.25rem;
		padding: 0.1875rem 0.75rem 0.1875rem 0.3125rem;
		border-radius: 999px;
		background-color: color-mix(in oklab, var(--color-ink) 5%, transparent);
		font-size: 0.8125rem;
		text-align: left;
		cursor: pointer;
		transition: background-color 180ms var(--ease-fluid);
	}
	li :global(.access:hover) {
		background-color: color-mix(in oklab, var(--color-ink) 9%, transparent);
	}
	li :global(.access:focus-visible) {
		outline: 2px solid var(--color-ink);
		outline-offset: 2px;
	}
	strong {
		font-weight: 600;
	}
	.hidden {
		position: absolute;
		width: 1px;
		height: 1px;
		overflow: hidden;
		clip-path: inset(50%);
	}
</style>
