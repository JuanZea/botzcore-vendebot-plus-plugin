<script lang="ts">
	import { Menu, Portal } from '@ark-ui/svelte';
	import { Button, Modal, TextField } from '@botzcore/ui';
	import Check from '@lucide/svelte/icons/check';
	import ChevronDown from '@lucide/svelte/icons/chevron-down';
	import Plus from '@lucide/svelte/icons/plus';
	import Store from '@lucide/svelte/icons/store';
	import { trades, type Kind } from '../crm/kinds';
	import { places } from '../crm/places.svelte';
	import { plural } from '../crm/said';
	import Face from './Face.svelte';
	import { lens } from './lens';
	import { shell } from './shell.svelte';
	import { signOf } from './signs';

	/** En la barra; o en el teléfono, arriba con su cara, o de título en su pantalla. */
	let { look = 'bar' }: { look?: 'bar' | 'chip' | 'title' } = $props();

	// Los negocios, en el nombre que hay en medio de la barra: el mismo sitio y la misma lista en que botzcore tiene los
	// entornos, porque es lo que son.
	const rows = $derived([
		...places.known.own.map((one) => ({ id: one.id, name: one.name, aside: [one.principal && 'Principal', one.members.length ? plural(one.members.length + 1, 'persona', 'personas') : 'Solo tú'].filter(Boolean).join(' · ') })),
		...places.known.joined.map((one) => ({ id: one.id, name: one.name, aside: `De ${one.ownerName || one.owner}` }))
	]);
	const own = $derived(places.known.own.length);

	let making = $state(false);
	let name = $state('');
	let kind = $state<Kind>('tienda');
	let tried = $state(false);
	let field = $state<HTMLInputElement>();
	const wrong = $derived(!name.trim() ? 'Ponle un nombre.' : rows.some((one) => one.name.toLowerCase() === name.trim().toLowerCase()) ? 'Ya hay un negocio con ese nombre.' : undefined);

	function pick(value: string) {
		if (value !== 'new') return void shell.enter(value);
		name = '';
		tried = false;
		trouble = '';
		making = true;
	}
	let busy = $state(false);
	let trouble = $state('');
	async function make(event: SubmitEvent) {
		event.preventDefault();
		tried = true;
		if (wrong || busy) return;
		busy = true;
		trouble = '';
		try {
			const id = await places.make(name.trim());
			making = false;
			void shell.enter(id, kind);
		} catch (wrong) {
			trouble = wrong instanceof Error ? wrong.message : 'No se pudo crear el negocio.';
		} finally {
			busy = false;
		}
	}
</script>

