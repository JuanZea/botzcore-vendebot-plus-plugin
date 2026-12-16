<script lang="ts">
	import { Button } from '@botzcore/ui';
	import ImageIcon from '@lucide/svelte/icons/image';
	import Trash from '@lucide/svelte/icons/trash-2';
	import Check from '@lucide/svelte/icons/check';
	import ChevronsUpDown from '@lucide/svelte/icons/chevrons-up-down';
	import Pencil from '@lucide/svelte/icons/pencil';
	import Plus from '@lucide/svelte/icons/plus';
	import Users from '@lucide/svelte/icons/users';
	import Mark from './Mark.svelte';
	import { getGo } from '#lib/go.ts';
	import { getLogo } from '#lib/logo.svelte.ts';
	import { getPlacing } from '#lib/places.svelte.ts';
	import { getSeeing } from '#lib/seen.svelte.ts';

	// En qué negocio se está, y el menú para ir a otro, crear uno o renombrar uno propio. Cada negocio es un entorno de
	// botzcore: cambiar carga la página de nuevo allí. Su equipo y sus invitaciones se ven en botzcore.
	const go = getGo();
	const placing = getPlacing();
	// Sin haber entrado no se sabe de quién son los negocios: el menú solo ofrece entrar.
	const seeing = getSeeing();
	const out = $derived(seeing.seen.standing === 'out');

	let open = $state(false);
	let busy = $state(false);
	let problem = $state('');
	/** El que se está renombrando, y lo que se escribe; y el nombre del nuevo, mientras se escribe. */
	let renaming = $state<string>();
	let name = $state('');
	let making = $state(false);
	let fresh = $state('');

	function shut() {
		open = making = false;
		renaming = undefined;
		problem = '';
	}

	async function doing(what: () => Promise<void>) {
		busy = true;
		problem = '';
		try {
			await what();
		} catch (wrong) {
			problem = wrong instanceof Error ? wrong.message : 'botzcore no lo hizo.';
		}
		busy = false;
	}

	const enter = (id?: string) => (id === placing.known?.here ? shut() : void doing(() => go.places.enter(id)));
	async function rename(event: SubmitEvent, id: string) {
		event.preventDefault();
		await doing(() => go.places.rename(id, name.trim()));
		if (!problem) renaming = undefined;
	}
	function make(event: SubmitEvent) {
		event.preventDefault();
		void doing(() => go.places.make(fresh.trim()));
	}

	// El logo del negocio en que se está: una imagen que la persona elige, guardada reducida.
	const logo = getLogo();
	let picking = $state<HTMLInputElement>();
	function picked() {
		const file = picking?.files?.[0];
		if (picking) picking.value = '';
		if (file) void doing(() => logo.set(file));
	}

	const focused = (node: HTMLInputElement) => node.focus();
</script>

<svelte:window onkeydown={(event) => {
	if (event.key === 'Escape' && open) {
		event.preventDefault();
		shut();
	}
}} />

