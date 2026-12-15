<script lang="ts">
	import KeyRound from '@lucide/svelte/icons/key-round';
	import { tick } from 'svelte';
	import { getGo } from '#lib/go.ts';
	import { cannotSave, type VaultAccess, type VaultSecret } from '#lib/vault.ts';
	import { givable, reservedName } from './named.ts';
	import VaultForm from './VaultForm.svelte';
	import VaultList from './VaultList.svelte';

	const go = getGo();
	const vault = $derived(go.vault());
	let add = $state<HTMLButtonElement>();
	let editor = $state.raw<{ vault: VaultAccess; secret?: VaultSecret; from: HTMLButtonElement }>();
	let busy = $state<'saving' | 'removing'>();

	async function close(removed = false) {
		const from = editor?.from;
		editor = undefined;
		await tick();
		(removed ? add : from)?.focus();
	}
</script>

<section class="settings-part">
	<h3 class="settings-heading">Bóveda</h3>
	<p class="settings-description">Guarda tokens y contraseñas para prestárselos a tus bots.</p>
	<p class="settings-note"><a class="vault-link" href={go.botzcore('settings/vault')} target="_blank" rel="noreferrer">Para ver un valor, ábrelo en botzcore</a>.</p>
	{#if vault}
		{#if !vault.sealing}<p class="settings-note" role="status">{cannotSave}</p>{/if}
		{#key vault}
			<VaultList {vault}>
				{#snippet children(secrets, update)}
					<button type="button" class="settings-button primary new" bind:this={add} disabled={!!busy || !vault.sealing} onclick={(event) => (editor = { vault, from: event.currentTarget })}>Añadir secreto</button>
					{#if editor?.vault === vault}
						{#key editor}
							<VaultForm {vault} bind:busy secret={editor.secret} oncancel={close} ondone={(given, removed) => { update(given); void close(removed); }} />
						{/key}
					{/if}
					{#if secrets.length}
						<ul class="settings-rows">
							{#each secrets as secret (secret.name)}
								<li class="settings-row">
									<span class="settings-row-icon"><KeyRound size={16} strokeWidth={1.75} /></span>
									<div class="settings-row-what">
										<p class="settings-row-name secret-name">{secret.name}</p>
										{#if secret.note}<p class="settings-row-aside">{secret.note}</p>{/if}
										{#if !givable(secret.name)}<p class="settings-row-aside">{reservedName}</p>{/if}
									</div>
									<button type="button" class="settings-button" disabled={!!busy} aria-label="Editar {secret.name}" onclick={(event) => (editor = { vault, secret, from: event.currentTarget })}>Editar</button>
								</li>
							{/each}
						</ul>
					{:else}
						<p class="settings-note">Tu bóveda está vacía.</p>
					{/if}
				{/snippet}
			</VaultList>
		{/key}
	{:else}
		<p class="settings-note" role="status">La bóveda está disponible cuando se conecta el equipo que guarda tus datos.</p>
	{/if}
</section>

<style>
	.new { margin-block: 0.875rem; }
	.vault-link { text-decoration: underline; text-underline-offset: 0.2em; }
	.secret-name { font-family: var(--font-mono, ui-monospace, monospace); font-size: 0.8125rem; }
	.settings-row :is(.settings-row-name, .settings-row-aside) { white-space: normal; overflow-wrap: anywhere; }
</style>