<Menu.Root positioning={{ placement: 'bottom', gutter: 6 }} lazyMount unmountOnExit onSelect={({ value }) => pick(value)}>
	<Menu.Trigger {@attach look === 'chip' ? lens : undefined} class={{ bar: 'tool frame-environment', chip: 'glass place-chip', title: 'place-title' }[look]} aria-label="Negocio: {places.here.name}. Cambiar" title="Cambiar de negocio">
		{#if look === 'chip'}<Face who="cliente" name={places.here.name} size={32} />{/if}
		<span class="cut">{places.here.name}</span>
		<ChevronDown size={look === 'title' ? 20 : look === 'chip' ? 16 : 13} />
	</Menu.Trigger>
	<Portal>
		<Menu.Positioner>
			<Menu.Content class="floating menu-list places-menu" aria-label="Negocios">
				<p class="menu-label">Negocios</p>
				{#each rows as one, index (one.id)}
					{#if index === own}<p class="menu-label places-apart">De otras personas</p>{/if}
					<Menu.Item value={one.id} class="menu-item">
						<span class="menu-sign"><Store size={15} strokeWidth={1.75} /></span>
						<span class="menu-text menu-lines">
							<Menu.ItemText class="cut places-name">{one.name}</Menu.ItemText>
							<span class="menu-hint cut">{one.aside}</span>
						</span>
						<span class="menu-check" data-state={one.id === places.here.id ? 'checked' : 'unchecked'}><Check size={14} strokeWidth={2.25} /></span>
					</Menu.Item>
				{/each}
				<hr class="menu-rule" />
				<Menu.Item value="new" class="menu-item">
					<span class="menu-sign"><Plus size={15} strokeWidth={1.75} /></span>
					<Menu.ItemText class="menu-text">Nuevo negocio</Menu.ItemText>
				</Menu.Item>
			</Menu.Content>
		</Menu.Positioner>
	</Portal>
</Menu.Root>

<Modal open={look !== 'title' && !!shell.absent} title="Vendebot Plus no está en «{shell.absent?.name}»" said="Cada negocio tiene sus propios plugins. ¿Lo ponemos y pasamos a él?" width="25rem" onclose={() => (shell.absent = undefined)}>
	{#snippet ends()}
		<Button label="Quedarme aquí" onclick={() => (shell.absent = undefined)} />
		<Button look="primary" label="Ponerlo y pasar" onclick={() => shell.absent && void shell.enter(shell.absent.id, undefined, true)} />
	{/snippet}
</Modal>

<Modal open={making} title="Nuevo negocio" said="Tendrá sus propios contactos, ventas y bots." width="27rem" onclose={() => (making = false)} initialFocusEl={() => field ?? null}>
	<form id="nuevo-negocio" onsubmit={make} novalidate>
		<TextField label="Nombre" problem={(tried && wrong) || trouble || undefined}>
			<input class="settings-input" bind:this={field} bind:value={name} maxlength="60" autocomplete="off" aria-invalid={tried && !!wrong} />
		</TextField>
		<fieldset>
			<legend class="menu-label">A qué se dedica</legend>
			{#each trades as one (one.value)}
				{@const Sign = signOf[one.value]}
				<label><input type="radio" name="tipo" value={one.value} bind:group={kind} /><Sign size={20} strokeWidth={1.75} /><span><strong>{one.name}</strong><span class="quiet">{one.said}</span></span></label>
			{/each}
		</fieldset>
	</form>
	{#snippet ends()}
		<Button label="Cancelar" onclick={() => (making = false)} />
		<Button type="submit" form="nuevo-negocio" look="primary" label={busy ? 'Creando…' : 'Crear negocio'} disabled={busy} />
	{/snippet}
</Modal>

<style>
	form,
	fieldset {
		display: grid;
		gap: 0.5rem;
	}
	form {
		gap: 1rem;
	}
	fieldset .menu-label {
		padding-inline: 0;
	}
	label {
		display: flex;
		align-items: center;
		gap: 0.875rem;
		padding: 0.75rem 0.875rem;
		border-radius: var(--round-md);
		box-shadow: inset 0 0 0 1px var(--color-line-strong);
		cursor: pointer;
		transition: background-color 180ms var(--ease-fluid);

		&:hover {
			background-color: color-mix(in oklab, var(--color-ink) 4%, transparent);
		}
		&:has(:checked) {
			background-color: color-mix(in oklab, var(--accent) 14%, transparent);
			box-shadow: inset 0 0 0 2px var(--accent);
		}
		&:has(:focus-visible) {
			outline: 2px solid var(--color-ink);
			outline-offset: 2px;
		}
		& input {
			position: absolute;
			opacity: 0;
		}
		& :global(svg) {
			flex: none;
		}
		& span {
			display: grid;
			font-size: 0.8125rem;
			line-height: 1.1875rem;
		}
		& strong {
			font-size: 0.875rem;
			font-weight: 600;
		}
	}
	/* La lista se dibuja al final de la página, fuera de esta pieza. */
	:global {
		.places-menu {
			width: 17rem;
			max-width: calc(100vw - 1rem);
			max-height: min(28rem, 100vh - 5rem);
			overflow-y: auto;
		}
		.places-apart {
			padding-top: 0.5rem;
		}
		.places-name {
			font-weight: 500;
		}
	}
</style>