<div class="relative">
	<button class="btn btn-ghost h-11 w-full justify-start gap-2.5 px-2" onclick={() => (open ? shut() : (open = true))} aria-haspopup="menu" aria-expanded={open}>
		{#if logo.src && !out}
			<img class="size-8 shrink-0 rounded-[var(--round-md)] bg-card object-contain shadow-[inset_0_0_0_1px_var(--color-line)]" src={logo.src} alt="" />
		{:else}
			<span class="grid size-8 place-items-center rounded-[var(--round-md)] bg-ink text-card shadow-[inset_0_1px_0_rgb(255_255_255/0.18),0_2px_6px_-2px_rgb(0_0_0/0.4)]">
				<Mark class="size-5" />
			</span>
		{/if}
		<span class="flex min-w-0 flex-col items-start leading-tight">
			<span class="font-semibold">VendeBot</span>
			<span class="max-w-full truncate text-xs text-muted">{out ? 'Sin entrar' : placing.name}</span>
		</span>
		<ChevronsUpDown class="ml-auto size-4 shrink-0 text-muted" />
	</button>

	{#if open}
		<button class="fixed inset-0 z-40 cursor-default" aria-label="Cerrar" tabindex="-1" onclick={shut}></button>
		<div class="menu" role="menu" aria-label="Negocios">
			{#if out}
				<p class="px-2 pt-1.5 pb-1 text-xs text-muted">Entra para ver tus negocios.</p>
				<button class="item" role="menuitem" onclick={() => go.bots.enter()}>Entrar en botzcore</button>
			{:else}
			{#snippet row(id: string | undefined, label: string, aside: string | undefined, own: boolean)}
				{@const current = id === placing.known?.here}
				{#if id && renaming === id}
					<form class="flex gap-1.5 px-1 py-1" onsubmit={(event) => rename(event, id)}>
						<input use:focused class="field min-w-0 flex-1" bind:value={name} maxlength="60" disabled={busy} aria-label="Nombre del negocio" />
						<Button look="primary" type="submit" label="Guardar" disabled={busy || !name.trim()} />
					</form>
				{:else}
					<div class="group flex items-center">
						<button class="item" role="menuitemradio" aria-checked={current} disabled={busy} onclick={() => enter(id)}>
							<span class="min-w-0 flex-1">
								<span class="block truncate">{label}</span>
								{#if aside}<span class="block truncate text-xs text-muted">{aside}</span>{/if}
							</span>
							{#if current}<Check class="size-4 shrink-0 text-accent" />{/if}
						</button>
						{#if id && own}
								<button class="icon-btn pointer-fine:opacity-0 pointer-fine:group-hover:opacity-100 focus:opacity-100" onclick={() => ((renaming = id), (name = label), (making = false))} aria-label="Renombrar {label}" title="Renombrar"><Pencil class="size-3.5" /></button>
						{/if}
					</div>
				{/if}
			{/snippet}

			{@render row(undefined, 'Personal', undefined, false)}
			{#each placing.known?.own ?? [] as one (one.id)}{@render row(one.id, one.name, undefined, true)}{/each}
			{#each placing.known?.joined ?? [] as one (one.id)}{@render row(one.id, one.name, `De ${one.owner}`, false)}{/each}

			<div class="my-1 border-t border-line"></div>

			{#if making}
				<form class="flex gap-1.5 px-1 py-1" onsubmit={make}>
					<input use:focused class="field min-w-0 flex-1" bind:value={fresh} maxlength="60" placeholder="Nombre del negocio" disabled={busy} aria-label="Nombre del negocio nuevo" />
					<Button look="primary" type="submit" label={busy ? 'Creando…' : 'Crear'} disabled={busy || !fresh.trim()} />
				</form>
			{:else}
				<button class="item" role="menuitem" disabled={busy} onclick={() => ((making = true), (renaming = undefined))}><Plus class="size-4 text-muted" /> Nuevo negocio</button>
			{/if}
			{#if placing.owned}
				<input bind:this={picking} class="hidden" type="file" accept="image/*" onchange={picked} />
				<button class="item" role="menuitem" disabled={busy} onclick={() => picking?.click()}><ImageIcon class="size-4 text-muted" /> {logo.src ? 'Cambiar el logo' : 'Poner el logo'} de {placing.name}</button>
				{#if logo.src}<button class="item" role="menuitem" disabled={busy} onclick={() => void doing(() => logo.clear())}><Trash class="size-4 text-muted" /> Quitar el logo</button>{/if}
			{/if}
			<a class="item" role="menuitem" href={go.botzcore('settings/environments')} target="_blank" rel="noreferrer"><Users class="size-4 text-muted" /> Equipo e invitaciones</a>

			{#if problem}<p class="px-2 pt-1 pb-1.5 text-xs text-problem" role="alert">{problem}</p>{/if}
			{/if}
		</div>
	{/if}
</div>

<style>
	/* El menú, una hoja levantada sobre el lateral. */
	.menu {
		position: absolute;
		top: calc(100% + 0.25rem);
		left: 0;
		z-index: 50;
		display: flex;
		flex-direction: column;
		width: max(100%, 16rem);
		max-width: 100%;
		max-height: min(55dvh, 24rem);
		overflow-y: auto;
		padding: 0.25rem;
		border-radius: var(--radius);
		background: var(--color-card);
		box-shadow: var(--paper-raised);
	}

	.item {
		display: flex;
		flex: 1;
		align-items: center;
		gap: 0.5rem;
		min-width: 0;
		padding: 0.375rem 0.5rem;
		border-radius: calc(var(--radius) - 0.25rem);
		text-align: left;
		cursor: pointer;
		transition: background-color 150ms var(--ease-fluid);
	}

	@media (width < 64rem), (pointer: coarse) {
		.item {
			min-height: 44px;
		}
	}

	.item:hover:not(:disabled),
	.item:focus-visible {
		background: color-mix(in oklab, var(--color-ink) 6%, transparent);
	}

	.item:disabled {
		cursor: progress;
		opacity: 0.6;
	}
</style>
