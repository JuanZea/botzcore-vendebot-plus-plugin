<script lang="ts" module>
	// El menú de una pulsación larga se abre bajo el dedo, y al levantarlo se cuenta un toque en lo que quedó debajo. Ese no lo
	// eligió nadie, y podría ser una reacción que le llega al cliente: se descarta.
	let touching = false;
	let deaf = 0;
	const opened = () => {
		if (touching) deaf = Infinity;
	};
	if (typeof window !== 'undefined') {
		addEventListener('touchstart', () => ((touching = true), (deaf = 0)), { capture: true, passive: true });
		for (const end of ['touchend', 'touchcancel'])
			addEventListener(end, () => ((touching = false), deaf && (deaf = performance.now() + 120)), { capture: true, passive: true });
		addEventListener('click', (event) => performance.now() < deaf && (event.preventDefault(), event.stopImmediatePropagation()), true);
	}
</script>

<script lang="ts">
	import type { Option } from './option';
	import { Menu, Portal } from '@ark-ui/svelte';
	import Plus from '@lucide/svelte/icons/plus';
	import type { Snippet } from 'svelte';

	// Un menú de opciones por grupos: el de un botón (`trigger`), o el del clic derecho o la pulsación larga sobre algo (`area`).
	type Props = {
		label: string;
		groups: Option[][];
		onact: (value: string) => void;
		class?: string;
		trigger?: Snippet;
		/** Con qué se puede reaccionar, y con qué se reaccionó: va encima de lo demás. Llega a `onact` como `reaccion:👍`. */
		reacts?: { with: readonly string[]; now?: string };
		area?: Snippet<[props: Record<string, unknown>]>;
	};
	let { label, groups, onact, class: kind = 'tool', trigger, area, reacts }: Props = $props();
	// Los demás, por si lo que se quiere no está entre los de siempre.
	const others = ['🔥', '👏', '🎉', '💯', '✅', '👌', '🙌', '💪', '😍', '😊', '😅', '🤔', '👀', '🤝', '💚', '⭐', '🚚', '🪑'];
	let whole = $state(false);
	const offered = $derived.by(() => {
		if (!reacts) return [];
		const all = whole ? [...reacts.with, ...others] : reacts.with;
		return reacts.now && !all.includes(reacts.now) ? [reacts.now, ...all] : all;
	});
</script>

<Menu.Root onOpenChange={({ open }) => open && ((whole = false), opened())} lazyMount unmountOnExit positioning={{ placement: 'bottom-end', gutter: 4 }} onSelect={({ value }) => (value === 'mas' ? (whole = true) : onact(value))}>
	{#if area}
		<Menu.ContextTrigger>
			{#snippet asChild(props)}{@render area(props() as Record<string, unknown>)}{/snippet}
		</Menu.ContextTrigger>
	{:else}
		<Menu.Trigger class={kind} aria-label={label} title={label}>{@render trigger?.()}</Menu.Trigger>
	{/if}
	<Portal>
		<Menu.Positioner>
			<Menu.Content class="floating menu-list" aria-label={label}>
				{#if reacts}
					<div class="reacts">
						{#each offered as emoji (emoji)}<Menu.Item class={['react', { on: emoji === reacts.now }]} value="reaccion:{emoji}" aria-label={emoji === reacts.now ? `Quitar ${emoji}` : `Reaccionar con ${emoji}`}>{emoji}</Menu.Item>{/each}
						{#if !whole}<Menu.Item class="react" value="mas" closeOnSelect={false} aria-label="Más reacciones"><Plus size={18} strokeWidth={2} /></Menu.Item>{/if}
					</div>
					{#if groups.some((one) => one.length)}<hr class="menu-rule" />{/if}
				{/if}
				{#each groups.filter((one) => one.length) as group, index (index)}
					{#if index}<hr class="menu-rule" />{/if}
					{#each group as one (one.value)}
						<Menu.Item class={one.danger ? 'menu-item danger' : 'menu-item'} value={one.value}>
							<span class="menu-sign"><one.icon size={14} strokeWidth={1.75} /></span>
							<Menu.ItemText class="menu-text">{one.label}</Menu.ItemText>
						</Menu.Item>
					{/each}
				{/each}
			</Menu.Content>
		</Menu.Positioner>
	</Portal>
</Menu.Root>
