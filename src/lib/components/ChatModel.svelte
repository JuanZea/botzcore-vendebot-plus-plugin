<script lang="ts">
	import { untrack } from 'svelte';
	import { ModelEffort } from '@botzcore/ui';
	import { harnessName } from '../../botzcore/providers/provided.ts';
	import type { Body, Bot } from '../../kit.ts';
	import { getGo } from '#lib/go.ts';
	import { effortIn, getModels, levelsFor, modelOf, owns, signedIn } from '#lib/models.svelte.ts';
	import { getSeeing } from '#lib/seen.svelte.ts';

	let { bot, account }: { bot: Bot; account?: Body } = $props();
	const go = getGo();
	const models = getModels();
	const seeing = getSeeing();
	const harness = $derived(account?.harness ?? 'claude');
	const program = $derived(harnessName[harness]);
	const available = $derived(seeing.open && account && signedIn(account));
	const catalog = $derived(available ? models.of(account?.id) : []);
	$effect(() => {
		const body = seeing.open ? account : undefined;
		if (body) untrack(() => void models.ask(body));
	});

	let pending = $state<string>();
	let keeping = $state(false);
	let problem = $state('');
	const chosen = $derived(pending ?? bot.model);
	const reported = $derived(catalog.find(({ alias }) => alias === chosen));
	const named = $derived(owns[harness](chosen));
	const levels = $derived(levelsFor(harness, catalog, chosen));
	const level = $derived(effortIn(levels, bot.effort));
	const choices = $derived(catalog.map(({ alias, name }) => ({ id: alias, name })));
	const visible = $derived(choices.filter(({ id }) => !models.hidden.includes(id) || id === chosen));
	const nameOf = (alias: string) => !account || owns[harness](alias) ? modelOf(alias).name : `El habitual de ${program}`;

	// La pieza de esta versión recibe una sola lista de esfuerzos. Sigue el modelo desde que se elige, aun
	// mientras se guarda, para que al cambiar de modelo el menú no use los niveles del anterior.
	async function choose(alias: string) {
		if (keeping || pending || !catalog.some((one) => one.alias === alias)) return;
		pending = alias;
		problem = '';
		try {
			await go.bots.model(bot.id, alias);
		} catch (wrong) {
			problem = wrong instanceof Error ? wrong.message : 'No se pudo guardar el modelo.';
		} finally {
			pending = undefined;
		}
	}

	async function think(id: string) {
		const effort = levels.find((one) => one.id === id);
		if (!effort || pending || keeping) return;
		keeping = true;
		problem = '';
		try {
			await go.bots.effort(bot.id, effort.id);
		} catch (wrong) {
			problem = wrong instanceof Error ? wrong.message : 'No se pudo guardar el esfuerzo.';
		} finally {
			keeping = false;
		}
	}
</script>

{#if level}
	<ModelEffort model={chosen} models={choices} {nameOf} hidden={models.hidden} effort={level} efforts={levels} label="Modelo y esfuerzo de {program}" absentNote={named ? 'Modelo guardado' : 'Usa el modelo habitual'} onmodel={choose} oneffort={think} onhide={harness === 'claude' && choices.length ? (hidden) => models.hide(hidden) : undefined} />
{:else if visible.length}
	<select class="model-select" value={chosen} aria-label="Modelo de {program}" disabled={!!pending || keeping} onchange={(event) => void choose(event.currentTarget.value)}>
		{#if !reported}<option value={chosen} disabled>{nameOf(chosen)}</option>{/if}
		{#each visible as one (one.id)}<option value={one.id}>{one.name}</option>{/each}
	</select>
{:else}
	<span class="max-w-1/2 text-right text-xs text-muted wrap-anywhere">{nameOf(chosen)}</span>
{/if}
{#if problem}<p class="text-xs text-problem" role="alert">{problem}</p>{/if}

<style>
	.model-select {
		max-width: min(50%, 18rem);
		min-width: 0;
		padding: 0.125rem 0.25rem;
		color: var(--color-ink);
		background: var(--color-card);
		border: 1px solid var(--color-line);
		border-radius: var(--round-sm);
		font-size: 0.75rem;
	}
</style>
