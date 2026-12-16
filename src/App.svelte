<script lang="ts">
	import { EnvironmentProvider } from '@ark-ui/svelte';
	import MessageSquare from '@lucide/svelte/icons/message-square';
	import PanelLeft from '@lucide/svelte/icons/panel-left';
	import X from '@lucide/svelte/icons/x';
	import { tick } from 'svelte';
	import { MediaQuery } from 'svelte/reactivity';
	import Gate from '#lib/components/Gate.svelte';
	import Sidebar from '#lib/components/Sidebar.svelte';
	import Topbar from '#lib/components/Topbar.svelte';
	import { setGo, type Go } from '#lib/go.ts';
	import { Logo, setLogo } from '#lib/logo.svelte.ts';
	import { Main, setMain } from '#lib/main.svelte.ts';
	import { Models, setModels } from '#lib/models.svelte.ts';
	import { allItems, sectionOf } from '#lib/nav.ts';
	import { Placing, setPlacing } from '#lib/places.svelte.ts';
	import { Plugging, setPlugging } from '#lib/plugged.svelte.ts';
	import PluginPlace from '#lib/components/PluginPlace.svelte';
	import { Ready, setReady } from '#lib/ready.svelte.ts';
	import { Seeing, setSeeing } from '#lib/seen.svelte.ts';
	import Inicio from './pages/Inicio.svelte';
	import Conversaciones from './pages/Conversaciones.svelte';
	import Pendientes from './pages/Pendientes.svelte';
	import Bots from './pages/Bots.svelte';
	import Ajustes from './pages/Ajustes.svelte';
	import Integraciones from './pages/Integraciones.svelte';
	import Seccion from './pages/Seccion.svelte';

	// Vendebot Plus a página entera: su lateral, su barra y la sección que dice la dirección.
	let { path: from, go, root }: { path: string; go: Go; root: ShadowRoot } = $props();
	// Lo de Vendebot, leído siempre del kit que dio: cada componente lo toma del contexto.
	const kit = new Proxy({} as Go, { get: (_, key) => go[key as keyof Go] });
	setGo(kit);
	// Los bots y con qué responden, una vez para todo Plus.
	const seeing = new Seeing(kit);
	setSeeing(seeing);
	// Si pueden responder: si hay una cuenta de Claude con sesión donde responden.
	setReady(new Ready(kit, seeing));
	setModels(new Models(kit));
	// Cuál de sus bots está a cargo de las ventas.
	setMain(new Main(kit));
	// Sus negocios, y en cuál está.
	const placing = new Placing(kit);
	setPlacing(placing);
	// El logo del negocio en que está.
	setLogo(new Logo(kit, placing));
	// Sus plugins para Vendebot: cada uno, con su página donde la dirección es su nombre.
	const plugging = new Plugging(kit);
	setPlugging(plugging);

	// Dónde está la página: Vendebot lo dice cada vez que cambia, sin volver a pintar Plus.
	// svelte-ignore state_referenced_locally
	let path = $state(from);
	$effect(() => kit.where((now) => (path = now)));

	// En el móvil la navegación es un cajón que se abre desde la barra.
	let open = $state(false);
	let menuButton = $state<HTMLButtonElement>();
	let closeButton = $state<HTMLButtonElement>();
	const desktop = new MediaQuery('(width >= 64rem)');

	async function openMenu() {
		open = true;
		await tick();
		closeButton?.focus();
	}

	async function closeMenu(restoreFocus = true) {
		open = false;
		await tick();
		if (restoreFocus) menuButton?.focus();
	}

	$effect(() => {
		void path;
		void desktop.current;
		open = false;
	});
	// Los ajustes son una ventana sobre la página en que se estaba: la dirección ajustes/… la abre, y bajo ella sigue lo de antes.
	const settings = $derived(sectionOf(path) === 'ajustes');
	let behind = $state('');
	$effect(() => {
		if (!settings) behind = path;
	});
	/** Lo que se ve en la página: lo de la dirección, o lo de antes mientras los ajustes están abiertos. */
	// Si se abrió la bóveda desde un bot, queda su página debajo para que solo haya una ventana de ajustes a la vez.
	const view = $derived(settings ? behind.replace(/^(bots\/[^/]+)\/ajustes$/, '$1') : path);
	const section = $derived(sectionOf(view));
	const item = $derived(allItems.find((one) => one.path === section));
	const pages = { '': Inicio, conversaciones: Conversaciones, pendientes: Pendientes, bots: Bots, integraciones: Integraciones } as const;
	const Page = $derived(pages[section as keyof typeof pages]);
	// Lo que no es de Plus puede ser de un plugin encendido: su página.
	const plugin = $derived(section in pages ? undefined : plugging.paged(section));

	// Junto a la página de un plugin, donde hay sitio, la conversación con el bot principal: se le habla mientras se ve
	// lo que el plugin enseña (su navegador, su bandeja). Se cierra y se abre, y se recuerda.
	const roomy = new MediaQuery('(width >= 80rem)');
	const besideKept = 'vendebot-plus-chat-beside';
	let beside = $state(localStorage.getItem(besideKept) !== 'closed');
	$effect(() => localStorage.setItem(besideKept, beside ? 'open' : 'closed'));
	// Y ahí lo que el plugin enseña es lo primero: el menú de Plus se recoge en un canto estrecho, de donde se vuelve a
	// sacar (y se recuerda), para que su pantalla tenga casi todo el ancho.
	const menuKept = 'vendebot-plus-plugin-menu';
	let menu = $state(localStorage.getItem(menuKept) === 'open');
	$effect(() => localStorage.setItem(menuKept, menu ? 'open' : 'closed'));
	const tucked = $derived(!!plugin && roomy.current && !menu);
