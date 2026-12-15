<script lang="ts">
	import { untrack } from 'svelte';
	import { Switch } from '@botzcore/ui';
	import { getModels, levelsOf } from '#lib/models.svelte.ts';
	import type { Body } from '../../kit.ts';

	let { body }: { body: Body } = $props();
	const models = getModels();
	const result = $derived(models.result(body.id));
	const listed = $derived(result?.listed ?? []);
	let loading = $state(true);
	let saving = $state(false);
	let problem = $state('');

	$effect(() => {
		const account = body;
		let active = true;
		loading = true;
		void Promise.resolve(untrack(() => models.ask(account, true))).finally(() => {
			if (active) loading = false;
		});
		return () => { active = false; };
	});

	// Lo que se oculta es una preferencia del negocio por alias, compartida con los demás selectores.
	async function toggle(alias: string, show: boolean) {
		if (saving) return;
		saving = true;
		problem = '';
		try {
			await models.hide(show ? models.hidden.filter((one) => one !== alias) : [...new Set([...models.hidden, alias])]);
		} catch (wrong) {
			problem = wrong instanceof Error ? wrong.message : 'No se pudo guardar el cambio.';
		} finally {
			saving = false;
		}
	}
</script>

{#if listed.length}
	<ul class="settings-rows model-list">
		{#each listed as model (model.alias)}
			{@const levels = levelsOf(body.harness, model)}
			{@const shown = !models.hidden.includes(model.alias)}
			<li class="settings-row">
				<div class="settings-row-what">
					<p class="settings-row-name wrap-anywhere">{model.name}</p>
					{#if levels.length}<p class="settings-row-aside">Esfuerzo · {levels.map(({ name }) => name).join(', ')}</p>{/if}
				</div>
				<Switch checked={shown} label="Mostrar {model.name} al elegir modelo" disabled={saving || (shown && listed.every((one) => one.alias === model.alias || models.hidden.includes(one.alias)))} onchange={(on) => void toggle(model.alias, on)} />
			</li>
		{/each}
	</ul>
	<p class="settings-note">Si ocultas un modelo, sale de los selectores de tus cuentas que lo ofrecen. Los bots que ya lo usan lo conservan.</p>
{:else if loading}
	<p class="settings-note" role="status">Consultando los modelos de esta cuenta…</p>
{:else}
	<p class="settings-note">{result?.failed ? 'No se pudo consultar la lista de modelos.' : 'Esta cuenta todavía no informa sus modelos.'}</p>
{/if}
{#if problem}<p class="settings-problem" role="alert">{problem}</p>{/if}

<style>
	.model-list {
		max-height: min(25rem, 50dvh);
		overflow-y: auto;
	}
</style>
