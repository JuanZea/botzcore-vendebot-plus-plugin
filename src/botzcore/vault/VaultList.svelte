<script lang="ts">
	import { onMount, type Snippet } from 'svelte';
	import type { VaultAccess, VaultResult, VaultSecret } from '#lib/vault.ts';

	let { vault, children }: { vault: VaultAccess; children: Snippet<[VaultSecret[], (now: VaultSecret[]) => void]> } = $props();
	let result = $state.raw<VaultResult<VaultSecret[]>>();

	async function load() {
		result = undefined;
		result = await vault.list();
	}

	onMount(() => { void load(); });
</script>

{#if !result}
	<p class="settings-note" role="status">Cargando la bóveda…</p>
{:else if 'problem' in result}
	<p class="settings-problem" role="alert">{result.problem}</p>
	<button type="button" class="settings-button retry" onclick={load}>Volver a intentar</button>
{:else}
	{@render children(result.given, (now) => (result = { given: now }))}
{/if}

<style>
	.retry { margin-top: 0.5rem; }
</style>
