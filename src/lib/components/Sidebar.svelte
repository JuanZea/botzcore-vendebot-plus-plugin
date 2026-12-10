<script lang="ts">
	import Link from './Link.svelte';
	import Business from './Business.svelte';
	import Puzzle from '@lucide/svelte/icons/puzzle';
	import { nav, isActive, allItems, type NavGroup } from '#lib/nav.ts';
	import { getPlugging } from '#lib/plugged.svelte.ts';

	let { path, onnavigate }: { path: string; onnavigate?: () => void } = $props();

	// Un plugin encendido con página propia ocupa la sección que lleva su nombre (deja de estar «pronto»); los demás
	// salen juntos, al final.
	const plugging = getPlugging();
	const groups = $derived.by((): NavGroup[] => {
		const paged = plugging.at('page');
		const own = nav.map((group) => ({ ...group, items: group.items.map((item) => (item.soon && paged.some((one) => one.id === item.path) ? { ...item, soon: false } : item)) }));
		const others = paged.filter((one) => !allItems.some((item) => item.path === one.id));
		return others.length ? [...own, { title: 'Plugins', items: others.map((one) => ({ path: one.id, label: one.name, icon: Puzzle })) }] : own;
	});
</script>

<aside class="flex h-full flex-col gap-4 p-3">
	<!-- Marca y negocio: en cuál se está, y el menú para ir a otro. -->
	<Business />

	<nav class="flex flex-1 flex-col gap-4 overflow-y-auto">
		{#each groups as group, i (i)}
			<div class="flex flex-col gap-0.5">
				{#if group.title}
					<p class="px-2 pb-1 text-[0.7rem] font-medium tracking-wide text-muted uppercase">{group.title}</p>
				{/if}
				{#each group.items as item (item.path)}
					{@const active = isActive(item.path, path)}
					<!-- El activo es un recorte de papel puesto sobre la superficie. -->
					<Link
						to={item.path}
						onclick={onnavigate}
						aria-current={active ? 'page' : undefined}
						class={[
							'flex h-8 items-center gap-2.5 rounded-[var(--round-md)] px-2 transition-[background-color,color,box-shadow] duration-150',
							active
								? 'bg-[var(--surface)] font-medium text-ink shadow-[var(--paper)]'
								: 'text-muted hover:bg-[color-mix(in_oklab,var(--color-ink)_5%,transparent)] hover:text-ink'
						]}
					>
						<item.icon class="size-4" />
						<span>{item.label}</span>
						{#if item.soon}<span class="ml-auto text-[0.65rem] text-muted">Pronto</span>{/if}
					</Link>
				{/each}
			</div>
		{/each}
	</nav>
</aside>
