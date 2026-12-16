<script lang="ts">
	import { Button, EngineName, MachinesView, RustMark, Skeleton } from '@botzcore/ui';
	import ExternalLink from '@lucide/svelte/icons/external-link';
	import { untrack, type Snippet } from 'svelte';
	import { getGo } from '#lib/go.ts';
	import type { Door } from '../../kit.ts';

	// Las máquinas de la persona, como las enseña toda app de botzcore (MachinesView, de @botzcore/ui), contadas con lo
	// que el cliente de botzcore dice de ellas (`machinesOf`, `gaugesOf`): cada equipo con un motor suyo, en su tarjeta, y
	// cómo le ha ido al que se mira. Lo que se le hace a un motor (actualizarlo, instalar el primero, olvidar uno) es de
	// botzcore: junto al que se mira, el camino hasta allí.
	let { shown }: { shown: boolean } = $props();
	const go = getGo();

	let door = $state.raw<Door>();
	$effect(() => go.door.watch((now) => (door = now)));

	// Plus habla también con el motor de este mismo equipo (shell/heart), así que este equipo es una de las tarjetas.
	let picked = $state<string>();
	const looked = $derived(door?.client.machinesOf({ engines: door.lines, device: door.client.deviceOf(navigator.userAgent), picked }));
	const engine = $derived(looked?.engine);
	const on = $derived(!!looked?.on);

	let span = $state(5 * 60_000);
	let past = $state.raw<ReturnType<Door['client']['pastOf']>>({ keeps: false, samples: [] });
	$effect(() => {
		const machine = looked?.machine;
		const at = looked?.shown;
		const client = door?.client;
		if (machine && at && client) untrack(() => (past = client.pastOf(past, machine, at)));
	});

	// El que se mira se vigila al elegirlo y cada tanto, mientras la sección está a la vista.
	$effect(() => {
		const watched = engine;
		const client = door?.client;
		if (!shown || !on || !watched || !client) return;
		const since = () => (looked ? client.sinceOf(past, looked.shown) : undefined);
		untrack(() => void watched.watch(since()));
		const again = setInterval(() => void watched.watch(untrack(since)), 15_000);
		return () => clearInterval(again);
	});

	const refresh = () => Promise.all([on ? engine?.watch() : undefined, door?.lines.list()]);

	// Donde el navegador aún no deja a la página hablar con el motor de este equipo, se le pide.
	let allowing = $state(false);
	async function allow() {
		allowing = true;
		await go.bots.allow().catch(() => {});
		allowing = false;
	}
</script>

{#if door && looked?.slides.length}
	<MachinesView
		slides={looked.slides}
		shown={looked.shown}
		onpick={(id) => (picked = id)}
		description="Tus equipos con el motor de botzcore, que es quien guarda tus bots y los hace responder."
		now={door.lines.listed}
		{mark}
		beside={engine ? beside : undefined}
		onrefresh={refresh}
		bind:span
		keeps={past.keeps}
		gauges={door.client.gaugesOf(looked.machine, past, looked.shown, span)}
		theirs={looked.theirs}
	/>
{:else}
	<section class="settings-part">
		<h3 class="settings-heading">Máquinas</h3>
		<p class="settings-description">Tus equipos con el motor de botzcore, que es quien guarda tus bots y los hace responder.</p>
		{#if !door}
			<Skeleton width="100%" height="7rem" />
		{:else}
			<p class="settings-note">Aún no se ve ningún motor tuyo. Enciéndelo en tu equipo, o instálalo desde botzcore.</p>
			<div class="go"><Button look="primary" label="Conectar con este equipo" busy={allowing} onclick={allow} /></div>
		{/if}
	</section>
{/if}

{#snippet mark(size: number)}<RustMark {size} />{/snippet}

{#snippet beside(frame: Snippet<[Snippet]>)}
	{@render frame(seen)}
{/snippet}

{#snippet seen()}
	<div class="engine">
		<EngineName version={engine?.version} />
		<p class="settings-note">Cómo está su motor, actualizarlo o instalarlo en otra máquina se ve en botzcore.</p>
	</div>
	<div class="go">
		<Button icon={ExternalLink} label="Ver en botzcore" href={go.botzcore('settings/machines')} target="_blank" rel="noreferrer" />
	</div>
{/snippet}

<style>
	.engine {
		display: flex;
		flex-direction: column;
		gap: 0.375rem;
	}

	.go {
		margin-top: auto;
		padding-top: 0.75rem;
	}
</style>
