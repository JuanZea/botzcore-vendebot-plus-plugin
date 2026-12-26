<script lang="ts">
	import { ago, Button, ConfirmButton, Modal, Segments, TextField, ToggleRow } from '@botzcore/ui';
	import EyeOff from '@lucide/svelte/icons/eye-off';
	import ImagePlus from '@lucide/svelte/icons/image-plus';
	import Trash from '@lucide/svelte/icons/trash-2';
	import X from '@lucide/svelte/icons/x';
	import { untrack } from 'svelte';
	import { crm } from '../crm/crm.svelte';
	import { share, shrink } from '../crm/files';
	import { money } from '../crm/said';
	import Proposal from './Proposal.svelte';
	import { shell } from './shell.svelte';
	import { shown } from './shown';
	import Thumb from './Thumb.svelte';

	// Un producto del catálogo: uno nuevo, o el que se cambia.
	const editing = $derived(crm.product(shell.product));
	const open = $derived(shell.product !== undefined && (shell.product === '' || !!editing));
	const asks = $derived(crm.data.proposals.filter((one) => one.does === 'catalogo' && one.product === editing?.id));
	let name = $state('');
	let group = $state('');
	let price = $state('');
	let about = $state('');
	let kept = $state<'hay' | 'encargo'>('hay');
	let stock = $state('');
	let minutes = $state('');
	let photos = $state<string[]>([]);
	let hidden = $state(false);
	let tried = $state(false);
	let trouble = $state('');
	let first = $state<HTMLInputElement>();

	function fill() {
		name = editing?.name ?? '';
		group = editing?.group ?? '';
		price = editing ? String(editing.price) : '';
		about = editing?.about ?? '';
		kept = editing && editing.stock === undefined ? 'encargo' : 'hay';
		stock = editing?.stock === undefined ? '' : String(editing.stock);
		minutes = editing?.minutes ? String(editing.minutes) : '';
		photos = [...(editing?.photos ?? [])];
		hidden = editing?.hidden ?? false;
		tried = false;
		trouble = '';
	}
	// Se llena al abrirse, y otra vez si se aprueba aquí mismo lo que un bot le quería cambiar.
	$effect(() => {
		void editing?.changed?.at;
		if (open) untrack(fill);
	});
	const worth = $derived(Number(price.replace(/\D/g, '')));
	const wrong = $derived({ name: name.trim() ? undefined : 'Ponle un nombre.', price: worth > 0 ? undefined : 'Pon un precio.', stock: !crm.trade.stock || kept === 'encargo' || /\d/.test(stock) ? undefined : 'Escribe cuántas hay, o elige «Por encargo».' });
	const shut = () => (shell.product = undefined);

	async function bring(given: FileList | null) {
		trouble = '';
		for (const file of [...(given ?? [])].slice(0, 8 - photos.length)) {
			try {
				photos.push(await share((await shrink(file, 1000)).file));
			} catch {
				trouble = `«${file.name}» no se pudo abrir como foto.`;
			}
		}
	}
	function done(event: SubmitEvent) {
		event.preventDefault();
		tried = true;
		if (wrong.name || wrong.price || wrong.stock) return;
		crm.stockUp({ name: name.trim(), group: group.trim(), price: worth, about: about.trim(), photos: $state.snapshot(photos), hidden, minutes: Number(minutes.replace(/\D/g, '')) || undefined, stock: kept === 'encargo' || !crm.trade.stock ? undefined : Number(stock.replace(/\D/g, '')) || 0 }, editing?.id);
		shut();
	}
</script>

