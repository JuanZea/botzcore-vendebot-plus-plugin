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
	// Qué plugins se tienen es de la cuenta: dentro de un negocio se usan los de su dueño.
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
		if (on && !plugin.official) return void (trusting = plugin.id);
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
	<p class="settings-description">Un plugin le añade algo a Vendebot sin ser parte de él. Cada uno se enciende por separado, y solo para ti.</p>
	{#if plugging.list.length}
		<ul class="settings-rows">
			{#each plugging.list as plugin (plugin.id)}
				<li class="settings-row plugin">
					<span class="settings-row-icon"><Puzzle size={16} strokeWidth={1.75} /></span>
					<div class="settings-row-what">
						<p class="settings-row-name">{plugin.name}</p>
						<p class="settings-row-aside">{plugin.description} · {plugin.version}{plugin.official ? '' : ' · de terceros'}</p>
					</div>
					{#if placing.home && !plugin.official && !plugin.on}
						<button type="button" class="settings-button" disabled={busy === plugin.id} onclick={() => (removing = plugin.id)}>Quitar</button>
					{/if}
					<!-- Encendido también mientras se lee el aviso de uno de terceros: cancelarlo lo devuelve. -->
					<Switch bind:checked={() => plugin.on || trusting === plugin.id, (on) => turn(plugin, on)} disabled={busy === plugin.id || !placing.home} label="Encender {plugin.name}" />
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
	{#if placing.home}
		<p class="settings-description">Pega el enlace donde lo publicó quien lo hizo: el de su repositorio de GitHub, o el de la carpeta con su plugin.json.</p>
		<form class="adding" onsubmit={add}>
			<input class="link" type="url" bind:value={link} placeholder="https://github.com/alguien/su-plugin" maxlength="500" aria-label="Enlace de un plugin" disabled={busy === 'add'} />
			<button type="submit" class="settings-button primary" disabled={busy === 'add' || !link.trim()}>{busy === 'add' ? 'Añadiendo…' : 'Añadir'}</button>
		</form>
	{:else}
		<p class="settings-description">En «{placing.name}» se usan los plugins de su dueño. Se añaden y se encienden desde el espacio personal.</p>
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
