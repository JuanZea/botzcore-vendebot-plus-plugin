<script lang="ts">
	import { onMount } from 'svelte';
	import { kept, seal } from '#lib/vault-sealed.ts';
	import { cannotSave, type VaultAccess, type VaultSecret } from '#lib/vault.ts';
	import Confirm from '../settings/Confirm.svelte';
	import { givable, named, nameLength, noteLength, reservedName, valueBytes } from './named.ts';

	let { vault, secret, busy = $bindable(), ondone, oncancel }: { vault: VaultAccess; secret?: VaultSecret; busy?: 'saving' | 'removing'; ondone: (given: VaultSecret[], removed: boolean) => void; oncancel: () => void } = $props();
	let name = $state('');
	let note = $state('');
	let field: HTMLInputElement;
	let nameField = $state<HTMLInputElement>();
	let noteField: HTMLTextAreaElement;
	let confirming = $state(false);
	let problem = $state('');
	let alive = true;
	const called = $derived(secret?.name ?? name.trim());
	const id = $props.id();

	onMount(() => {
		note = secret?.note ?? '';
		(nameField ?? noteField).focus();
		// Se borra también al salir de la sección o perder la conexión, cuando se desmonta el formulario.
		const input = field;
		return () => {
			alive = false;
			input.value = '';
			busy = undefined;
		};
	});

	async function save(event: SubmitEvent) {
		event.preventDefault();
		if (busy || confirming) return;
		problem = '';
		const { sealing } = vault;
		if (!sealing) {
			field.value = '';
			return void (problem = cannotSave);
		}
		if (!named(called)) return void (problem = 'Usa hasta 128 letras sin tilde, cifras o guiones bajos. Empieza con una letra o un guion bajo.');
		if ([...note].length > noteLength) return void (problem = 'La nota puede tener hasta 300 caracteres.');
		if (!secret && !field.value) return void (problem = 'Escribe el valor del secreto.');
		if (field.value.includes('\0') || new TextEncoder().encode(field.value).length > valueBytes) {
			field.value = '';
			return void (problem = 'El valor es demasiado largo o contiene un carácter no permitido.');
		}
		busy = 'saving';
		try {
			// El campo es el único lugar que retiene el valor en el formulario. Lo vaciamos antes de enviar el sobre.
			const sealingValue = field.value ? seal(sealing, kept, field.value) : undefined;
			field.value = '';
			const value = await sealingValue;
			if (!alive) return;
			const result = await vault.keep({ was: secret?.name, name: called, note, value });
			if (!alive) return;
			if ('problem' in result) problem = result.problem;
			else ondone(result.given, false);
		} catch {
			if (alive) problem = 'No se pudo proteger el valor para enviarlo al equipo.';
		} finally {
			if (alive) busy = undefined;
		}
	}

	async function drop() {
		if (!secret || busy) return;
		busy = 'removing';
		problem = '';
		try {
			const result = await vault.drop(secret.name);
			if (!alive) return;
			if ('problem' in result) problem = result.problem;
			else ondone(result.given, true);
		} finally {
			if (alive) busy = undefined;
		}
	}
</script>

<form class="settings-part vault-form" autocomplete="off" onsubmit={save}>
	<h4 class="settings-heading">{secret ? `Editar ${secret.name}` : 'Nuevo secreto'}</h4>
	<fieldset class="fields" disabled={!!busy || confirming || !vault.sealing}>
		{#if !secret}
			<label for={`${id}-name`}>Nombre</label>
			<input id={`${id}-name`} type="text" class="settings-input" bind:this={nameField} bind:value={name} maxlength={nameLength} autocomplete="off" autocapitalize="off" spellcheck={false} placeholder="DROPI_TOKEN" required />
		{/if}
		{#if named(called) && !givable(called)}<p class="reserved">{reservedName}</p>{/if}
		<label for={`${id}-value`}>{secret ? 'Nuevo valor' : 'Valor'}</label>
		<input id={`${id}-value`} type="password" class="settings-input" bind:this={field} autocomplete="off" spellcheck={false} aria-describedby={secret ? `${id}-keep` : undefined} required={!secret} />
		{#if secret}<p class="hint" id={`${id}-keep`}>Déjalo vacío para conservar el valor actual.</p>{/if}
		<label for={`${id}-note`}>Nota <span>(opcional)</span></label>
		<textarea id={`${id}-note`} class="settings-input note" rows="2" bind:this={noteField} bind:value={note}></textarea>
	</fieldset>

	{#if problem}<p class="settings-problem" role="alert">{problem}</p>{/if}
	{#snippet buttons()}
		<button type="button" class="settings-button" disabled={!!busy} onclick={() => { field.value = ''; oncancel(); }}>Cancelar</button>
		<button type="submit" class="settings-button primary" disabled={!!busy || !vault.sealing}>{busy === 'saving' ? 'Guardando…' : 'Guardar'}</button>
	{/snippet}
	{#if secret}
		<Confirm question="¿Eliminar {secret.name} de la bóveda? Los bots ya no podrán usarlo." action={busy === 'removing' ? 'Eliminando…' : 'Eliminar'} busy={!!busy} bind:asking={confirming} onconfirm={drop}>
			{#snippet children(ask)}
				<button type="button" class="settings-button delete" disabled={!!busy} onclick={() => { field.value = ''; void ask(); }}>Eliminar</button>
				{@render buttons()}
			{/snippet}
		</Confirm>
	{:else}
		<div class="settings-actions">{@render buttons()}</div>
	{/if}
</form>

<style>
	.vault-form { min-width: 0; }
	.vault-form :is(h4, .reserved) { overflow-wrap: anywhere; }
	.fields { display: grid; gap: 0.375rem; min-width: 0; margin-top: 0.75rem; }
	.fields label { margin-top: 0.25rem; font-size: 0.8125rem; font-weight: 600; }
	.fields label span, .hint, .reserved { color: var(--color-muted); font-size: 0.8125rem; font-weight: 400; }
	.fields .settings-input { width: 100%; min-width: 0; }
	.fields .note { height: auto; min-height: 4rem; padding-block: 0.5rem; resize: vertical; }
	.vault-form :global(.settings-actions) { flex-wrap: wrap; }
	.vault-form :global(.question) { flex-basis: 100%; overflow-wrap: anywhere; }
	.delete { margin-right: auto; color: var(--color-problem); }
</style>