<Modal {open} title={editing ? editing.name : crm.trade.catalog.fresh} width="34rem" onclose={shut} initialFocusEl={() => (editing ? null : (first ?? null))}>
	{#each asks as proposal (proposal.id)}<div class="asks"><Proposal {proposal} inside /></div>{/each}
	<form id="producto" onsubmit={done} novalidate>
		<ul class="photos" aria-label="Fotos">
			{#each photos as photo, index (photo)}
				<li class:main={!index}>
					<button type="button" class="put" disabled={!index} aria-label={index ? `Poner la foto ${index + 1} de portada` : 'Foto de portada'} title={index ? 'Poner de portada' : 'De portada'} onclick={() => (photos = [photo, ...photos.filter((one) => one !== photo)])}><Thumb {photo} /></button>
					<button type="button" class="off" aria-label="Quitar la foto {index + 1}" title="Quitar" onclick={() => (photos = photos.filter((one) => one !== photo))}><X size={13} strokeWidth={2.5} /></button>
				</li>
			{/each}
			{#if photos.length < 8}
				<li><label class="add"><ImagePlus size={20} strokeWidth={1.75} /><span>{photos.length ? 'Otra' : 'Fotos'}</span><input type="file" accept="image/*" multiple onchange={(event) => (void bring(event.currentTarget.files), (event.currentTarget.value = ''))} /></label></li>
			{/if}
		</ul>
		{#if trouble}<p class="late" role="alert" {@attach shown}>{trouble}</p>{/if}
		<TextField label="Nombre" problem={tried ? wrong.name : undefined}><input class="settings-input" bind:this={first} bind:value={name} maxlength="80" autocomplete="off" aria-invalid={tried && !!wrong.name} /></TextField>
		<div class="pair">
			<TextField label="{crm.trade.value === 'suscripcion' ? 'Precio al mes, en pesos' : 'Precio en pesos'}" hint={worth ? money(worth) : undefined} problem={tried ? wrong.price : undefined}><input class="settings-input figures" bind:value={price} inputmode="numeric" maxlength="16" aria-invalid={tried && !!wrong.price} /></TextField>
			<TextField label="Categoría"><input class="settings-input" bind:value={group} maxlength="40" list="categorias" autocomplete="off" placeholder={crm.trade.catalog.group} /></TextField>
		</div>
		<datalist id="categorias">{#each crm.groups as one (one)}<option value={one}></option>{/each}</datalist>
		{#if crm.trade.value === 'citas'}<TextField label="Cuánto dura, en minutos"><input class="settings-input figures" bind:value={minutes} inputmode="numeric" maxlength="3" placeholder="30" /></TextField>{/if}
		{#if crm.trade.stock}<TextField label="Disponibilidad" group problem={tried ? wrong.stock : undefined}>
			<div class="stock">
				<Segments bind:value={kept} options={[{ value: 'hay', label: 'Con existencias' }, { value: 'encargo', label: 'Por encargo' }]} label="Disponibilidad" />
				{#if kept === 'hay'}<input class="settings-input figures" aria-label="Cuántas hay" bind:value={stock} inputmode="numeric" maxlength="6" placeholder="0" />{/if}
			</div>
		</TextField>{/if}
		<TextField label="Descripción"><textarea class="settings-input" rows="3" maxlength="1500" bind:value={about} placeholder="Lo que un cliente pregunta antes de decidirse"></textarea></TextField>
		<ul class="settings-picks">
			<ToggleRow name="No ofrecerlo" bind:checked={hidden} aside="Sigue aquí, pero los bots no hablan de él.">{#snippet face()}<EyeOff size={16} strokeWidth={1.75} />{/snippet}</ToggleRow>
		</ul>
		{#if editing?.changed}<p class="quiet">Último cambio: {crm.nameOf(editing.changed.by)}, {ago(editing.changed.at, Date.now())}.</p>{/if}
	</form>
	{#snippet ends()}
		{#if editing}<span class="away"><ConfirmButton icon={Trash} tone="danger" label="Eliminar" asked="¿Eliminarlo?" onconfirm={() => (crm.discard(editing.id), shut())} /></span>{/if}
		<Button label="Cancelar" onclick={shut} />
		<Button type="submit" form="producto" look="primary" label={editing ? 'Guardar' : 'Añadir'} />
	{/snippet}
</Modal>

<style>
	form {
		display: grid;
		gap: 0.875rem;
	}
	.asks {
		margin-bottom: 1rem;
	}
	.photos {
		display: flex;
		flex-wrap: wrap;
		gap: 0.5rem;

		& li {
			position: relative;
			width: 5rem;
			height: 5rem;
		}
	}
	.put {
		display: block;
		width: 100%;
		overflow: hidden;
		border-radius: var(--round-md);
		cursor: pointer;

		&:disabled {
			cursor: default;
		}
	}
	.main .put {
		box-shadow: 0 0 0 2px var(--color-card), 0 0 0 4px var(--accent);
	}
	.off {
		position: absolute;
		top: 0.25rem;
		right: 0.25rem;
		display: grid;
		place-items: center;
		width: 1.375rem;
		height: 1.375rem;
		border-radius: 50%;
		background-color: rgb(0 0 0 / 0.6);
		color: #fff;
		cursor: pointer;

		/* Más fácil de tocar de lo que se ve. */
		&::after {
			content: '';
			position: absolute;
			inset: -0.375rem;
		}
	}
	.add {
		display: grid;
		place-content: center;
		justify-items: center;
		gap: 0.125rem;
		width: 100%;
		height: 100%;
		border: 1.5px dashed color-mix(in oklab, var(--color-ink) 28%, transparent);
		border-radius: var(--round-md);
		color: var(--color-muted);
		font-size: 0.75rem;
		font-weight: 500;
		cursor: pointer;

		&:hover {
			color: var(--color-ink);
		}
		& input {
			position: absolute;
			width: 1px;
			height: 1px;
			opacity: 0;
		}
	}
	:is(.put, .off):focus-visible,
	.add:has(:focus-visible) {
		outline: 2px solid var(--color-ink);
		outline-offset: 2px;
	}
	.pair {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(11rem, 1fr));
		align-items: start;
		gap: 0.875rem;
	}
	.stock {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.5rem;

		& > input {
			width: 6rem;
		}
	}
	textarea {
		field-sizing: content;
		resize: none;
	}
	.away {
		margin-right: auto;
	}
</style>
