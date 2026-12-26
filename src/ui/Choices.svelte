<script lang="ts">
	import { Button } from '@botzcore/ui';
	import Check from '@lucide/svelte/icons/check';
	import type { Choices } from '../shell/asked';

	// Entre qué da a elegir un bot al preguntar. Una sola se envía al tocarla; varias, cuando se diga. Siempre se puede contestar otra cosa
	// escribiendo. Ya contestada, se queda como estaba, sin poderse tocar.
	let { choices, open, onpick }: { choices: Choices; /** Si aún espera respuesta. */ open: boolean; onpick: (text: string) => void } = $props();
	let picked = $state<string[]>([]);
	function pick(label: string) {
		if (!choices.multiple) return onpick(label);
		picked = picked.includes(label) ? picked.filter((one) => one !== label) : [...picked, label];
	}
</script>

<div class="choices" role="group" aria-label="Opciones">
	{#each choices.options as one, nth (one.label)}
		<button type="button" disabled={!open} aria-pressed={choices.multiple ? picked.includes(one.label) : undefined} onclick={() => pick(one.label)}>
			<span><strong>{one.label}</strong>{#if nth === choices.recommended}{' '}<em>Recomendada</em>{/if}{#if one.detail}{' '}<small>{one.detail}</small>{/if}</span>
			{#if picked.includes(one.label)}<Check size={16} strokeWidth={2.25} />{/if}
		</button>
	{/each}
	{#if choices.multiple && open}<Button look="primary" size="small" label="Enviar" disabled={!picked.length} onclick={() => onpick(choices.options.filter((one) => picked.includes(one.label)).map((one) => one.label).join(', '))} />{/if}
</div>

<style>
	.choices {
		display: grid;
		gap: var(--space-1);
		min-width: min(15rem, 62vw);
		max-width: 26rem;
		margin-block: var(--space-2) var(--space-1);
	}
	button {
		display: flex;
		min-height: 2.75rem;
		align-items: center;
		justify-content: space-between;
		gap: var(--space-2);
		border-radius: var(--round-md);
		background-color: var(--fill-field);
		padding: var(--space-2) var(--space-3);
		text-align: left;
		cursor: pointer;
		transition: background-color var(--duration-ui) var(--ease-fluid);

		&:hover:enabled,
		&[aria-pressed='true'] {
			background-color: var(--fill-active);
		}
		&[aria-pressed='true'] {
			box-shadow: var(--inset-line-strong);
		}
		&:focus-visible {
			outline: var(--focus-ring);
			outline-offset: var(--focus-offset);
		}
		&:disabled {
			cursor: default;
			opacity: 0.6;
		}
	}
	strong {
		font-weight: 600;
	}
	em {
		margin-left: var(--space-2);
		color: var(--text-secondary);
		font-size: 0.75rem;
		font-style: normal;
	}
	small {
		display: block;
		color: var(--text-secondary);
		font-size: 0.8125rem;
		line-height: 1.125rem;
	}
</style>
