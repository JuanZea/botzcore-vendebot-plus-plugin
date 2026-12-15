<script lang="ts">
	import Customer from './Customer.svelte';
	import CustomerPanel from './CustomerPanel.svelte';
	import Via from './Via.svelte';
	import { shown as showing } from '../shown.svelte.ts';
	import ArrowLeft from '@lucide/svelte/icons/arrow-left';
	import Plus from '@lucide/svelte/icons/plus';
	import Search from '@lucide/svelte/icons/search';
	import Trash from '@lucide/svelte/icons/trash-2';
	import Mark from '#lib/components/Mark.svelte';
	import BotFace from '#lib/components/BotFace.svelte';
	import Chat from '#lib/components/Chat.svelte';
	import BotPanel from '#lib/components/BotPanel.svelte';
	import PanelRight from '@lucide/svelte/icons/panel-right';
	import { tick } from 'svelte';
	import { MediaQuery } from 'svelte/reactivity';
	import { Actions } from '#lib/actions.svelte.ts';
	import BotSettings from '../../botzcore/bots/BotSettings.svelte';
	import { getGo } from '#lib/go.ts';
	import { brief } from '#lib/said.ts';
	import { getSeeing, lastAt, titleOf, when } from '#lib/seen.svelte.ts';
	import { talkKey as keyOf, talkPath } from '#lib/talk-path.ts';
	import type { Bot, Talk } from '../../kit.ts';

	// Las conversaciones, a un lado, y la abierta, al otro: las de un bot, en su espacio, o las de todos, en
	// Conversaciones. Cada una es una sesión del bot en botzcore que es solo de Vendebot.
	let { bot, path }: { bot?: Bot; path?: string } = $props();
	const go = getGo();
	const seeing = getSeeing();

	let selected = $state<string>();
	let query = $state('');
	let choosing = $state(false);
	let problem = $state('');
	let ending = $state<string>();

	const talks = $derived(seeing.talks(bot?.id));
	const nameOf = (id: string) => seeing.bot(id)?.name ?? 'Bot';
	const last = (talk: Talk) => talk.spoken.at(-1);
	// La de un canal, por lo último que se cruzó con el cliente; y si su bot propone algo que aún no salió, eso.
	const preview = (talk: Talk) => {
		const via = talk.replying === undefined ? talk.via : undefined;
		if (via?.suggested) return `Por enviar: ${brief(via.suggested.text)}`;
		const line = via?.thread.at(-1);
		return line ? (line.from === 'customer' ? line.text : `Tú: ${brief(line.text)}`) : said(talk);
	};
	const said = (talk: Talk) => (talk.replying !== undefined ? 'Escribiendo…' : last(talk) ? `${last(talk)!.by === 'person' ? 'Tú: ' : ''}${last(talk)!.text}` : talk.read ? 'Sin mensajes todavía' : '…');
	const shown = $derived.by(() => {
		const words = query.trim().toLowerCase();
		if (!words) return talks;
		return talks.filter((talk) => [titleOf(talk), nameOf(talk.bot), last(talk)?.text ?? ''].some((one) => one.toLowerCase().includes(words)));
	});
	// En escritorio siempre hay una abierta, la última; en el móvil, solo la que se eligió.
	const requested = $derived(path !== undefined && path !== 'conversaciones');
	const current = $derived(talks.find((talk) => requested ? talkPath(talk) === path : keyOf(talk) === selected));
	const open = $derived(current ?? (requested ? undefined : talks[0]));
	const openBot = $derived(open && seeing.bot(open.bot));

	// A la derecha, el panel del bot de la conversación abierta, como en su espacio: abierto salvo que se cerrara.
	const remembered = 'vendebot-plus-bot-panel';
	let panel = $state(localStorage.getItem(remembered) !== 'closed');
	let details = $state(false);
	let detailsButton = $state<HTMLButtonElement>();
	const split = new MediaQuery('(width >= 64rem)');
	const room = new MediaQuery('(width >= 72rem)');
	const covering = $derived(!room.current && details && Boolean(current || split.current));
	const showPanel = $derived(room.current ? panel : covering);
	$effect(() => localStorage.setItem(remembered, panel ? 'open' : 'closed'));
	async function closeDetails() {
		if (room.current) panel = false;
		else details = false;
		await tick();
		detailsButton?.focus();
	}
	// Un plugin pide enseñar lo suyo del bot de la conversación abierta: se abre el panel, que irá a su pestaña.
	$effect(() => {
		if (showing.fresh(showing.asked, openBot?.id)) {
			if (room.current) panel = true;
			else details = true;
		}
	});
	// Junto a la conversación de un cliente va su perfil; el bot que le atiende, solo si se pide, y hasta que se cambia de conversación.
	let tending = $state(false);
	$effect(() => {
		void (open && keyOf(open));
		tending = false;
	});
	// Lo que se ve en el panel pide más sitio (el navegador del bot): se le da.
	let wide = $state(false);
	// Sus ajustes (los de botzcore), abiertos aquí mismo desde la rueda del panel.
	let editing = $state(false);
	const actions = new Actions(go);

	function pick(talk: Pick<Talk, 'bot' | 'session'>) {
		if (requested) go.open(talkPath(talk));
		else selected = keyOf(talk);
		details = false;
	}

	function back() {
		selected = undefined;
		if (requested) go.open('conversaciones');
		details = false;
	}

	async function begin(id: string) {
		choosing = false;
		problem = '';
		try {
			const session = await go.talks.begin(id);
			pick({ bot: id, session });
		} catch (wrong) {
			problem = wrong instanceof Error ? wrong.message : 'No se pudo empezar la conversación.';
		}
	}

	function start() {
		if (bot) void begin(bot.id);
		else if (seeing.seen.bots.length === 1) void begin(seeing.seen.bots[0].id);
		else choosing = !choosing;
	}

	async function end(talk: Talk) {
		problem = '';
		try {
			await go.talks.end(talk.bot, talk.session);
			if (requested ? path === talkPath(talk) : selected === keyOf(talk)) back();
		} catch (wrong) {
			problem = wrong instanceof Error ? wrong.message : 'No se pudo terminar.';
		}
		ending = undefined;
	}
