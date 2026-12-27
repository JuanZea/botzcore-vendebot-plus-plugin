<script lang="ts">
	import { afterNavigate, goto, onNavigate } from '$app/navigation';
	import { onMount, untrack, type Component } from 'svelte';
	import { page } from '$app/state';
	import { Bar, ThemeToggle, ToolButton, Ways } from '@botzcore/ui';
	import { rememberPress, scrollbars } from '@botzcore/ui/look';
	import LogOut from '@lucide/svelte/icons/log-out';
	import PanelLeft from '@lucide/svelte/icons/panel-left';
	import Search from '@lucide/svelte/icons/search';
	import { agenda } from './crm/agenda.svelte';
	import { crm } from './crm/crm.svelte';
	import { sweep } from './crm/files';
	import { places } from './crm/places.svelte';
	import DealForm from './ui/DealForm.svelte';
	import Dock from './ui/Dock.svelte';
	import Finder from './ui/Finder.svelte';
	import JobForm from './ui/JobForm.svelte';
	import NewTalk from './ui/NewTalk.svelte';
	import CallMini from './ui/CallMini.svelte';
	import CallScreen from './ui/CallScreen.svelte';
	import CampaignForm from './ui/CampaignForm.svelte';
	import NewBot from './ui/NewBot.svelte';
	import PostForm from './ui/PostForm.svelte';
	import OrderForm from './ui/OrderForm.svelte';
	import ProductForm from './ui/ProductForm.svelte';
	import Join from './ui/Join.svelte';
	import Consult from './ui/Consult.svelte';
	import Sending from './ui/Sending.svelte';
	import PlaceMenu from './ui/PlaceMenu.svelte';
	import Settings from './ui/Settings.svelte';
	import Side from './ui/Side.svelte';
	import TabBar from './ui/TabBar.svelte';
	import TopBar from './ui/TopBar.svelte';
	import Undo from './ui/Undo.svelte';
	import { tint } from './ui/looks.svelte';
	import PortraitMaker from './ui/PortraitMaker.svelte';
	import { watchInk } from './ui/portraits.svelte';
	import { glide } from './ui/glide.svelte';
	import { shell } from './ui/shell.svelte';
	import { followProblems } from './ui/shown';
	import './styles/plus.css';
	import Anuncios from './pages/Anuncios.svelte';
	import Bots from './pages/Bots.svelte';
	import Catalogo from './pages/Catalogo.svelte';
	import Contactos from './pages/Contactos.svelte';
	import Conversaciones from './pages/Conversaciones.svelte';
	import Embudo from './pages/Embudo.svelte';
	import Equipo from './pages/Equipo.svelte';
	import Hoy from './pages/Hoy.svelte';
	import Informacion from './pages/Informacion.svelte';
	import Marketing from './pages/Marketing.svelte';
	import Navegador from './pages/Navegador.svelte';
	import Negocio from './pages/Negocio.svelte';
	import Pedidos from './pages/Pedidos.svelte';
	import Pendientes from './pages/Pendientes.svelte';
	import { pending } from './crm/pending.svelte';
	import Programadas from './pages/Programadas.svelte';
	import Publicaciones from './pages/Publicaciones.svelte';
	import Resultados from './pages/Resultados.svelte';
	import type { BotzcoreKit } from './shell/plugin.ts';
	import { botzcore, heart } from './shell/heart.svelte';
	import { alerts } from './shell/alerts.svelte';
	import { install } from './shell/install.svelte';
	import { renew } from './shell/renew.svelte';
	import { still } from './shell/still';
	import { route } from './shell/route.svelte';
	import { faces } from './crm/faces.svelte';
	import { quick } from './crm/quick.svelte';
	import { work } from './crm/work.svelte';
	import { sure, Vault } from './crm/vault';
	import Gate from './ui/Gate.svelte';

	let { kit }: { kit: BotzcoreKit } = $props();

	const pages: Record<string, [Component, string]> = {
		'/': [Hoy, 'Hoy'],
		'/embudo': [Embudo, 'Embudo'],
		'/contactos': [Contactos, 'Contactos'],
		'/conversaciones': [Conversaciones, 'Conversaciones'],
		'/equipo': [Equipo, 'Equipo'],
		'/pedidos': [Pedidos, 'Pedidos'],
		'/pendientes': [Pendientes, 'Pendientes'],
		'/resultados': [Resultados, 'Resultados'],
		'/bots': [Bots, 'Bots'],
		'/bots/navegador': [Navegador, 'Navegador'],
		'/bots/programadas': [Programadas, 'Tareas programadas'],
		'/marketing': [Marketing, 'Marketing'],
		'/marketing/anuncios': [Anuncios, 'Anuncios'],
		'/marketing/publicaciones': [Publicaciones, 'Publicaciones'],
		'/negocio': [Negocio, 'Negocio'],
		'/negocio/catalogo': [Catalogo, 'Catálogo'],
		'/negocio/informacion': [Informacion, 'Información']
	};
	const [Page, title] = $derived(pages[page.url.pathname] ?? pages['/']);
	$effect(() => {
		const was = document.title;
		document.title = `${title} · ${kit.plugin.name}`;
		return () => (document.title = was);
	});
	onMount(() => route.listen());
	onMount(() => install.offer(kit.plugin.name));
	onMount(() => {
		renewed = renew.begin(kit.plugin.id, kit.plugin.version);
	});
	/** La versión que se acaba de poner: se dice cuando ya hay algo que ver. */
	let renewed = $state<string>();
	$effect(() => {
		if (!renewed || !crm.ready) return;
		const now = renewed;
		renewed = undefined;
		untrack(() => shell.tell(`${kit.plugin.name} ya está en la versión ${now}`));
	});
	// Si salió otra mientras estaba abierto, se dice en Configuración. Sin prisa: lo que botzcore ya sabe.
	$effect(() => {
		if (!crm.ready || heart.standing !== 'open') return;
		const look = () => document.visibilityState === 'visible' && void renew.look(false);
		const first = setTimeout(look, 20_000);
		const timer = setInterval(look, 30 * 60_000);
		return () => (clearTimeout(first), clearInterval(timer));
	});

	// Entrar: quién es, en qué negocio está y lo que tiene guardado. Hasta entonces no se enseña nada, para no dar por vacío lo que
	// aún no llegó.
	let trouble = $state('');
	let stop: (() => void) | undefined;
	async function open() {
		trouble = '';
		try {
			await heart.start();
			if (heart.standing === 'out') return;
			if (await elsewhere(new URL(location.href))) return;
			const place = places.here.id || 'negocio';
			const kept = sure(kit.kept);
			await crm.begin(new Vault(kept, places.here.id), place, places.kind);
			quick.begin(kit);
			faces.begin(kit.kept);
			const start = () => {
				stop?.();
				const [rest, leave, off] = [work.begin(kept, place), agenda.begin(), pending.begin()];
				stop = () => (rest(), leave(), off());
			};
			start();
			[shell.pause, shell.resume] = [() => (stop?.(), (stop = undefined)), start];
		} catch (wrong) {
			trouble = wrong instanceof Error ? wrong.message : 'botzcore no contestó.';
		}
	}
	// Los avisos del teléfono: tocar uno abre ese chat, en el negocio que sea.
	/** Si es de otro negocio, se pasa a él, y la página se hace de nuevo. */
	async function elsewhere(url: URL): Promise<boolean> {
		const its = new URLSearchParams(url.hash.slice(1)).get('environment');
		if (!its || !heart.places || its === heart.places.in || ![...heart.places.own, ...heart.places.joined].some(({ id }) => id === its)) return false;
		await heart.go(its);
		heart.tell();
		location.assign(url.pathname + url.search);
		return true;
	}
	onMount(() => alerts.listen((url) => void elsewhere(url).then((gone) => void (gone || goto(`${url.pathname.slice(route.base.length)}${url.search}`)))));
	$effect(() => {
		if (crm.ready && heart.standing === 'open') untrack(() => void alerts.look(kit.plugin.id));
	});
	$effect(() => {
		if (alerts.state !== 'on') return;
		void [crm.data.contacts.length, crm.unopened.length, crm.data.bell];
		const timer = setTimeout(() => void alerts.draw(), 4000);
		return () => clearTimeout(timer);
	});
	$effect(() => {
		const tag = page.url.searchParams.get('aviso');
		if (!tag || !crm.ready) return;
		void [crm.data.contacts.length, crm.unopened.length, crm.data.bell];
		let here = true;
		void alerts.find(tag).then((one) => {
			if (here && one) void goto(one.con ? `/conversaciones?con=${one.con}` : `/conversaciones?sin=${one.sin}`, { reset: false });
		});
		return () => (here = false);
	});

	onMount(() => {
		void open();
		return () => {
			crm.flush();
			stop?.();
		};
	});
	/** Ya se entró una vez: si se cae la línea, se sigue viendo todo, y se dice. */
	let seen = $state(false);
	const inside = $derived(crm.ready && !trouble && !places.entering && (heart.standing === 'open' || seen));
	$effect(() => {
		if (crm.ready && heart.standing === 'open') seen = true;
	});
	// Los bots son los de botzcore: lo que cambie allí se ve aquí, y lo que se cambie aquí se le cuenta.
	$effect(() => {
		if (!crm.ready || heart.standing !== 'open') return;
		const told = heart.bots.map(({ id, name, rules, look, created }) => ({ id, name, rules, look, created }));
		untrack(() => crm.meetBots(told));
	});
	$effect(() => {
		if (!crm.ready || heart.standing !== 'open') return;
		void JSON.stringify(crm.data.bots.map(({ id, name, look, rules }) => [id, name, look, rules]));
		const timer = setTimeout(() => void crm.tellBots(), 900);
		return () => clearTimeout(timer);
	});

	// Si se pasa a otro negocio desde otra pestaña, aquí no se guarda nada más: esta sigue con el nuevo.
	onMount(() => {
		const moved = () => {
			if (places.entering || crm.leaving) return;
			crm.leaving = true;
			stop?.();
			location.reload();
		};
		[crm.still, crm.moved] = [() => heart.still(), moved];
		return heart.watch(moved);
	});

	onMount(() => scrollbars.follow());
	onMount(watchInk);
	onMount(() => void (pending.tell = (what) => shell.tell(what)));
	// Lo que cambie se guarda solo.
	$effect(() => crm.save());
	// Lo que falte por guardar, al irse o al pasar a otra app: en el teléfono puede no haber después.
	$effect(() => {
		const gone = () => document.visibilityState === 'hidden' && crm.flush();
		addEventListener('pagehide', crm.flush);
		document.addEventListener('visibilitychange', gone);
		return () => (removeEventListener('pagehide', crm.flush), document.removeEventListener('visibilitychange', gone));
	});

	$effect(() => {
		if (!crm.wrong) return;
		shell.tell(crm.wrong);
		crm.wrong = '';
	});
	onMount(() => {
		const timer = setTimeout(() => crm.ready && void sweep(JSON.stringify(crm.data)).catch(() => undefined), 60_000);
		return () => clearTimeout(timer);
	});

	onMount(() => {
		crm.tick();
		const timer = setInterval(() => crm.tick(), 15_000);
		return () => clearInterval(timer);
	});
	$effect(() => {
		// Si hay algo que deshacer, el aviso espera.
		if (!crm.ran || crm.last) return;
		shell.tell(`${crm.nameOf(crm.ran.bot)} terminó una tarea programada: mira su chat en Equipo`);
		crm.ran = undefined;
	});

	// De estar al lado del chat a verse entero, y al revés, el navegador de un bot crece o encoge desde donde está.
	const browses = (url?: URL) => !!url && (url.pathname === '/bots/navegador' || url.searchParams.has('ver'));
	onNavigate(({ from, to, complete }) => {
		if (!document.startViewTransition || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
		if (from?.url.pathname === to?.url.pathname || !browses(from?.url) || !browses(to?.url)) return;
		return new Promise<void>((done) => {
			document.startViewTransition(async () => {
				done();
				await complete;
			});
		});
	});

	afterNavigate(({ from, type }) => (shell.before = type === 'link' || type === 'goto' ? from?.url : undefined));
	// El teléfono tiñe su borde de lo que hay arriba: la barra, o el papel donde no la hay.
	$effect(() => tint(shell.phone.current));
	$effect(() => (shell.phone.current ? still() : undefined));

	const aside = $derived(!!(crm.deal(shell.deal) ?? crm.order(shell.sold) ?? crm.campaign(shell.campaign) ?? crm.contact(shell.contact)));

	function onkeydown(event: KeyboardEvent) {
		rememberPress(event);
		if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
			event.preventDefault();
			shell.searching = !shell.searching;
		}
	}

	// Al abrir y cerrar el lateral la página se coloca una vez y se desliza; la pintura de los bots va por su cuenta.
	let ground = $state<HTMLElement>();
	glide(
		() => shell.dock,
		() => (shell.phone.current ? [] : [...(ground?.children ?? [])].filter((one) => one.tagName !== 'CANVAS'))
	);
