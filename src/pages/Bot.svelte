<script lang="ts">
	import { Button } from '@botzcore/ui';
	import Via from '#lib/components/Via.svelte';
	import { shown } from '../lib/shown.svelte.ts';
	import { tick } from 'svelte';
	import { MediaQuery } from 'svelte/reactivity';
	import PanelRight from '@lucide/svelte/icons/panel-right';
	import Plus from '@lucide/svelte/icons/plus';
	import Star from '@lucide/svelte/icons/star';
	import Link from '#lib/components/Link.svelte';
	import Mark from '#lib/components/Mark.svelte';
	import BotFace from '#lib/components/BotFace.svelte';
	import BotPanel from '#lib/components/BotPanel.svelte';
	import Chat from '#lib/components/Chat.svelte';
	import { Actions } from '#lib/actions.svelte.ts';
	import { getGo } from '#lib/go.ts';
	import { getMain } from '#lib/main.svelte.ts';
	import { getSeeing, titleOf } from '#lib/seen.svelte.ts';
	import BotSettings from '../botzcore/bots/BotSettings.svelte';
	import Dock from '../botzcore/bots/Dock.svelte';

	// El espacio de un bot: a la izquierda, las caras de sus bots (el selector de botzcore: pulsar otro lo trae aquí;
	// pulsar el que está, lo edita); en el centro, la conversación abierta; a la derecha, su panel, con su cara, la
	// rueda de sus ajustes (bots/<id>/ajustes, la ventana de botzcore) y lo que hace. El panel se cierra con su X.
	let { id, editing, session }: { id: string; editing: boolean; session?: string } = $props();
	const go = getGo();
	const seeing = getSeeing();
	const actions = new Actions(go);
	// Si es el principal, el que Inicio abre: se dice aquí, en su cabecera.
	const main = getMain();
	const leads = $derived(main.known && main.of(seeing.seen.bots)?.id === id);

	const bot = $derived(seeing.bot(id));
	// Uno que ya no está (eliminado aquí o en botzcore): a Bots, que abre otro, o pide crear el primero.
	$effect(() => {
		if (seeing.open && !bot) go.open('bots');
	});
	const talks = $derived(seeing.talks(id));
	const answering = $derived(talks.some((talk) => talk.replying !== undefined));

	// La conversación abierta: la que se eligió, o la última en que se habló. Otro bot, otra conversación.
	let selected = $state<string>();
	$effect(() => {
		void id;
		// La que dice la dirección, si dice una.
		selected = session;
	});
	const open = $derived(talks.find((talk) => talk.session === selected) ?? talks[0]);

	// El panel: abierto, salvo que se cerrara; se recuerda.
	const remembered = 'vendebot-plus-bot-panel';
	let panel = $state(localStorage.getItem(remembered) !== 'closed');
	let details = $state(false);
	let detailsButton = $state<HTMLButtonElement>();
	const room = new MediaQuery('(width >= 72rem)');
	const covering = $derived(!room.current && details && !!bot);
	const showPanel = $derived(room.current ? panel : covering);
	$effect(() => localStorage.setItem(remembered, panel ? 'open' : 'closed'));
	$effect(() => {
		void id;
		details = false;
	});
	async function closeDetails() {
		if (room.current) panel = false;
		else details = false;
		await tick();
		detailsButton?.focus();
	}
	// Un plugin pide enseñar lo suyo de este bot: se abre el panel, que irá a su pestaña.
	$effect(() => {
		if (shown.fresh(shown.asked, bot?.id)) {
			if (room.current) panel = true;
			else details = true;
		}
	});

	// Lo que se ve en el panel pide más sitio (el navegador del bot): se le da, a costa de la conversación.
	let wide = $state(false);

	// Si los nombres del selector se ven, en su panel.
	let docked = $state(false);

	let problem = $state('');
	async function begin() {
		problem = '';
		try {
			selected = await go.talks.begin(id);
			details = false;
		} catch (wrong) {
			problem = wrong instanceof Error ? wrong.message : 'No se pudo empezar la conversación.';
		}
	}

	const settings = () => go.open(`bots/${id}/ajustes`);

	/** Crea uno, y lo trae aquí, como botzcore: el más nuevo, una vez Vendebot lo cuenta. */
	async function create(name: string) {
		const before = new Set(seeing.seen.bots.map((one) => one.id));
		await go.bots.create(name);
		for (let tries = 0; tries < 20; tries++) {
			const made = seeing.seen.bots.find((one) => !before.has(one.id));
			if (made) return go.open(`bots/${made.id}`);
			await tick();
			await new Promise((wait) => setTimeout(wait, 50));
		}
	}
</script>

