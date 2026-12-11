<script lang="ts">
	import { Switch } from '@botzcore/ui';
	import Puzzle from '@lucide/svelte/icons/puzzle';
	import { getGo } from '#lib/go.ts';
	import { getPlacing } from '#lib/places.svelte.ts';
	import { getPlugging } from '#lib/plugged.svelte.ts';
	import type { Plugged } from '../../kit.ts';

	// Los plugins de Vendebot, en los ajustes: los mismos que en Integraciones, que es su página, dichos aquí como los
	// dicen los ajustes de botzcore. Los lista y los guarda botzcore, y cada persona enciende los suyos.
	const go = getGo();
	const plugging = getPlugging();
	// Cada negocio tiene sus plugins, y los cambia su dueño: quien está de invitado los usa como estén.
	const placing = getPlacing();

	let problem = $state('');
	let busy = $state<string>();
	/** El de terceros que se va a encender, mientras se lee su aviso; y el que se va a quitar. */
	let trusting = $state<string>();
	let removing = $state<string>();

	async function doing(id: string, what: () => Promise<void>) {
		busy = id;
		problem = '';
		try {
			await what();
		} catch (wrong) {
			problem = wrong instanceof Error ? wrong.message : 'botzcore no lo hizo.';
		}
		busy = undefined;
		trusting = removing = undefined;
	}

	function turn(plugin: Plugged, on: boolean) {
		// Encender uno de terceros pide leer antes su aviso.
		if (on && !plugin.official && !plugin.suggested) return void (trusting = plugin.id);
		void doing(plugin.id, () => go.plugins.turn(plugin.id, on));
	}

	let link = $state('');
	async function add(event: SubmitEvent) {
		event.preventDefault();
		await doing('add', () => go.plugins.add(link.trim()));
		if (!problem) link = '';
	}
</script>

<section class="settings-part">
	<h3 class="settings-heading">Plugins</h3>
	<p class="settings-description">Un plugin le añade algo a Vendebot sin ser parte de él. Cada uno se enciende por separado, y cada negocio tiene los suyos.</p>
	{#if plugging.list.length}
		<ul class="settings-rows">
			{#each plugging.list as plugin (plugin.id)}
				<li class="settings-row plugin">
					<span class="settings-row-icon"><Puzzle size={16} strokeWidth={1.75} /></span>
					<div class="settings-row-what">
						<p class="settings-row-name">{plugin.name}</p>
						<p class="settings-row-aside">{plugin.description} · {plugin.version}{plugin.official ? '' : plugin.suggested ? ' · sugerido' : ' · de terceros'}</p>
					</div>
					{#if placing.owned && !plugin.official && !plugin.on && plugin.added !== false}
						<button type="button" class="settings-button" disabled={busy === plugin.id} onclick={() => (removing = plugin.id)}>Quitar</button>
					{/if}
					{#if plugin.added === false}
						<!-- Uno de los que botzcore lista, que aquí aún no se añadió: añadirlo lo descarga y lo deja listo, apagado. -->
						<button type="button" class="settings-button" disabled={busy === plugin.id || !placing.owned} onclick={() => doing(plugin.id, () => go.plugins.add(plugin.at))}>{busy === plugin.id ? 'Añadiendo…' : 'Añadir'}</button>
					{:else}
						<!-- Encendido también mientras se lee el aviso de uno de terceros: cancelarlo lo devuelve. -->
						<Switch bind:checked={() => plugin.on || trusting === plugin.id, (on) => turn(plugin, on)} disabled={busy === plugin.id || !placing.owned} label="Encender {plugin.name}" />
					{/if}
					{#if trusting === plugin.id}
						<div class="asking">
							<p>No es de botzcore. Encendido, puede ver y cambiar tus bots: enciéndelo solo si confías en quien lo hizo.</p>
							<button type="button" class="settings-button" onclick={() => (trusting = undefined)}>Cancelar</button>
							<button type="button" class="settings-button primary" disabled={busy === plugin.id} onclick={() => doing(plugin.id, () => go.plugins.turn(plugin.id, true))}>Encender</button>
						</div>
					{:else if removing === plugin.id}
						<div class="asking">
							<p>¿Quitar «{plugin.name}»? Se borra también lo que guardó.</p>
							<button type="button" class="settings-button" onclick={() => (removing = undefined)}>Cancelar</button>
							<button type="button" class="settings-button" disabled={busy === plugin.id} onclick={() => doing(plugin.id, () => go.plugins.remove(plugin.id))}>Quitar</button>
						</div>
					{/if}
				</li>
			{/each}
		</ul>
	{:else}
		<p class="settings-note">Aún no hay ninguno.</p>
	{/if}
	{#if problem}<p class="settings-note" role="alert">{problem}</p>{/if}
</section>

<section class="settings-part">
	<h3 class="settings-heading">Añadir uno</h3>
	{#if placing.owned}
		<p class="settings-description">Pega el enlace donde lo publicó quien lo hizo: el de su repositorio de GitHub, o el de la carpeta con su plugin.json.</p>
		<form class="adding" onsubmit={add}>
			<input class="link" type="url" bind:value={link} placeholder="https://github.com/alguien/su-plugin" maxlength="500" aria-label="Enlace de un plugin" disabled={busy === 'add'} />
			<button type="submit" class="settings-button primary" disabled={busy === 'add' || !link.trim()}>{busy === 'add' ? 'Añadiendo…' : 'Añadir'}</button>
		</form>
	{:else}
		<p class="settings-description">Los plugins de «{placing.name}» los añade y los enciende quien creó el negocio.</p>
	{/if}
</section>

<style>
	/* Lo que se pregunta antes de encender o quitar uno va debajo de su línea, a todo su ancho. */
	.plugin {
		flex-wrap: wrap;
	}
	.asking {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.5rem;
		flex-basis: 100%;
		padding-top: 0.25rem;

		& p {
			flex: 1 1 14rem;
			min-width: 0;
			color: var(--color-muted);
			font-size: 0.8125rem;
			line-height: 1.45;
		}
	}
	.adding {
		display: flex;
		gap: 0.5rem;
		margin-top: 0.75rem;
	}
	.link {
		flex: 1;
		min-width: 0;
		height: 2.25rem;
		padding: 0 0.75rem;
		border: 1px solid var(--color-line);
		border-radius: var(--round-sm);
		background: var(--color-card);
		color: var(--color-ink);
		font: inherit;
		font-size: 0.875rem;

		&::placeholder {
			color: var(--color-muted);
		}
		&:focus-visible {
			outline: 2px solid var(--color-ink);
			outline-offset: 1px;
		}
	}
</style>