</script>

<svelte:window onpointerdowncapture={rememberPress} onclickcapture={rememberPress} onsubmitcapture={followProblems} {onkeydown} />

<div class="plus">
{#if !shell.phone.current}
<Bar>
	{#snippet start()}
		{#if inside}
		<ToolButton label={shell.dock ? 'Cerrar el lateral' : 'Abrir el lateral'} icon={PanelLeft} aria-expanded={shell.dock} aria-controls="lateral" onclick={() => (shell.dock = !shell.dock)} />
		<Ways />
		{/if}
	{/snippet}
	{#snippet end()}
		{#if inside}<PlaceMenu />{/if}
		<div class="bar-actions">
		{#if inside}<ToolButton label="Buscar" icon={Search} title="Buscar (Ctrl K)" aria-keyshortcuts="Control+K" onclick={() => (shell.searching = true)} />{/if}
		<ThemeToggle />
		<a class="tool" href={botzcore() ?? '/'} aria-label="Ir a botzcore" title="Ir a botzcore"><LogOut size={16} strokeWidth={1.75} /></a>
		</div>
	{/snippet}
</Bar>
{/if}

{#if inside}
	{#if heart.standing !== 'open' || crm.unsaved}<p class="cut-off floating" role="status">{crm.unsaved || 'Sin conexión con botzcore. Tus bots siguen cuando vuelva.'}</p>{/if}
	{#if !shell.phone.current}<Dock />{:else if !shell.deep}<TopBar /><TabBar />{/if}
	<main bind:this={ground} class:docked={shell.dock} class:aside><Page /></main>
	<Side />
	<Finder />
	<DealForm />
	<JobForm />
	<NewTalk />
	<ProductForm />
	<OrderForm />
	<Sending />
	<Consult />
	<Join />
	<PostForm />
	<CampaignForm />
	<NewBot bind:open={() => shell.making === 'bot', (to) => (shell.making = to ? 'bot' : undefined)} />
	<PortraitMaker />
	<CallMini />
	<CallScreen />
	<Settings />
	<Undo />
{:else}
	<main><Gate {trouble} onagain={() => void open()} /></main>
{/if}
</div>

<style>
	/* La página entera, por encima de la de quien lo muestra, que solo asoma si no se ocupa. */
	.plus {
		position: fixed;
		inset: 0;
		background-color: var(--color-page);
		overflow: clip;
	}
	.cut-off {
		position: fixed;
		z-index: 30;
		top: calc(var(--under) + 0.5rem);
		left: 50%;
		max-width: calc(100vw - 2rem);
		padding: 0.5rem 0.875rem;
		translate: -50% 0;
		font-size: 0.8125rem;
		text-align: center;
	}
	/* Sobre el papel de la página, bajo la barra, con sitio para lo que tenga a cada lado. */
	main {
		position: relative;
		z-index: 2;
		height: 100dvh;
		padding-top: var(--under);
	}
	@media (width >= 64rem) {
		main {
			padding-left: 3.75rem;
		}
		main.docked {
			padding-left: calc(var(--dock) + 0.75rem);
		}
	}
	@media (width >= 78rem) {
		main.aside {
			padding-right: 25.5rem;
		}
	}
</style>
