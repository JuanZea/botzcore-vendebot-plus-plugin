<script lang="ts">
	import Link from './Link.svelte';
	import Business from './Business.svelte';
	import Puzzle from '@lucide/svelte/icons/puzzle';
	import type { Snippet } from 'svelte';
	import { nav, isActive, allItems, type NavGroup } from '#lib/nav.ts';
	import { getPlugging } from '#lib/plugged.svelte.ts';
	import { getSeeing } from '#lib/seen.svelte.ts';

	let { path, onnavigate, end }: { path: string; onnavigate?: () => void; end?: Snippet } = $props();

	// Un plugin encendido con página propia ocupa la sección que lleva su nombre (deja de estar «pronto»); los demás
	// salen juntos, al final.
	const plugging = getPlugging();
	const seeing = getSeeing();
	const groups = $derived.by((): NavGroup[] => {
		const paged = plugging.at('page');
		const own = nav.map((group) => ({ ...group, items: group.items.map((item) => (item.soon && paged.some((one) => one.id === item.path) ? { ...item, soon: false } : item)) }));
		const others = paged.filter((one) => !allItems.some((item) => item.path === one.id));
		// Pocas cosas, y solo las que hay: lo que aún no está hecho no se lista; lo de cada día va arriba, sus plugins en
		// medio, y lo que se monta una vez (integraciones y ajustes), al final.
		const made = own.flatMap((group) => group.items).filter((item) => !item.soon);
		const last = ['integraciones', 'ajustes'];
		return [
			{ items: made.filter((item) => !last.includes(item.path)) },
			...(others.length ? [{ title: 'Plugins', items: others.map((one) => ({ path: one.id, label: one.name, icon: Puzzle })) }] : []),
			{ items: made.filter((item) => last.includes(item.path)) }
		];
	});
</script>

<aside class="flex min-h-0 flex-1 flex-col gap-3 p-3 lg:h-full lg:gap-4">
	<!-- Marca y negocio: en cuál se está, y el menú para ir a otro. -->
	<div class="flex shrink-0 items-center gap-1">
		<div class="min-w-0 flex-1"><Business /></div>
		{@render end?.()}
	</div>

	<nav class="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto overscroll-y-contain" aria-label="Secciones">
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
							'flex min-h-[44px] items-center gap-2.5 rounded-[var(--round-md)] px-2 transition-[background-color,color,box-shadow] duration-150 lg:min-h-8',
							active
								? 'bg-[var(--surface)] font-medium text-ink shadow-[var(--paper)]'
								: 'text-muted hover:bg-[color-mix(in_oklab,var(--color-ink)_5%,transparent)] hover:text-ink'
						]}
					>
						<item.icon class="size-4 shrink-0" />
						<span class="min-w-0 wrap-anywhere">{item.label}</span>
						{#if item.path === 'pendientes' && seeing.open && !seeing.closureError && seeing.pending.length}
							<span class="chip chip-warn ml-auto tabular-nums">{seeing.pending.length}</span>
						{/if}
						{#if item.soon}<span class="ml-auto shrink-0 text-[0.65rem] text-muted">Pronto</span>{/if}
					</Link>
				{/each}
			</div>
		{/each}
	</nav>
</aside>