<div class="space">
	<div class="contents" hidden={covering}>
		<Dock bots={seeing.seen.bots} bot={id} bind:open={docked} title="Bots" create="Nuevo bot" onswitch={(other) => go.open(`bots/${other}`)} onedit={settings} oncreate={create} />
	</div>

	{#if bot}
		<BotSettings bind:open={() => editing, (on) => go.open(`bots/${id}${on ? '/ajustes' : ''}`)} {bot} bots={actions} />
	{/if}

	<div class="content" class:docked class:paneled={showPanel && !!bot} class:wide={showPanel && wide}>
		{#if !bot}
			<div class="cutout m-2 flex min-h-56 flex-col items-center justify-center gap-3 text-muted">
				<Mark class="pressed-mark size-20" />
				<p class="font-medium text-ink">Este bot ya no está</p>
				<Link to="bots" class="btn">Ver tus bots</Link>
			</div>
		{:else}
			<!-- En el centro, la conversación abierta. -->
			<section class="center card" hidden={covering}>
				<header class="bot-header flex items-center gap-1.5 border-b border-line px-2 py-1.5 lg:gap-2 lg:px-4 lg:py-2">
					<BotFace {bot} size={26} mood={answering ? 'talking' : 'idle'} />
					<div class="min-w-0 flex-1">
						<p class="truncate font-medium">{bot.name}</p>
						{#if open}<p class="truncate text-xs text-muted">{#if open.via}<Via via={open.via} />{' · '}{/if}{titleOf(open)}</p>{/if}
					</div>
					{#if main.known}
						<button class="icon-btn" disabled={leads} aria-pressed={leads} onclick={() => void main.set(id).catch((wrong) => (problem = wrong instanceof Error ? wrong.message : 'No se pudo guardar cuál es el principal.'))} aria-label={leads ? 'Es el bot principal' : 'Hacerlo el bot principal'} title={leads ? 'Es el bot principal: el que abre Inicio' : 'Hacerlo el bot principal'}><Star class="size-4" fill={leads ? 'currentColor' : 'none'} /></button>
					{/if}
					<button class="icon-btn" onclick={begin} aria-label="Nueva conversación" title="Nueva conversación"><Plus class="size-4" /></button>
					{#if !showPanel}<button class="icon-btn" bind:this={detailsButton} onclick={() => (room.current ? (panel = true) : (details = true))} aria-label="Ver detalles" title="Ver detalles"><PanelRight class="size-4" /></button>{/if}
				</header>
				{#if problem}<p class="px-4 pt-2 text-xs text-problem" role="alert">{problem}</p>{/if}
				<div class="min-h-0 flex-1">
					{#if open}
						{#key open.session}<Chat talk={open} {bot} />{/key}
					{:else}
						<div class="flex h-full flex-col items-center justify-center gap-3 p-6 text-center text-muted">
							<BotFace {bot} size={72} />
							<p class="wrap-anywhere">Empieza una conversación con {bot.name}.</p>
							<Button look="primary" icon={Plus} label="Nueva conversación" onclick={begin} />
						</div>
					{/if}
				</div>
			</section>

			<!-- A la derecha, su panel. -->
			{#if showPanel}
				<div class="side">
					<BotPanel {bot} {talks} open={open?.session} {answering} compact={covering} onpick={(session) => ((selected = session), (details = false))} onbegin={begin} onsettings={settings} onclose={closeDetails} onwide={(asked) => (wide = asked)} />
				</div>
			{/if}
		{/if}
	</div>
</div>

<style>
	/* Lo que el selector toma de botzcore: su sitio, aquí dentro (botzcore/bots/Dock.svelte). */
	.space {
		position: relative;
		height: 100%;
		min-height: 0;
		--dock: 15rem;
		--panel-side: 22.5rem;
	}

	/* Lo demás, junto a las caras del selector; y, donde hay sitio, junto a su panel abierto. */
	.content {
		display: grid;
		grid-template-rows: minmax(0, 1fr);
		grid-template-columns: minmax(0, 1fr);
		gap: 0.75rem;
		height: 100%;
		min-height: 0;
		padding: 0.5rem 0.75rem 0.75rem calc(0.5rem + 2.25rem + 0.75rem + 0.75rem);
		transition:
			padding 320ms var(--ease-fluid),
			grid-template-columns 360ms var(--ease-fluid);
	}

	/* Su panel toma lo suyo y no más de lo que hay; la conversación, el resto. */
	.content.paneled {
		grid-template-columns: minmax(0, 1fr) minmax(0, var(--panel-side));
	}

	/* Con algo ancho en el panel (el navegador del bot), este toma lo que la conversación le deja: ella no baja de lo que necesita para leerse. */
	.content.wide {
		--panel-side: 68rem;
		grid-template-columns: minmax(22rem, 1fr) minmax(0, var(--panel-side));
	}

	@media (prefers-reduced-motion: reduce) {
		.content {
			transition: none;
		}
	}

	.center {
		display: flex;
		flex-direction: column;
		min-height: 0;
		min-width: 0;
		overflow: hidden;
	}

	.side {
		min-height: 0;
	}

	@media (width < 54rem) {
		.content {
			padding: 0.5rem;
		}

		.bot-header {
			padding-left: calc(44px + 0.5rem);
		}
	}

	/* Sin sitio para los dos, el panel se pone encima de la conversación. */
	@media (width < 72rem) {
		.content.paneled {
			grid-template-columns: minmax(0, 1fr);
		}

		.side {
			position: absolute;
			top: 0.5rem;
			right: 0.75rem;
			bottom: 0.75rem;
			left: calc(0.5rem + 2.25rem + 0.75rem + 0.75rem);
			z-index: 20;
		}
	}

	@media (width < 54rem) {
		.side {
			inset: 0.5rem;
		}
	}

	@media (width >= 78rem) {
		.content.docked {
			padding-left: calc(var(--dock) + 1.25rem);
		}
	}
</style>
