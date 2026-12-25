<script lang="ts">
	import { Button, ConfirmButton, Modal, Select, TextField } from '@botzcore/ui';
	import ImagePlus from '@lucide/svelte/icons/image-plus';
	import Trash from '@lucide/svelte/icons/trash-2';
	import X from '@lucide/svelte/icons/x';
	import { untrack } from 'svelte';
	import { crm } from '../crm/crm.svelte';
	import { share, shrink } from '../crm/files';
	import { moment, money } from '../crm/said';
	import { outletOf, outlets, type Outlet } from '../crm/types';
	import Proposal from './Proposal.svelte';
	import { shell } from './shell.svelte';
	import Thumb from './Thumb.svelte';

	// Una publicación: qué se ve, qué dice, dónde sale y cuándo. Si es de las que propone un bot, se decide aquí mismo.
	const asked = $derived(crm.data.proposals.find((one) => one.id === shell.post?.proposal));
	const editing = $derived(crm.post(shell.post?.id));
	const past = $derived(!!editing?.done);
	const open = $derived(!!shell.post && (!shell.post.proposal || !!asked));
	let outlet = $state<Outlet>('Instagram');
	let text = $state('');
	let photo = $state<string>();
	let when = $state('');
	let campaign = $state('');
	let product = $state('');
	let trouble = $state('');
	let tried = $state(false);

	const written = (at: number) => new Date(at - new Date(at).getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
	$effect(() => {
		const form = shell.post;
		if (!form || form.proposal) return;
		untrack(() => {
			outlet = editing?.outlet ?? 'Instagram';
			text = editing?.text ?? '';
			campaign = editing?.campaign ?? form.campaign ?? '';
			product = editing?.product ?? '';
			photo = editing ? editing.photo : crm.product(crm.campaign(campaign)?.product)?.photos[0];
			when = written(editing?.at ?? form.at ?? Date.now() + 86_400_000);
			trouble = '';
			tried = false;
		});
	});
	const at = $derived(new Date(when).getTime());
	const wrong = $derived({ text: text.trim() ? undefined : 'Escribe lo que dirá.', when: Number.isNaN(at) ? 'Elige el día y la hora.' : at < Date.now() - 60_000 ? 'Esa hora ya pasó.' : undefined });
	/** Al elegir el producto, su foto y lo que se dice de él, si aún no hay nada escrito. */
	function sell(id: string) {
		product = id;
		const one = crm.product(id);
		if (!one) return;
		photo ??= one.photos[0];
		if (!text.trim()) text = `${one.name}. ${one.about} ${money(one.price)}.`;
	}
	const shut = () => (shell.post = undefined);
	async function bring(file?: File) {
		if (!file) return;
		trouble = '';
		try {
			photo = await share((await shrink(file)).file);
		} catch {
			trouble = `«${file.name}» no se pudo abrir como foto.`;
		}
	}
	function done(event: SubmitEvent) {
		event.preventDefault();
		tried = true;
		if (wrong.text || wrong.when) return;
		crm.publish({ outlet, text: text.trim(), photo, at, campaign: campaign || undefined, product: product || undefined }, editing?.id);
		shut();
	}
</script>

<Modal {open} title={asked ? 'Publicación propuesta' : past ? 'Publicación' : editing ? 'Cambiar publicación' : 'Nueva publicación'} width="32rem" onclose={shut}>
	{#if asked}
		<Proposal proposal={asked} inside />
	{:else if past && editing}
		<div class="past">
			{#if editing.photo}<span class="big"><Thumb photo={editing.photo} /></span>{/if}
			<p>{editing.text}</p>
			<p class="quiet">Salió en {outletOf(editing.outlet).label}. {moment(editing.at)}, por {editing.by === 'yo' ? 'ti' : crm.nameOf(editing.by)}.</p>
		</div>
	{:else}
		<form id="publicacion" onsubmit={done} novalidate>
			<div class="pair">
				<TextField label="Dónde sale" group><Select bind:value={outlet} options={outlets.map((one) => ({ value: one.value, label: one.label }))} label="Dónde sale" /></TextField>
				<TextField label="Qué se vende" group><Select value={product} options={[{ value: '', label: 'Ninguno en concreto' }, ...(crm.data.products ?? []).map((one) => ({ value: one.id, label: one.name }))]} label="Producto" onchange={sell} /></TextField>
			</div>
			<div class="what">
				<div class="photo">
					{#if photo}
						<span class="big"><Thumb {photo} /></span>
						<button type="button" class="off" aria-label="Quitar la foto" title="Quitar la foto" onclick={() => (photo = undefined)}><X size={13} strokeWidth={2.5} /></button>
					{:else}
						<label class="add"><ImagePlus size={22} strokeWidth={1.75} /><span>Foto</span><input type="file" accept="image/*" onchange={(event) => (void bring(event.currentTarget.files?.[0]), (event.currentTarget.value = ''))} /></label>
					{/if}
				</div>
				<TextField label="Texto" problem={trouble || (tried ? wrong.text : undefined)}><textarea class="settings-input" rows="5" maxlength="2200" bind:value={text} placeholder="Lo que se lee debajo de la foto"></textarea></TextField>
			</div>
			<div class="pair">
				<TextField label="Sale" problem={tried ? wrong.when : undefined}><input class="settings-input" type="datetime-local" bind:value={when} /></TextField>
				<TextField label="Campaña" group><Select bind:value={campaign} options={[{ value: '', label: 'Ninguna, va suelta' }, ...crm.campaigns.filter((one) => one.phase !== 'fin' || one.id === campaign).map((one) => ({ value: one.id, label: one.name }))]} label="Campaña" /></TextField>
			</div>
		</form>
	{/if}
	{#snippet ends()}
		{#if asked}<Button label="Cerrar" onclick={shut} />
		{:else}
			{#if editing}<span class="away"><ConfirmButton icon={Trash} tone="danger" label="Eliminar" asked="¿Eliminarla?" onconfirm={() => (crm.unpublish(editing.id), shut())} /></span>{/if}
			<Button label={past ? 'Cerrar' : 'Cancelar'} onclick={shut} />
			{#if !past}<Button type="submit" form="publicacion" look="primary" label={editing ? 'Guardar' : 'Programar'} />{/if}
		{/if}
	{/snippet}
</Modal>

<style>
	form {
		display: grid;
		gap: 1rem;
	}
	.what {
		display: grid;
		grid-template-columns: 9rem minmax(0, 1fr);
		gap: 0.875rem;
	}
	.photo {
		position: relative;
		margin-top: 1.625rem;
		aspect-ratio: 1;
	}
	.big {
		display: block;
		overflow: hidden;
		border-radius: var(--round-md);
	}
	.off {
		position: absolute;
		top: 0.375rem;
		right: 0.375rem;
		display: grid;
		place-items: center;
		width: 1.5rem;
		height: 1.5rem;
		border-radius: 50%;
		background-color: rgb(0 0 0 / 0.6);
		color: #fff;
		cursor: pointer;
	}
	.add {
		position: relative;
		display: grid;
		place-content: center;
		justify-items: center;
		gap: 0.25rem;
		height: 100%;
		border: 1.5px dashed color-mix(in oklab, var(--color-ink) 28%, transparent);
		border-radius: var(--round-md);
		color: var(--color-muted);
		font-size: 0.8125rem;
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
	.off:focus-visible,
	.add:has(:focus-visible) {
		outline: 2px solid var(--color-ink);
		outline-offset: 2px;
	}
	textarea {
		resize: none;
	}
	.pair {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(11rem, 1fr));
		align-items: start;
		gap: 0.875rem;
	}
	.past {
		display: grid;
		gap: 0.75rem;

		& .big {
			max-width: 18rem;
		}
	}
	.away {
		margin-right: auto;
	}
	@media (width < 30rem) {
		.what {
			grid-template-columns: minmax(0, 1fr);
		}
		.photo {
			width: 9rem;
			margin-top: 0;
		}
	}
</style>