</script>

<div class="talks relative grid h-full min-h-0 gap-3" class:paneled={showPanel && !!openBot} class:wide={showPanel && wide}>
	<!-- Lista -->
	<aside class={['card min-h-0 min-w-0 flex-col', current || requested ? 'hidden lg:flex' : 'flex']} hidden={covering}>
		<div class="flex gap-2 p-3">
			<div class="relative min-w-0 flex-1">
				<Search class="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted" />
				<input class="field w-full pl-8" aria-label="Buscar conversación" placeholder="Buscar conversación" bind:value={query} />
			</div>
			<button class="btn btn-primary" onclick={start} disabled={!seeing.seen.bots.length} aria-expanded={choosing} title="Nueva conversación"><Plus class="size-4" /><span class="sr-only">Nueva conversación</span></button>
		</div>
		{#if choosing}
			<ul class="mx-3 mb-3 flex max-h-[35%] shrink-0 flex-col overflow-y-auto rounded-[var(--radius)] border border-line py-1">
				<li class="px-3 pt-1 pb-1 text-xs text-muted">¿Con qué bot?</li>
				{#each seeing.seen.bots as b (b.id)}
					<li>
						<button class="flex min-h-[44px] w-full items-center gap-2 px-3 py-1.5 text-left hover:bg-[color-mix(in_oklab,var(--color-ink)_4%,transparent)] lg:min-h-0" onclick={() => begin(b.id)}>
							<BotFace bot={b} size={22} />
							<span class="truncate">{b.name}</span>
						</button>
					</li>
				{/each}
			</ul>
		{/if}
		{#if problem}<p class="px-3 pb-2 text-xs text-problem" role="alert">{problem}</p>{/if}
		<ul class="min-h-0 flex-1 overflow-y-auto">
			{#each shown as c (keyOf(c))}
				{@const b = seeing.bot(c.bot)}
				<!-- Si se puede terminar: entonces su papelera toma, al pasar por ella, el sitio de la hora. -->
				{@const ends = ending !== keyOf(c) && c.replying === undefined}
				<li class="group relative">
					<button
						onclick={() => pick(c)}
						class={['flex w-full items-center gap-3 px-3 py-2.5 text-left', ends && 'talk-row-actions', open && keyOf(open) === keyOf(c) ? 'bg-[color-mix(in_oklab,var(--color-ink)_6%,transparent)]' : 'hover:bg-[color-mix(in_oklab,var(--color-ink)_3%,transparent)]']}
					>
						<!-- La de un canal es de un cliente: su foto y su nombre; quién le atiende va debajo. -->
						{#if c.via}<Customer via={c.via} size={34} />{:else if b}<BotFace bot={b} size={34} mood={c.replying !== undefined ? 'talking' : 'idle'} />{/if}
						<div class="min-w-0 flex-1">
							<div class="flex justify-between gap-2">
								<span class="truncate font-medium">{c.via || bot ? titleOf(c) : nameOf(c.bot)}</span>
								<span class={['shrink-0 text-xs text-muted', ends && 'pointer-fine:group-focus-within:invisible pointer-fine:group-hover:invisible']}>{when(lastAt(c))}</span>
							</div>
							{#if !bot || c.via}<p class="truncate text-xs text-muted">{#if c.via}<Via via={c.via} />{#if !bot}{' · '}{/if}{/if}{#if !bot}{c.via ? nameOf(c.bot) : titleOf(c)}{/if}</p>{/if}
							<p class={['truncate', c.replying !== undefined ? 'text-accent' : 'text-muted']}>{preview(c)}</p>
						</div>
					</button>
					{#if ending === keyOf(c)}
						<div class="flex flex-wrap items-center justify-end gap-2 px-3 pb-2.5">
							<span class="mr-auto min-w-0 text-xs text-pretty text-muted">¿Terminarla? botzcore la guarda 30 días.</span>
							<button class="btn" onclick={() => (ending = undefined)}>No</button>
							<button class="btn btn-danger" onclick={() => end(c)}>Terminar</button>
						</div>
					{:else if c.replying === undefined}
						<button class="icon-btn absolute top-1 right-1.5 pointer-fine:opacity-0 pointer-fine:group-hover:opacity-100 focus:opacity-100" onclick={() => (ending = keyOf(c))} aria-label="Terminar conversación" title="Terminar conversación"><Trash class="size-3.5" /></button>
					{/if}
				</li>
			{:else}
				<li class="wrap-anywhere px-4 py-10 text-center text-muted">
					{#if query.trim()}Nada coincide con «{query.trim()}».{:else}Aún no hay conversaciones.{/if}
				</li>
			{/each}
		</ul>
	</aside>

	<!-- Conversación -->
	<section class={['card relative min-h-0 min-w-0 flex-col overflow-hidden', current || requested ? 'flex' : 'hidden lg:flex']} hidden={covering}>
		{#if open && openBot}
			<header class="flex items-center gap-1.5 border-b border-line px-2 py-1.5 lg:gap-3 lg:px-4 lg:py-2">
				<button class="icon-btn lg:hidden" onclick={back} aria-label="Volver a la lista"><ArrowLeft class="size-4" /></button>
				{#if open.via}<Customer via={open.via} size={30} />{:else}<BotFace bot={openBot} size={30} />{/if}
				<div class="min-w-0 flex-1">
					<p class="truncate font-medium">{open.via ? titleOf(open) : openBot.name}</p>
					<p class="truncate text-xs text-muted">{#if open.via}<Via via={open.via} />{open.via.handle ? ` · ${open.via.handle}` : ''}{' · atiende '}{openBot.name}{:else}{titleOf(open)}{/if}</p>
				</div>
				{#if open.replying !== undefined}<span class="chip chip-ok hidden xl:inline-flex">Respondiendo</span>{/if}
				{#if !showPanel}<button class="icon-btn" bind:this={detailsButton} onclick={() => (room.current ? (panel = true) : (details = true))} aria-label="Ver detalles" title="Ver detalles"><PanelRight class="size-4" /></button>{/if}
			</header>
			<div class="min-h-0 flex-1">
				{#key keyOf(open)}<Chat talk={open} bot={openBot} />{/key}
			</div>
		{:else if requested}
			<div class="m-auto flex flex-col items-center gap-3 p-6 text-center text-muted">
				{#if seeing.seen.talksLoading}
					<p role="status">Buscando la conversación…</p>
				{:else}
					<p role="status">Esta conversación no está disponible en la bandeja.</p>
				{/if}
				<button class="btn" onclick={back}><ArrowLeft class="size-4" /> Volver a la bandeja</button>
			</div>
		{:else}
			<div class="m-auto flex flex-col items-center gap-3 p-6 text-center text-muted">
				{#if bot}<BotFace {bot} size={72} />{:else}<Mark class="pressed-mark size-20" />{/if}
				<p>{bot ? `Empieza una conversación con ${bot.name}.` : 'Empieza una conversación con uno de tus bots.'}</p>
				<button class="btn btn-primary" onclick={start}><Plus class="size-4" /> Nueva conversación</button>
			</div>
		{/if}
	</section>

	<!-- A la derecha, el panel del bot de la conversación abierta: su cara, la rueda de sus ajustes y lo que hace. -->
	{#if showPanel && openBot && open}
		<div class="side">
			<!-- La de un canal es de un cliente: a su lado va su perfil, y de ahí se pasa al bot que le atiende. -->
			{#if open.via && !tending}
				<CustomerPanel talk={open} bot={openBot} onbot={() => (tending = true)} onclose={closeDetails} />
			{:else}
			<BotPanel
				bot={openBot}
				talks={seeing.talks(openBot.id)}
				open={open.session}
				answering={seeing.talks(openBot.id).some((talk) => talk.replying !== undefined)}
				compact={covering}
				onpick={(session) => pick({ bot: openBot.id, session })}
				onbegin={() => void begin(openBot.id)}
				onsettings={() => (editing = true)}
				onclose={closeDetails}
				onwide={(asked) => (wide = asked)}
			/>
			{/if}
		</div>
	{/if}
</div>

{#if openBot}
	<BotSettings bind:open={editing} bot={openBot} bots={actions} />
{/if}

<style>
	.talks {
		grid-template: minmax(0, 1fr) / minmax(0, 1fr);
	}

	@media (width >= 64rem) {
		.talks {
			grid-template-columns: 19rem minmax(0, 1fr);
		}
	}

	@media (pointer: coarse) {
		.talk-row-actions {
			padding-right: 56px;
		}
	}

	.talks.paneled {
		--panel-side: 22.5rem;
		--chat-least: 0rem;
	}

	/* Con algo ancho en el panel (el navegador del bot), este toma lo que la conversación le deja. */
	.talks.paneled.wide {
		--panel-side: 60rem;
		--chat-least: 20rem;
	}

	.side {
		min-height: 0;
	}

	@media (width >= 72rem) {
		.talks.paneled {
			grid-template-columns: 19rem minmax(var(--chat-least), 1fr) minmax(0, var(--panel-side));
		}
	}

	/* Los detalles toman el espacio de trabajo cuando no caben las tres columnas. */
	@media (width < 72rem) {
		.side {
			position: absolute;
			inset: 0;
			z-index: 20;
		}
	}
</style>
