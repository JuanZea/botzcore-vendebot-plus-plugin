<script lang="ts">
	import { Button } from '@botzcore/ui';
	import ArrowUpRight from '@lucide/svelte/icons/arrow-up-right';
	import Bot from '@lucide/svelte/icons/bot';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import MessagesSquare from '@lucide/svelte/icons/messages-square';
	import ListChecks from '@lucide/svelte/icons/list-checks';
	import Puzzle from '@lucide/svelte/icons/puzzle';
	import Settings from '@lucide/svelte/icons/settings';
	import type { Component } from 'svelte';
	import BotFace from '#lib/components/BotFace.svelte';
	import Mark from '#lib/components/Mark.svelte';
	import type { Go } from '#lib/go.ts';
	import { Placing } from '#lib/places.svelte.ts';
	import { Plugging } from '#lib/plugged.svelte.ts';
	import { Seeing, lastAt, when } from '#lib/seen.svelte.ts';

	// Vendebot Plus dentro de una caja: donde quien lo muestra no le da la página, sino un hueco entre otras cosas
	// (sus ajustes, en «Plugins»). Ahí no cabe su lateral ni su barra, y no se trabaja: se ve cómo va en el negocio en
	// que se está, y se sale hacia su página entera (`whole`), a su inicio o derecho a una sección.
	let { go, whole }: { go: Go; whole: (to?: string) => string } = $props();
	const kit = new Proxy({} as Go, { get: (_, key) => go[key as keyof Go] });
	const seeing = new Seeing(kit);
	const placing = new Placing(kit);
	const plugging = new Plugging(kit);

	const standing = $derived(seeing.seen.standing);
	const bots = $derived(seeing.seen.bots);
	const talks = $derived(seeing.seen.talks);
	const counted = (count: number, one: string, many: string) => `${count.toLocaleString('es-CO')} ${count === 1 ? one : many}`;

	/** Cómo va, en una línea: lo que hay, o por qué no se sabe. */
	const going = $derived.by(() => {
		if (standing === 'open') return bots.length ? `${counted(bots.length, 'bot', 'bots')} · ${counted(talks.length, 'conversación', 'conversaciones')}` : 'Aún no tienes bots.';
		if (standing === 'out') return 'Entra en botzcore para ver tus bots.';
		if (standing === 'unasked') return 'Aún no está conectado con tu motor de botzcore.';
		if (standing === 'away') return 'No se alcanza tu motor de botzcore. Enciéndelo en este equipo, o en «Máquinas» de botzcore.';
		return 'Buscando tu motor de botzcore…';
	});

	const last = $derived(talks.find((talk) => talk.spoken.length));
	type Row = { to: string; label: string; icon: Component; hint?: string; faces?: boolean };
	/** Por dónde se entra derecho: lo suyo, y la página de cada plugin que la persona tiene encendido. */
	const rows = $derived<Row[]>([
		{ to: 'conversaciones', label: 'Conversaciones', icon: MessagesSquare, hint: last ? `Última: ${when(lastAt(last))}` : undefined },
		{ to: 'pendientes', label: 'Pendientes', icon: ListChecks, hint: seeing.pending.length ? `Por resolver · ${seeing.pending.length}` : undefined },
		{ to: 'bots', label: 'Bots', icon: Bot, faces: true },
		...plugging.at('page').map((one) => ({ to: one.id, label: one.name, icon: Puzzle })),
		{ to: 'ajustes', label: 'Ajustes', icon: Settings, hint: 'Cuentas, datos y negocios' }
	]);
</script>

<div class="plus flex flex-col gap-3">
	<section class="card flex flex-wrap items-center gap-x-4 gap-y-3 p-4">
		<span class="grid size-11 shrink-0 place-items-center rounded-[var(--radius)] bg-ink text-card shadow-[inset_0_1px_0_rgb(255_255_255/0.18),0_6px_14px_-8px_rgb(0_0_0/0.5)]">
			<Mark class="size-7" />
		</span>
		<div class="min-w-0 flex-[1_1_10rem]">
			<p class="truncate font-semibold">{standing === 'open' && !placing.home ? placing.name : 'Vendebot Plus'}</p>
			<p class="wrap-anywhere text-muted" aria-live="polite">{going}</p>
		</div>
		<div class="flex flex-wrap items-center gap-2">
			{#if standing === 'unasked'}
				<!-- El navegador no deja a una página hablar con este equipo hasta que la persona lo permite: lo pregunta al pulsar. -->
				<Button look="bordered" label="Conectar" onclick={() => go.bots.allow()} />
			{/if}
			<a class="btn btn-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink" href={whole()}>Abrir <ArrowUpRight class="size-3.5" /></a>
		</div>
	</section>

	{#if standing === 'open'}
		<nav aria-label="Secciones de Vendebot Plus">
			<ul class="flex flex-col divide-y divide-line">
				{#each rows as row (row.to)}
					<li>
						<a
							href={whole(row.to)}
							class="group flex min-h-11 items-center gap-3 rounded-[var(--round-md)] px-2 py-2 transition-colors hover:bg-[color-mix(in_oklab,var(--color-ink)_4%,transparent)] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ink"
						>
							<row.icon class="size-4 shrink-0 text-muted" strokeWidth={1.75} />
							<span class="min-w-0 flex-1 wrap-anywhere font-medium">{row.label}</span>
							{#if row.faces || row.hint}
							<span class="flex min-w-0 max-w-[50%] items-center justify-end gap-2 text-muted">
								{#if row.faces}
									<span class="flex -space-x-1.5">
										{#each bots.slice(0, 4) as bot (bot.id)}
											<span class="rounded-full shadow-[0_0_0_2px_var(--color-page)]"><BotFace {bot} size={22} still /></span>
										{/each}
									</span>
									{#if bots.length > 4}<span class="tabular-nums">+{bots.length - 4}</span>{/if}
								{:else if row.hint}
									<span class="truncate">{row.hint}</span>
								{/if}
							</span>
							{/if}
							<ChevronRight class="size-4 shrink-0 text-muted transition-transform group-hover:translate-x-0.5" strokeWidth={1.75} />
						</a>
					</li>
				{/each}
			</ul>
		</nav>
	{/if}
</div>
