<script lang="ts">
	import { firstOf } from '../crm/said';
	import { Menu, Portal } from '@ark-ui/svelte';
	import Check from '@lucide/svelte/icons/check';
	import ChevronDown from '@lucide/svelte/icons/chevron-down';
	import { crm } from '../crm/crm.svelte';
	import type { Owner } from '../crm/types';
	import Face from './Face.svelte';
	import { shell } from './shell.svelte';

	// Quién contesta en un chat: su cara y su nombre. Al abrirlo, tú y tus bots, cada uno con lo que hace.
	let { who, name, onpick }: { who: Owner; /** El cliente. */ name: string; onpick: (who: Owner) => void } = $props();

	const bot = $derived(crm.bot(who));
	const now = $derived(bot?.name ?? 'Tú');
</script>

{#snippet row(id: Owner, title: string, aside: string, off = false)}
	<Menu.RadioItem value={id} class="menu-item answers-row">
		<span class={{ off }}><Face who={id} size={32} /></span>
		<span class="menu-text menu-lines">
			<Menu.ItemText class="cut answers-name">{title}</Menu.ItemText>
			<span class="menu-hint cut">{aside}</span>
		</span>
		<span class="menu-check" data-state={id === who ? 'checked' : 'unchecked'}><Check size={16} strokeWidth={2.25} /></span>
	</Menu.RadioItem>
{/snippet}

<Menu.Root lazyMount unmountOnExit positioning={{ placement: 'bottom-end', gutter: 6 }}>
	<Menu.Trigger class={shell.phone.current ? 'tool' : 'answers'} aria-label="Contesta {now}{bot?.paused ? ', en pausa' : ''}. Cambiar quién contesta" title="Quién contesta">
		<span class={{ off: bot?.paused }}><Face {who} size={26} live /></span>
		{#if !shell.phone.current}
			<span class="cut">{#if bot?.paused}<span class="quiet">En pausa</span>{:else}<span class="quiet">{bot ? 'Contesta' : 'Contestas'}</span>{/if} <strong>{bot ? now : 'tú'}</strong></span>
			<ChevronDown size={14} strokeWidth={2} />
		{/if}
	</Menu.Trigger>
	<Portal>
		<Menu.Positioner>
			<Menu.Content class="floating menu-list answers-menu" aria-label="Quién contesta">
				<Menu.RadioItemGroup value={who} onValueChange={({ value }) => onpick(value)}>
					<Menu.ItemGroupLabel class="menu-label">Quién le contesta a {firstOf(name)}</Menu.ItemGroupLabel>
					{@render row('yo', 'Tú', 'Ningún bot escribe en este chat')}
					{#if crm.data.bots.length}<hr class="menu-rule" />{/if}
					{#each crm.data.bots as one (one.id)}
						{@render row(one.id, one.name, one.paused ? 'En pausa, ahora no contesta' : one.does, one.paused)}
					{/each}
				</Menu.RadioItemGroup>
			</Menu.Content>
		</Menu.Positioner>
	</Portal>
</Menu.Root>

<style>
	:global(.answers) {
		display: flex;
		flex: none;
		align-items: center;
		gap: 0.5rem;
		max-width: 14rem;
		height: 2.25rem;
		margin-right: 0.25rem;
		padding: 0 0.75rem 0 0.3125rem;
		border-radius: 999px;
		background: color-mix(in oklab, var(--color-ink) 6%, transparent);
		font-size: 0.875rem;
		white-space: nowrap;
		cursor: pointer;
		transition: background-color 180ms var(--ease-fluid);
	}
	:global(.answers:is(:hover, [data-state='open'])) {
		background: color-mix(in oklab, var(--color-ink) 11%, transparent);
	}
	:global(.answers:focus-visible) {
		outline: 2px solid var(--color-ink);
		outline-offset: 2px;
	}
	:global(.answers > svg) {
		flex: none;
		opacity: 0.6;
		transition: rotate 220ms var(--ease-fluid);
	}
	:global(.answers[data-state='open'] > svg) {
		rotate: 180deg;
	}
	strong {
		font-weight: 600;
	}
	.off {
		opacity: 0.45;
		filter: grayscale(1);
	}
	:global(.answers-menu) {
		width: 17.5rem;
	}
	:global(.answers-row) {
		gap: 0.75rem;
		height: auto;
		padding-block: 0.4375rem;
	}
	:global(.answers-name) {
		font-weight: 600;
	}
	@media (width < 48rem) {
		:global(.answers-menu) {
			width: auto;
		}
	}
</style>
