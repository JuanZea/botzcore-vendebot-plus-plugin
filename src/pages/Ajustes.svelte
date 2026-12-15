<script lang="ts">
	import { Tabs } from '@ark-ui/svelte/tabs';
	import { Segments, SettingsDialog as Shell } from '@botzcore/ui';
	import { appearance } from '@botzcore/ui/look';
	import ChartColumn from '@lucide/svelte/icons/chart-column';
	import Database from '@lucide/svelte/icons/database';
	import Ellipsis from '@lucide/svelte/icons/ellipsis';
	import Laptop from '@lucide/svelte/icons/laptop';
	import Palette from '@lucide/svelte/icons/palette';
	import Puzzle from '@lucide/svelte/icons/puzzle';
	import Sparkles from '@lucide/svelte/icons/sparkles';
	import User from '@lucide/svelte/icons/user';
	import { getGo } from '#lib/go.ts';
	import { getModels } from '#lib/models.svelte.ts';
	import { getPlacing } from '#lib/places.svelte.ts';
	import { getReady } from '#lib/ready.svelte.ts';
	import { getSeeing } from '#lib/seen.svelte.ts';
	import DataSection from '../botzcore/data/DataSection.svelte';
	import BodiesSection from '../botzcore/providers/BodiesSection.svelte';
	import type { Asked, Found } from '../botzcore/providers/provided.ts';
	import PluginsSection from '../botzcore/settings/PluginsSection.svelte';
	import UsageSection from '../botzcore/usage/UsageSection.svelte';
	import type { Device, Harness, Logged } from '../kit.ts';

	// Los ajustes: una ventana sobre la página, con el mismo menú y el mismo contenido que los de botzcore y los de
	// Vendebot sin Plus (su pieza, de @botzcore/ui, y sus secciones, traídas a ../botzcore). Abierta mientras la dirección
	// es ajustes/…, en el apartado que diga (maquinas, proveedores, consumo, datos, plugins, apariencia, cuenta, mas).
	let { open: shown, section, onclose }: { open: boolean; section?: string; onclose: () => void } = $props();
	const go = getGo();
	const seeing = getSeeing();
	const placing = getPlacing();
	// Lo que cambie aquí de con qué responden, lo sabe el resto de Plus.
	const ready = getReady();
	const models = getModels();
	const connected = $derived(seeing.open);

	const sections = {
		machines: { name: 'Máquinas', icon: Laptop },
		providers: { name: 'Proveedores', icon: Sparkles },
		usage: { name: 'Consumo', icon: ChartColumn },
		data: { name: 'Datos', icon: Database },
		plugins: { name: 'Plugins', icon: Puzzle },
		look: { name: 'Apariencia', icon: Palette },
		account: { name: 'Cuenta', icon: User },
		more: { name: 'Más', icon: Ellipsis }
	};
	type Section = keyof typeof sections;
	const first = 'machines' as Section;
	const named = { maquinas: 'machines', proveedores: 'providers', consumo: 'usage', datos: 'data', plugins: 'plugins', apariencia: 'look', cuenta: 'account', mas: 'more' } as const;
	const asked = $derived(named[section as keyof typeof named]);
	// El apartado a la vista, como lo dice la ventana.
	let current = $state<Section>('machines');
	$effect(() => {
		if (shown) current = asked ?? first;
	});

	// Máquinas: sus equipos con motor, como los lista botzcore, y cómo está cada uno, preguntado mientras se mira.
	let devices = $state<Device[]>([]);
	$effect(() => go.machine.watch((now) => (devices = now)));
	const online = $derived(devices.filter((one) => one.online).length);
	$effect(() => {
		if (!shown || current !== 'machines') return;
		// Otra vez cuando una línea se abre: leído aquí para que así sea.
		void online;
		go.machine.gauge();
		const again = setInterval(() => go.machine.gauge(), 5_000);
		return () => clearInterval(again);
	});
	const percent = (part: number) => `${Math.round(part)}%`;
	const gigas = (bytes: number) => `${(bytes / 1024 ** 3).toLocaleString('es', { maximumFractionDigits: 1 })} GB`;
	const osName = (os: string) => ({ windows: 'Windows', macos: 'macOS', linux: 'Linux' })[os] ?? os;
	let allowing = $state(false);
	async function allow() {
		allowing = true;
		await go.bots.allow().catch(() => {});
		allowing = false;
	}

	// Proveedores: los cuerpos de la máquina que guarda sus datos, que es donde responden sus bots.
	let found = $state<Found>();
	const keeper = $derived(devices.find((one) => one.data));
	const keeperId = $derived(keeper?.id);
	const keep = (bodies: Exclude<Found, 'unasked' | undefined>) => (ready.bodies = found = bodies);
	let readingBodies = 0;
	async function bodied() {
		const request = ++readingBodies;
		try {
			const bodies = await go.machine.bodies();
			if (request === readingBodies) keep(bodies);
		} catch {
			if (request === readingBodies) found = 'unasked';
		}
	}
	$effect(() => {
		void keeperId;
		if (!shown || !connected) return;
		found = undefined;
		void bodied();
		return () => { readingBodies++; };
	});
	const machine = $derived(keeper?.name ?? devices[0]?.name ?? 'tu equipo');
	// Cómo terminó el último inicio de sesión de una cuenta, como lo dice su motor: lo oye la sección de cuentas.
	let logged = $state.raw<Logged>();
	$effect(() => go.machine.logged((ended) => (logged = ended)));
	/** Lo hecho, o por qué no, en palabras para quien lo lee: como la sección de cuentas lo espera de un motor. */
	const tried = async <T,>(doing: Promise<T>): Promise<{ given: T } | { refused: string }> => {
		try {
			return { given: await doing };
		} catch (wrong) {
			return { refused: wrong instanceof Error ? wrong.message : 'No se pudo preguntar al motor.' };
		}
	};
	/** Lo que la sección de cuentas le pide a esa máquina: aquí, por Vendebot. */
	const engine: Asked = {
		login: (body, keyed) => tried(go.machine.login(body, keyed)),
		paste: async (body, code) => {
			const given = await tried(go.machine.paste(body, code));
			return 'refused' in given ? given.refused : undefined;
		},
		unlogin: (body) => go.machine.unlogin(body),
		key: (body, key) => tried(go.machine.key(body, key)),
		logout: (body) => tried(go.machine.logout(body)),
		get logged() {
			return logged;
		}
	};
	/** Añade una cuenta ahí: la que se añadió, para iniciar sesión en ella enseguida. */
	const make = async (name: string, harness: Harness) => {
		const before = new Set((found && found !== 'unasked' ? found : []).map((one) => one.id));
		const after = await go.machine.embody(name, harness);
		keep(after);
		return after.find((one) => !before.has(one.id));
	};
	const remove = async (body: string) => {
		keep(await go.machine.disembody(body));
		models.forget(body);
	};
	function changed(body: string) {
		models.forget(body);
		void bodied();
	}

	// Apariencia: el tema, que es el de botzcore y el mismo en todas sus apps; y cuánto se redondean las esquinas, que
	// se guarda en este navegador, como en Vendebot sin Plus.
	const themes = [
		{ value: 'light', label: 'Claro' },
		{ value: 'dark', label: 'Oscuro' }
	] as const;
	let worn = $state(go.theme.worn());
	$effect(() => {
		// Pudo cambiarse desde la barra mientras la ventana estaba cerrada.
		if (shown && current === 'look') worn = go.theme.worn();
	});
	const corners = [
		{ value: '0', label: 'Rectas' },
		{ value: '0.625', label: 'Suaves' },
		{ value: '1.25', label: 'Redondas' }
	] as const;
	let radius = $state(String(appearance.valueOf('radius')));
	function round(to: string) {
		appearance.show('radius', Number(to));
		appearance.keep({ ...appearance.told(), radius: Number(to) });
	}

	// Cuenta: con la que se entró, que es la de botzcore; y salir.
	let leaving = $state(false);
	let trouble = $state('');
	async function leave() {
		leaving = true;
		trouble = '';
		try {
			await go.account.leave();
		} catch (wrong) {
			trouble = wrong instanceof Error ? wrong.message : 'No se pudo salir.';
			leaving = false;
		}
	}
