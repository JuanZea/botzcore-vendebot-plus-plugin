<script lang="ts">
	import { Switch } from '@botzcore/ui';
	import KeyRound from '@lucide/svelte/icons/key-round';
	import Link from '#lib/components/Link.svelte';
	import { getGo } from '#lib/go.ts';
	import { getSeeing } from '#lib/seen.svelte.ts';
	import type { VaultAccess } from '#lib/vault.ts';
	import type { Bot } from '../../kit.ts';
	import { givable, reservedName } from './named.ts';
	import VaultList from './VaultList.svelte';

	let { bot, edits }: { bot: Bot; edits: boolean } = $props();
	const go = getGo();
	const seeing = getSeeing();
	const vault = $derived(go.vault());
	const channel = $derived(seeing.talks(bot.id).some((talk) => talk.via));
	let busy = $state(false);
	let problem = $state('');

	async function lend(access: VaultAccess, name: string, on: boolean) {
		if (busy || !edits) return;
		busy = true;
		problem = '';
		try {
			const result = await access.lend(bot.id, name, on);
			if ('problem' in result && access === vault) problem = result.problem;
		} finally {
			busy = false;
		}
	}
</script>

<section class="settings-part">
	<h3 class="settings-heading">Secretos de este bot</h3>
	<p class="settings-description">El bot recibe los secretos como variables de su entorno y debe usarlos sin mostrar sus valores.</p>
	{#if channel}
		<p class="channel-warning">Este bot contesta a clientes. Préstale solo secretos que no puedan hacer daño si alguien intenta engañarlo.</p>
	{/if}
	{#if problem}<p class="settings-problem" role="alert">{problem}</p>{/if}
	{#if vault}
		{#key vault}
			<VaultList {vault}>
				{#snippet children(secrets)}
					{@const gone = bot.secrets.filter((name) => !secrets.some((secret) => secret.name === name))}
					{#if !secrets.length}
						<p class="settings-note">Tu bóveda está vacía. <Link class="vault-link" to="ajustes/boveda">Abrir la Bóveda</Link></p>
					{/if}
					{#if secrets.length || gone.length}
						<ul class="settings-rows" aria-busy={busy}>
							{#each secrets as secret (secret.name)}
								{@const allowed = givable(secret.name)}
								{@render row(vault, secret.name, allowed ? secret.note : reservedName, !allowed)}
							{/each}
							{#each gone as name (name)}
								{@render row(vault, name, 'Ya no está en la bóveda', true)}
							{/each}
						</ul>
					{/if}
				{/snippet}
			</VaultList>
		{/key}
	{:else}
		<p class="settings-note" role="status">Conecta el equipo que guarda tus datos para ver los secretos de la bóveda.</p>
	{/if}
</section>

{#snippet row(access: VaultAccess, name: string, note: string, blocked: boolean)}
	{@const lent = bot.secrets.includes(name)}
	<li class="settings-row">
		<span class="settings-row-icon"><KeyRound size={16} strokeWidth={1.75} /></span>
		<div class="settings-row-what">
			<p class="settings-row-name secret-name">{name}</p>
			{#if note}<p class="settings-row-aside">{note}</p>{/if}
		</div>
		<Switch bind:checked={() => lent, (on) => void lend(access, name, on)} disabled={busy || !edits || (blocked && !lent)} label="Prestar {name} a {bot.name}" />
	</li>
{/snippet}

<style>
	.channel-warning { margin-top: 0.875rem; padding: 0.625rem 0.75rem; border: 1px solid var(--color-line); border-radius: var(--round-md); background: var(--color-warn-soft); font-size: 0.875rem; line-height: 1.375rem; }
	.settings-note :global(.vault-link) { text-decoration: underline; text-underline-offset: 0.2em; }
	.secret-name { font-family: var(--font-mono, ui-monospace, monospace); font-size: 0.8125rem; }
	.settings-row :is(.settings-row-name, .settings-row-aside) { white-space: normal; overflow-wrap: anywhere; }
</style>