</script>

<svelte:window onkeydown={(event) => {
	if (open && event.key === 'Escape' && !event.defaultPrevented) void closeMenu();
}} />

<!-- Las piezas de botzcore (Ark UI bajo ellas) viven en la sombra de Plus: así lo saben, para sus menús y consejos. -->
<EnvironmentProvider value={() => root}>

<!-- Sin haber entrado no se enseña Vendebot, sino por dónde se entra; y hasta saber si entró, solo su marca. -->
{#if seeing.seen.standing === 'out' || seeing.seen.standing === 'starting'}
	<Gate waiting={seeing.seen.standing === 'starting'} />
{:else}
<div class="plus plus-screen relative flex">
	<!-- Lateral fijo en escritorio -->
	<div class={['hidden w-[var(--side)] shrink-0', !tucked && 'lg:block']}>
		<Sidebar {path} />
	</div>

	<!-- Cajón en móvil: una hoja que se levanta sobre la página -->
	{#if open && !desktop.current}
		<button class="absolute inset-0 z-40 bg-[var(--scrim)] lg:hidden" tabindex="-1" aria-label="Cerrar menú al tocar afuera" onclick={() => void closeMenu()}></button>
		<div id="plus-menu" class="plus-drawer absolute z-50 flex flex-col rounded-[var(--radius)] bg-page shadow-[var(--paper-raised)] lg:hidden" role="dialog" aria-modal="true" aria-label="Menú de Vendebot">
			<Sidebar {path} onnavigate={() => void closeMenu(false)}>
				{#snippet end()}
					<button class="icon-btn" bind:this={closeButton} aria-label="Cerrar menú" onclick={() => void closeMenu()}><X class="size-5" /></button>
				{/snippet}
			</Sidebar>
		</div>
	{/if}

	<div class="flex min-w-0 flex-1 flex-col" inert={open && !desktop.current}>
		<!-- En Inicio, en Bots y en la página de un plugin, donde hay lateral, no hay barra: solo la conversación. El tema se cambia en la barra de Vendebot. En el móvil sigue, que de ella sale el menú. -->
		<div class={section === '' || section === 'bots' || section === 'pendientes' || plugin ? 'lg:hidden' : 'contents'}>
			<Topbar onmenu={openMenu} menuOpen={open} bind:menuButton title={item?.label ?? plugin?.name ?? 'VendeBot'} />
		</div>
		<main class="min-h-0 min-w-0 flex-1 overflow-y-auto overscroll-y-contain">
			{#if Page}
				{#if Page === Bots}
					<Bots path={view} />
				{:else if Page === Conversaciones}
					<Conversaciones path={view} />
				{:else}
					<Page />
				{/if}
			{:else if plugin}
				<div class="flex h-full min-h-0">
					{#if roomy.current}
						<!-- El canto: qué se ve junto a lo del plugin. Cada botón dice si lo suyo está a la vista. -->
						<div class="flex shrink-0 flex-col gap-1 border-r border-line p-1.5" role="toolbar" aria-label="Qué se ve junto a {plugin.name}" aria-orientation="vertical">
							<button class="icon-btn" class:on={menu} aria-pressed={menu} onclick={() => (menu = !menu)} aria-label={menu ? 'Recoger el menú' : 'Mostrar el menú'} title={menu ? 'Recoger el menú' : 'Mostrar el menú'}><PanelLeft class="size-4" /></button>
							<button class="icon-btn" class:on={beside} aria-pressed={beside} onclick={() => (beside = !beside)} aria-label={beside ? 'Ocultar la conversación' : 'Conversar con tu bot aquí al lado'} title={beside ? 'Ocultar la conversación' : 'Conversar con tu bot aquí al lado'}><MessageSquare class="size-4" /></button>
						</div>
						{#if beside}
							<aside class="flex w-[22rem] shrink-0 flex-col border-r border-line" aria-label="Conversación con tu bot">
								<Inicio beside />
							</aside>
						{/if}
					{/if}
					<div class="min-h-0 min-w-0 flex-1 overflow-y-auto overscroll-y-contain">
						{#key plugin.id}<PluginPlace id={plugin.id} place="page" path={view.split('/').filter(Boolean).slice(1).join('/')} />{/key}
					</div>
				</div>
			{:else}
				<Seccion label={item?.label} />
			{/if}
		</main>
	</div>
</div>
<Ajustes open={settings} section={path.split('/').filter(Boolean)[1]} onclose={() => kit.open(behind)} />
{/if}
</EnvironmentProvider>

<style>
	/* En el canto, el botón de lo que está a la vista se ve pulsado. */
	.on {
		background-color: color-mix(in oklab, var(--color-ink) 8%, transparent);
		color: var(--color-ink);
	}
</style>