</script>

<Shell open={shown} {asked} {first} {sections} onshow={(to) => (current = to as Section)} {onclose}>
	{#snippet title()}Ajustes{/snippet}

	{#snippet list(tab)}
		{#each Object.keys(sections) as id (id)}{@render tab(id as Section)}{/each}
	{/snippet}

	{#snippet panes()}
		<Tabs.Content value="machines" class="settings-pane">
			<section class="settings-part">
				<h3 class="settings-heading">Máquinas</h3>
				<p class="settings-description">Tus equipos con el motor de botzcore, que es quien guarda tus bots y los hace responder.</p>
				{#if devices.length}
					<ul class="machines">
						{#each devices as device (device.id)}
							{@const gauges = device.online ? device.gauges : undefined}
							<li class="machine">
								<div class="machine-top">
									<span class="machine-icon"><Laptop size={16} strokeWidth={1.75} /></span>
									<div class="settings-row-what">
										<p class="settings-row-name">{device.name}</p>
										<p class="settings-row-aside">{[osName(device.os), device.version && `motor ${device.version}`, device.data && 'guarda tus datos'].filter(Boolean).join(' · ')}</p>
									</div>
									<span class="state" data-on={device.online}>{device.online ? 'En línea' : 'Sin conexión'}</span>
								</div>
								<div class="gauges" data-shown={Boolean(gauges)}>
									{#if gauges}
										<div class="gauge">
											<p class="gauge-name">Procesador</p>
											<p class="gauge-value">{percent(gauges.busy)}</p>
											<div class="bar"><i style:width={percent(gauges.busy)}></i></div>
											<p class="gauge-aside">{gauges.cores} hilos</p>
										</div>
										{#each [{ name: 'Memoria', room: gauges.memory }, { name: 'Disco', room: gauges.disk }] as { name, room } (name)}
											{#if room}
												{@const full = percent((room.used / room.all) * 100)}
												<div class="gauge">
													<p class="gauge-name">{name}</p>
													<p class="gauge-value">{full}</p>
													<div class="bar"><i style:width={full}></i></div>
													<p class="gauge-aside">{gigas(room.used)} de {gigas(room.all)}</p>
												</div>
											{/if}
										{/each}
									{/if}
								</div>
							</li>
						{/each}
					</ul>
				{:else if seeing.seen.standing === 'unasked'}
					<!-- El navegador no deja a una página hablar con este equipo hasta que la persona lo permite. -->
					<ul class="settings-rows">
						<li class="settings-row">
							<span class="settings-row-icon"><Laptop size={16} strokeWidth={1.75} /></span>
							<div class="settings-row-what">
								<p class="settings-row-name">Este equipo</p>
								<p class="settings-row-aside">Dale permiso a esta página para hablar con su motor</p>
							</div>
							<button type="button" class="settings-button primary" disabled={allowing} onclick={allow}>Conectar</button>
						</li>
					</ul>
				{:else}
					<p class="settings-note">{seeing.seen.standing === 'away' ? 'No se alcanza ningún motor. Enciéndelo en tu equipo, o instálalo desde botzcore.' : 'Preguntando a botzcore por tus máquinas…'}</p>
				{/if}
			</section>
		</Tabs.Content>

		<Tabs.Content value="providers" class="settings-pane">
			<section class="settings-part">
				<h3 class="settings-heading">Proveedores</h3>
				<p class="settings-description">Las cuentas de Claude Code, Codex o Copilot con que responden tus bots en «{machine}».</p>
				<BodiesSection engine={connected ? engine : undefined} {machine} found={connected ? found : 'unasked'} onmake={make} onremove={remove} onchanged={changed} />
			</section>
		</Tabs.Content>

		<Tabs.Content value="usage" class="settings-pane">
			{#if shown && current === 'usage'}
				<UsageSection {connected} machine={keeperId} bodies={Array.isArray(found) ? found : undefined} />
			{/if}
		</Tabs.Content>

		<Tabs.Content value="data" class="settings-pane">
			<DataSection shown={shown && current === 'data'} />
		</Tabs.Content>

		<Tabs.Content value="plugins" class="settings-pane">
			<PluginsSection />
		</Tabs.Content>

		<Tabs.Content value="look" class="settings-pane">
			<section class="settings-part">
				<h3 class="settings-heading">Apariencia</h3>
				<p class="settings-description">Cómo se ve Vendebot en este navegador.</p>
				<ul class="settings-rows">
					<li class="settings-row">
						<div class="settings-row-what">
							<p class="settings-row-name">Tema</p>
							<p class="settings-row-aside">El mismo en botzcore y en todas sus apps</p>
						</div>
						<Segments bind:value={worn} options={themes} label="Tema" onchange={(to) => go.theme.wear(to as 'light' | 'dark')} />
					</li>
					<li class="settings-row">
						<div class="settings-row-what">
							<p class="settings-row-name">Esquinas</p>
							<p class="settings-row-aside">Cuánto se redondean las cajas y los botones</p>
						</div>
						<Segments bind:value={radius} options={corners} label="Esquinas" onchange={round} />
					</li>
				</ul>
			</section>
		</Tabs.Content>

		<Tabs.Content value="account" class="settings-pane">
			<section class="settings-part">
				<h3 class="settings-heading">Cuenta</h3>
				<p class="settings-description">Con la que entraste en botzcore, que es la misma en todas sus apps.</p>
				<ul class="settings-rows">
					<li class="settings-row">
						<div class="settings-row-what">
							<p class="settings-row-name">{placing.known?.account ?? '…'}</p>
							<p class="settings-row-aside">Salir cierra la sesión en botzcore y en todas sus apps</p>
						</div>
						<button type="button" class="settings-button" disabled={leaving} onclick={leave}>Salir</button>
					</li>
				</ul>
				{#if trouble}<p class="settings-note" role="alert">{trouble}</p>{/if}
			</section>
		</Tabs.Content>

		<Tabs.Content value="more" class="settings-pane">
			<section class="settings-part">
				<h3 class="settings-heading">Más en botzcore</h3>
				<p class="settings-description">Mudar tus datos a otro equipo o a un almacén, instalar el motor en otro equipo y el equipo de cada negocio se llevan en botzcore.</p>
				<ul class="settings-rows">
					<li class="settings-row">
						<div class="settings-row-what">
							<p class="settings-row-name">Mudar tus datos</p>
							<p class="settings-row-aside">Llevar tus bots y lo que guardan a otro equipo tuyo o a un almacén</p>
						</div>
						<a class="settings-button" href={go.botzcore('settings/data')} target="_blank" rel="noreferrer">Abrir</a>
					</li>
					<li class="settings-row">
						<div class="settings-row-what">
							<p class="settings-row-name">Ajustes de botzcore</p>
							<p class="settings-row-aside">Se abren en otra pestaña</p>
						</div>
						<a class="settings-button" href={go.botzcore('settings')} target="_blank" rel="noreferrer">Abrir</a>
					</li>
				</ul>
			</section>
		</Tabs.Content>
	{/snippet}
</Shell>

<style>
	/* Las máquinas, como las pinta Vendebot sin Plus (src/settings/Settings.svelte en su repositorio). */
	.machines {
		display: flex;
		flex-direction: column;
		gap: 0.75rem;
		margin-top: 1rem;
	}
	.machine {
		border: 1px solid var(--color-line);
		border-radius: var(--round-md);
		background: var(--color-card);
		overflow: hidden;
	}
	.machine-top {
		display: flex;
		align-items: center;
		gap: 0.75rem;
		padding: 0.75rem 0.875rem;
	}
	.machine-icon {
		display: grid;
		place-items: center;
		width: 2rem;
		height: 2rem;
		border: 1px solid var(--color-line);
		border-radius: var(--round-sm);
		color: var(--color-muted);
	}
	.state {
		margin-left: auto;
		display: inline-flex;
		align-items: center;
		gap: 0.4rem;
		font-size: 0.75rem;
		color: var(--color-muted);
		white-space: nowrap;
		transition: color 0.3s var(--ease-fluid);
	}
	.state::before {
		content: '';
		width: 0.4rem;
		height: 0.4rem;
		border-radius: 50%;
		background: currentColor;
		opacity: 0.6;
	}
	.state[data-on='true'] {
		color: var(--color-good);
	}
	.gauges {
		display: grid;
		grid-template-columns: repeat(3, 1fr);
		border-top: 1px solid transparent;
		max-height: 0;
		opacity: 0;
		transition:
			max-height 0.4s var(--ease-fluid),
			opacity 0.4s var(--ease-fluid),
			border-color 0.4s var(--ease-fluid);
	}
	.gauges[data-shown='true'] {
		max-height: 8rem;
		opacity: 1;
		border-top-color: var(--color-line);
	}
	.gauge {
		padding: 0.75rem 0.875rem;
	}
	.gauge + .gauge {
		border-left: 1px solid var(--color-line);
	}
	.gauge-name,
	.gauge-aside {
		font-size: 0.75rem;
		color: var(--color-muted);
	}
	.gauge-value {
		font-size: 1.125rem;
		font-weight: 600;
		margin: 0.15rem 0 0.4rem;
		font-variant-numeric: tabular-nums;
	}
	.bar {
		height: 3px;
		border-radius: 2px;
		background: var(--color-line);
		margin-bottom: 0.4rem;
		overflow: hidden;
	}
	.bar i {
		display: block;
		height: 100%;
		background: var(--color-ink);
		border-radius: inherit;
		transition: width 0.6s var(--ease-fluid);
	}
</style>
