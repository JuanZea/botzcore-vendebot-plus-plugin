<script lang="ts">
	import { Tabs } from '@ark-ui/svelte/tabs';
	import { Button, Segments, SettingsDialog as Shell } from '@botzcore/ui';
	import { appearance } from '@botzcore/ui/look';
	import { resize, sizeNow, sizes } from '#lib/size.ts';
	import Database from '@lucide/svelte/icons/database';
	import ExternalLink from '@lucide/svelte/icons/external-link';
	import Ellipsis from '@lucide/svelte/icons/ellipsis';
	import Laptop from '@lucide/svelte/icons/laptop';
	import Palette from '@lucide/svelte/icons/palette';
	import Puzzle from '@lucide/svelte/icons/puzzle';
	import Sparkles from '@lucide/svelte/icons/sparkles';
	import User from '@lucide/svelte/icons/user';
	import Vault from '@lucide/svelte/icons/vault';
	import { getGo } from '#lib/go.ts';
	import { getReady } from '#lib/ready.svelte.ts';
	import { getSeeing } from '#lib/seen.svelte.ts';
	import DataSection from '../botzcore/data/DataSection.svelte';
	import BodiesSection from '../botzcore/providers/BodiesSection.svelte';
	import type { Asked, Found } from '../botzcore/providers/provided.ts';
	import AccountSection from '../botzcore/settings/AccountSection.svelte';
	import MachinesSection from '../botzcore/settings/MachinesSection.svelte';
	import PluginsSection from '../botzcore/settings/PluginsSection.svelte';
	import VaultSection from '../botzcore/vault/VaultSection.svelte';
	import type { Device, Harness, Logged } from '../kit.ts';

	// Los ajustes: una ventana sobre la página, con el mismo menú y el mismo contenido que los de botzcore y los de
	// Vendebot sin Plus (su pieza, de @botzcore/ui, y sus secciones, traídas a ../botzcore). Abierta mientras la dirección
	// es ajustes/…, en el apartado que diga (maquinas, proveedores, datos, boveda, plugins, apariencia, cuenta, mas).
	let { open: shown, section, onclose }: { open: boolean; section?: string; onclose: () => void } = $props();
	const go = getGo();
	const seeing = getSeeing();
	// Lo que cambie aquí de con qué responden, lo sabe el resto de Plus.
	const ready = getReady();
	const connected = $derived(seeing.open);

	const sections = {
		machines: { name: 'Máquinas', icon: Laptop },
		providers: { name: 'Proveedores', icon: Sparkles },
		data: { name: 'Datos', icon: Database },
		vault: { name: 'Bóveda', icon: Vault },
		plugins: { name: 'Plugins', icon: Puzzle },
		look: { name: 'Apariencia', icon: Palette },
		account: { name: 'Cuenta', icon: User },
		more: { name: 'Más', icon: Ellipsis }
	};
	type Section = keyof typeof sections;
	const first = 'machines' as Section;
	const named = { maquinas: 'machines', proveedores: 'providers', datos: 'data', boveda: 'vault', plugins: 'plugins', apariencia: 'look', cuenta: 'account', mas: 'more' } as const;
	const asked = $derived(named[section as keyof typeof named]);
	// El apartado a la vista, como lo dice la ventana.
	let current = $state<Section>('machines');
	$effect(() => {
		if (shown) current = asked ?? first;
	});

	// Máquinas: sus equipos con motor, como los lista botzcore: aquí solo para decir en cuál responden sus bots.
	let devices = $state<Device[]>([]);
	$effect(() => go.machine.watch((now) => (devices = now)));

	// Proveedores: los cuerpos de la máquina que guarda sus datos, que es donde responden sus bots.
	let found = $state<Found>();
	const keep = (bodies: Exclude<Found, 'unasked' | undefined>) => (ready.bodies = found = bodies);
	async function bodied() {
		try {
			keep(await go.machine.bodies());
		} catch {
			found = 'unasked';
		}
	}
	$effect(() => {
		if (shown && connected) void bodied();
	});
	const machine = $derived(devices.find((one) => one.data)?.name ?? devices[0]?.name ?? 'tu equipo');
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
	const remove = async (body: string) => void keep(await go.machine.disembody(body));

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
	// Y qué tan grande se ve todo: botones, menús y letras.
	let size = $state(sizeNow());
	let radius = $state(String(appearance.valueOf('radius')));
	function round(to: string) {
		appearance.show('radius', Number(to));
		appearance.keep({ ...appearance.told(), radius: Number(to) });
	}
</script>

<Shell open={shown} {asked} {first} {sections} onshow={(to) => (current = to as Section)} {onclose}>
	{#snippet title()}Ajustes{/snippet}

	{#snippet list(tab)}
		{#each Object.keys(sections) as id (id)}{@render tab(id as Section)}{/each}
	{/snippet}

	{#snippet panes()}
		<Tabs.Content value="machines" class="settings-pane">
			<MachinesSection shown={shown && current === 'machines'} />
		</Tabs.Content>

		<Tabs.Content value="providers" class="settings-pane">
			<section class="settings-part">
				<h3 class="settings-heading">Proveedores</h3>
				<p class="settings-description">Las cuentas de Claude Code, Codex o Copilot con que responden tus bots en «{machine}».</p>
				<BodiesSection engine={connected ? engine : undefined} {machine} found={connected ? found : 'unasked'} onmake={make} onremove={remove} onchanged={() => void bodied()} />
			</section>
		</Tabs.Content>

		<Tabs.Content value="data" class="settings-pane">
			<DataSection shown={shown && current === 'data'} />
		</Tabs.Content>

		<Tabs.Content value="vault" class="settings-pane">
			{#if shown && current === 'vault'}<VaultSection />{/if}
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
					<li class="settings-row">
						<div class="settings-row-what">
							<p class="settings-row-name">Tamaño</p>
							<p class="settings-row-aside">De los botones, los menús y las letras</p>
						</div>
						<Segments bind:value={size} options={sizes} label="Tamaño" onchange={resize} />
					</li>
				</ul>
			</section>
		</Tabs.Content>

		<Tabs.Content value="account" class="settings-pane">
			<AccountSection shown={shown && current === 'account'} />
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
						<Button size="small" look="bordered" icon={ExternalLink} label="Abrir" href={go.botzcore('settings/data')} target="_blank" rel="noreferrer" />
					</li>
					<li class="settings-row">
						<div class="settings-row-what">
							<p class="settings-row-name">Ajustes de botzcore</p>
							<p class="settings-row-aside">Se abren en otra pestaña</p>
						</div>
						<Button size="small" look="bordered" icon={ExternalLink} label="Abrir" href={go.botzcore('settings')} target="_blank" rel="noreferrer" />
					</li>
				</ul>
			</section>
		</Tabs.Content>
	{/snippet}
</Shell>
