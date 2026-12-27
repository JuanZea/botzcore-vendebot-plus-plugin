<script lang="ts">
	import { untrack } from 'svelte';
	import { fade } from 'svelte/transition';
	import { at } from '../shell/route.svelte';
	import { page } from '$app/state';
	import { goto } from '$app/navigation';
	import { ago, Blank, Button, Segments, Select, ToolButton } from '@botzcore/ui';
	import { eased } from '@botzcore/ui/look';
	import ChevronLeft from '@lucide/svelte/icons/chevron-left';
	import ChevronDown from '@lucide/svelte/icons/chevron-down';
	import EllipsisVertical from '@lucide/svelte/icons/ellipsis-vertical';
	import House from '@lucide/svelte/icons/house';
	import MessagePlus from '@lucide/svelte/icons/message-square-plus';
	import MessageSquare from '@lucide/svelte/icons/message-square';
	import Store from '@lucide/svelte/icons/store';
	import Maximize from '@lucide/svelte/icons/maximize-2';
	import PanelLeft from '@lucide/svelte/icons/panel-left';
	import Minimize from '@lucide/svelte/icons/minimize-2';
	import Monitor from '@lucide/svelte/icons/monitor';
	import Phone from '@lucide/svelte/icons/phone';
	import Settings from '@lucide/svelte/icons/settings-2';
	import X from '@lucide/svelte/icons/x';
	import Plus from '@lucide/svelte/icons/plus';
	import { crm } from '../crm/crm.svelte';
	import { plainOf } from '../crm/asking';
	import { clock } from '../crm/gist';
	import { moment } from '../crm/said';
	import { call } from '../ui/call.svelte';
	import { heart } from '../shell/heart.svelte';
	import { pending } from '../crm/pending.svelte';
	import type { Bot } from '../crm/types';
	import BotPc from '../ui/BotPc.svelte';
	import HomeChat from '../ui/HomeChat.svelte';
	import { lens } from '../ui/lens';
	import type { Option } from '../ui/option';
	import Options from '../ui/Options.svelte';
	import { stepOf } from '../shell/deeds';
	import Face from '../ui/Face.svelte';
	import Faces from '../ui/Faces.svelte';
	import InkRim from '../ui/InkRim.svelte';
	import Group from '../ui/Group.svelte';
	import RoomView from '../ui/Room.svelte';
	import { glide } from '../ui/glide.svelte';
	import { shell } from '../ui/shell.svelte';
	import { slide } from '../ui/slide';
	import { lineOf, titleOf } from '../ui/rooms';

	// El equipo: los bots del negocio, para hablar con cada uno, y los grupos en que varios resuelven algo juntos. Aparte de las
	// conversaciones de los clientes, para que nada de esto se le mande a uno por error.
	let width = $state(0);
	const both = $derived(width >= 704);
	const con = $derived(page.url.searchParams.get('con'));
	const chosen = $derived(crm.rooms.find((one) => one.id === con));
	const open = $derived(chosen ?? (both && con === null ? crm.rooms[0] : undefined));
	const beside = $derived(width >= 760);
	const phone = $derived(shell.phone.current);
	const asked = $derived(page.url.searchParams.get('ver'));
	/** El bot con el que se habla, si no es un grupo. Su conversación es la de botzcore. */
	const alone = $derived(open && !open.name ? crm.bot(open.id) : undefined);
	/** Lo que Plus guarda aparte con él: lo de sus tareas programadas, las llamadas y lo que se le comentó de un cliente. */
	const aside = 'plus';
	const chat = $derived(page.url.searchParams.get('chat') ?? '');
	const home = $derived(!!alone && chat !== aside && heart.speaksHome);
	/** El bot cuyo mini PC se ve al lado del chat. Con uno solo se ve mientras no se cierre; en un grupo, el que se elija. */
	const seen = $derived(phone ? undefined : alone ? (beside && (asked ? asked !== 'no' : shell.watching) ? alone : asked === alone.id ? alone : undefined) : crm.data.bots.find((one) => one.id === asked && open?.bots.includes(one.id)));
	/** En el teléfono, encima del chat; y si se pide, entero. */
	const above = $derived(phone && alone && asked && asked !== 'no' ? alone : undefined);
	const whole = $derived(!!above && asked === 'entero');
	/** Mientras se va, lo de antes: a lo que se desliza hacia fuera aún le preguntan por ello. */
	let [wasOpen, wasSeen]: [typeof open, typeof seen] = [undefined, undefined];
	const kept = $derived((wasOpen = open ?? wasOpen));
	let was: { bot?: Bot; home: boolean; session: string } = { home: false, session: '' };
	const here = $derived(open ? (was = { bot: alone, home, session: chat && chat !== aside ? chat : (alone?.id ?? '') }) : was);
	/** Las conversaciones que tiene en botzcore, para pasar de una a otra desde su nombre. */
	const talks = $derived.by<Option[][]>(() => {
		if (!here.bot) return [];
		const { id } = here.bot;
		const its = heart.placesOf(id).filter((one) => pending.placesOf(id).includes(one.id) || one.id === here.session);
		return [
			[{ value: id, label: 'Home', icon: House }, ...its.map((one) => ({ value: one.id, label: one.name ?? 'Conversación', icon: MessageSquare })), ...(kept?.said.length ? [{ value: aside, label: 'Vendebot Plus', icon: Store }] : [])],
			[{ value: 'nueva', label: 'Nueva conversación', icon: MessagePlus }]
		];
	});
	const talkName = $derived(talks[0]?.find((one) => one.value === here.session)?.label ?? 'Conversación');
	async function talk(id: string) {
		const bot = here.bot!.id;
		const now = id === 'nueva' ? await heart.begin(bot).catch((wrong: Error) => (shell.tell(wrong.message), undefined)) : id;
		if (now) void goto(`/equipo?con=${bot}${now === bot ? '' : `&chat=${now}`}`, { reset: false });
	}
	const screen = $derived((wasSeen = seen ?? wasSeen));
	/** El mini PC llega desde la derecha, mientras la lista y el chat se van a la izquierda (glide). Nada cambia de tamaño por el camino. */
	const expand = (_: Element) => ({ ...eased(320), css: (_: number, u: number) => `transform: translateX(${u * 100}%)` });
	const split = $derived(!!seen && beside);
	let frame = $state<HTMLElement>();
	glide(
		() => split,
		() => (phone ? [] : [frame?.querySelector(':scope > .list'), frame?.querySelector(':scope > .open')])
	);
	const to = (more: Record<string, string>) => `/equipo?${new URLSearchParams({ con: open?.id ?? '', ...(chat && { chat }), ...more })}`;
	const see = (id?: string) => goto(to(id ? { ver: id } : {}), { reset: false });
	/** Abre o cierra el mini PC, y se queda así para los demás bots. */
	function watch(on: boolean) {
		if (phone) return void goto(to(on ? { ver: 'si' } : {}), { reset: false });
		shell.watching = on;
		void goto(to(beside ? {} : on ? { ver: alone!.id } : {}), { reset: false });
	}
	const watched = $derived(!!seen || !!above);

	// Alguno pudo quedarse esperando una respuesta desde la última vez: se ve ya en la lista.
	$effect(() => untrack(() => crm.rooms.filter((one) => one.said.length).slice(0, 12).forEach((one) => crm.wake(one.id))));

	let editing = $state(false);
	/** Lo último de su Home, que es lo que se abre al tocarlo. */
	const lately = (bot: string) => {
		const talk = heart.chat(bot);
		if (talk?.replying !== undefined) return 'Trabajando…';
		const last = talk?.spoken.at(-1);
		return last && `${last.by === 'person' && last.who !== 'botzcore:desktop' ? 'Tú: ' : ''}${plainOf(last.text).replace(/\s+/g, ' ').slice(0, 140)}`;
	};
	const busy = (bot: string) => heart.chat(bot)?.replying !== undefined;

	let view = $state<'chats' | 'llamadas'>('chats');
	const calls = $derived(crm.rooms.flatMap((room) => room.said.filter((one) => one.call).map((one) => ({ room, one }))).sort((a, b) => b.one.at - a.one.at).slice(0, 30));
	function ring(id: string) {
		void goto(`/equipo?con=${id}`, { reset: false });
		void call.start(id);
	}
</script>

{#snippet top()}
	{@const bot = here.bot!}
	{@const now = heart.chat(bot.id, here.session)}
	<header>
		{#if phone || !both}<a {@attach phone ? lens : undefined} class={['back', phone ? 'round' : 'tool']} href={at(phone ? '/equipo' : '/equipo?con=')} aria-label="Volver al equipo" onclick={(event) => shell.back(event)}><ChevronLeft size={phone ? 24 : 18} strokeWidth={1.75} /></a>{/if}
		<div class={['person', { glass: phone }]} {@attach phone ? lens : undefined}>
			<a href={at(`/bots?bot=${bot.id}`)} title="Ajustes de {bot.name}" aria-label="Ajustes de {bot.name}"><Face who={bot.id} size={phone ? 36 : 40} live /></a>
			<span>
				<strong class="cut">{bot.name}</strong>
				<Options class="which" label="Cambiar de conversación" groups={talks} onact={(id) => void talk(id)}>{#snippet trigger()}<span class="cut">{now?.replying !== undefined ? `${stepOf(now.report?.steps?.at(-1) ?? { kind: 'thinking', ms: 0, count: 1, failed: false })}…` : talkName}</span><ChevronDown size={13} strokeWidth={2.25} />{/snippet}</Options>
			</span>
		</div>
		<div class={['tools', { glass: phone }]} {@attach phone ? lens : undefined}>
			<button type="button" class={['tool', { watching: call.room === bot.id }]} aria-label="Llamar a {bot.name}" title="Llamar" onclick={() => void call.start(bot.id)}><Phone size={17} strokeWidth={1.75} /></button>
			<button type="button" class={['tool', { watching: watched }]} aria-pressed={watched} aria-label={watched ? 'Cerrar su mini PC' : 'Ver su mini PC'} title={watched ? 'Cerrar su mini PC' : 'Ver su mini PC'} onclick={() => watch(!watched)}><Monitor size={17} strokeWidth={1.75} /></button>
			<Options label="Opciones de {bot.name}" groups={[[{ value: 'ajustes', label: `Ajustes de ${bot.name}`, icon: Settings }]]} onact={() => void goto(`/bots?bot=${bot.id}`)}>{#snippet trigger()}<EllipsisVertical size={17} strokeWidth={1.75} />{/snippet}</Options>
		</div>
	</header>
{/snippet}
{#snippet strip()}
	<div class="strip"><BotPc bot={above!} small>{#snippet after()}<button type="button" class="tool" aria-label="Verlo entero" onclick={() => void goto(to({ ver: 'entero' }), { reset: false })}><Maximize size={18} strokeWidth={1.75} /></button><button type="button" class="tool" aria-label="Cerrar" onclick={() => watch(false)}><X size={18} strokeWidth={1.75} /></button>{/snippet}</BotPc></div>
{/snippet}

<div class="inbox" bind:clientWidth={width}>
	{#if !crm.data.bots.length}
		<div class="nothing">
			<Blank title="Aún no hay equipo">
				Crea un bot y podrás hablar con él aquí. Con dos o más, juntarlos en un grupo.
				{#snippet actions()}<Button look="primary" label="Ir a Bots" href={at(`/bots`)} />{/snippet}
			</Blank>
		</div>
	{:else}
		<div class={['sheet window', { split }]} bind:this={frame}>
			<div class={['list', { away: !both && open && !shell.phone.current, folded: seen && beside }]} inert={!!seen || (!both && !!open)}>
				<header class="team">
					<h1 class="page-title">Equipo</h1>
					<span class="by-top"><Button size="small" icon={Plus} label="Nuevo grupo" onclick={() => (shell.making = 'grupo')} /></span>
				</header>
				<div class="views"><Segments size="small" bind:value={view} options={[{ value: 'chats', label: 'Chats' }, { value: 'llamadas', label: 'Llamadas' }]} label="Qué se ve" /></div>
				{#if view === 'llamadas'}
					<ul>
						{#each calls as { room, one } (one.id)}
							<li class="was">
								<a href={at(`/equipo?con=${room.id}`)} class={{ current: open?.id === room.id }}>
									<Faces {room} size={48} />
									<span class="what"><span class="top"><span class="name cut">{titleOf(room)}</span></span><span class="under"><span class="last cut">Duró {clock(one.call!)}. {moment(one.at)}</span></span></span>
								</a>
								<ToolButton label="Llamar a {titleOf(room)}" title="Llamar" onclick={() => ring(room.id)}><Phone size={18} strokeWidth={1.75} /></ToolButton>
							</li>
						{/each}
						<li class="whom quiet">{calls.length ? 'Llamar a' : 'Aún no has llamado a nadie. Elige con quién hablar.'}</li>
						{#each crm.rooms as room (room.id)}
							<li class="was">
								<a href={at(`/equipo?con=${room.id}`)}><Faces {room} size={40} /><span class="what"><span class="top"><span class="name cut">{titleOf(room)}</span></span><span class="under"><span class="last cut">{room.name ? new Intl.ListFormat('es').format(room.bots.map(crm.nameOf)) : crm.bot(room.id)?.does}</span></span></span></a>
								<ToolButton label="Llamar a {titleOf(room)}" title="Llamar" onclick={() => ring(room.id)}><Phone size={18} strokeWidth={1.75} /></ToolButton>
							</li>
						{/each}
					</ul>
				{:else}
				<ul>
					{#each crm.rooms as room (room.id)}
						{@const last = room.said.at(-1)}
						{@const now = crm.typing?.room === room.id ? crm.typing : crm.asksIn(room.id)}
						<li>
							<a href={at(`/equipo?con=${room.id}`)} class={{ current: open?.id === room.id, unread: room.unread }} aria-current={open?.id === room.id ? 'true' : undefined}>
								<Faces {room} size={48} />
								<span class="what">
									<span class="top"><span class="name cut">{titleOf(room)}</span>{#if last}<time datetime={new Date(last.at).toISOString()}>{ago(last.at, Date.now()).replace('hace ', '')}</time>{/if}</span>
									<span class="under">
										<span class="last cut">{now ? `${crm.nameOf(now.bot)}: ${now.words}${now.mood === 'waiting' ? '' : '…'}` : !room.name && lately(room.id) ? lately(room.id) : last ? `${room.name || last.by === 'yo' ? `${crm.nameOf(last.by)}: ` : ''}${lineOf(last)}` : crm.bot(room.id)?.does || 'Sin mensajes'}</span>
										{#if !room.name && pending.of(room.id)}<span class="many figures" title="Espera tu respuesta">{pending.of(room.id)}</span>{:else if room.unread}<span class="many figures" title="Sin leer">{room.unread}</span>{/if}
									</span>
								</span>
							</a>
							{#if now}<InkRim {now} />{/if}
						</li>
					{/each}
				</ul>
				{/if}
			</div>
			{#if seen && beside}
				<nav class="rail" aria-label="Tus bots" in:fade={{ duration: 200 }}>
					<button type="button" class="tool" aria-label="Ver la lista" title="Ver la lista" onclick={() => watch(false)}><PanelLeft size={18} strokeWidth={1.75} /></button>
					{#each crm.rooms as room (room.id)}
						<a href={at(`/equipo?con=${room.id}`)} class={{ current: open?.id === room.id, busy: !room.name && busy(room.id) }} aria-current={open?.id === room.id ? 'true' : undefined} title={titleOf(room)} aria-label={titleOf(room)}>
							<Faces {room} size={34} />
							{#if !room.name && pending.of(room.id)}<span class="many figures">{pending.of(room.id)}</span>{/if}
						</a>
					{/each}
				</nav>
			{/if}
			{#if open}
				<div class={['open', { narrow: seen && beside }]} inert={!!seen && !beside} transition:slide={phone}>
					{#key `${kept!.id} ${here.home} ${here.session}`}
						{#if here.home && here.bot}<HomeChat bot={here.bot} session={here.session} head={top} pc={above ? strip : undefined} />
						{:else}<RoomView room={kept!} watching={watched} onedit={() => (editing = true)} />{/if}
					{/key}
				</div>
				{#if above && whole}<div class="whole-pc"><BotPc bot={above}>{#snippet after()}<button type="button" class="tool" aria-label="Volver al chat" onclick={() => void goto(to({ ver: 'si' }), { reset: false })}><Minimize size={18} strokeWidth={1.75} /></button>{/snippet}</BotPc></div>{/if}
				{#if seen}
					<div class={['seen', { over: !beside }]} data-wall={beside ? '' : undefined} transition:expand><div class="whole">
						<BotPc bot={screen!}>
							{#snippet before()}
								{#if !beside}<Button size="small" icon={ChevronLeft} label="Chat" onclick={() => (alone ? watch(false) : see())} />{/if}
								{#if kept!.bots.length > 1}<Select value={screen!.id} options={crm.data.bots.filter((one) => kept!.bots.includes(one.id)).map((one) => ({ value: one.id, label: one.name }))} label="De qué bot" onchange={see} />{/if}
							{/snippet}
							{#snippet after()}{#if beside}<ToolButton label="Cerrar" icon={X} onclick={() => (alone ? watch(false) : see())} />{/if}{/snippet}
						</BotPc>
					</div></div>
				{/if}
			{:else if both}
				<div class="open nothing"><Blank title="Elige con quién hablar">O junta a varios bots en un grupo.</Blank></div>
			{/if}
		</div>
	{/if}
</div>

<Group bind:open={() => shell.making === 'grupo', (to) => (shell.making = to ? 'grupo' : undefined)} />
{#if open?.name}<Group bind:open={editing} room={open} />{/if}

<style>
	.views {
		padding: 0 0.875rem 0.625rem;
	}
	.was {
		display: flex;
		align-items: center;

		& > a {
			flex: 1;
			min-width: 0;
		}
		& > :global(.tool) {
			flex: none;
			width: 2.5rem;
			height: 2.5rem;
			margin-right: 0.625rem;
		}
	}
	.whom {
		padding: 0.875rem 1rem 0.375rem;
		font-size: 0.8125rem;
	}
	:global(.inbox .list) .team {
		display: flex;
		align-items: center;
		justify-content: space-between;
	}
	/* El chat, estrecho a la izquierda, y el navegador con todo lo demás. */
	.window {
		--rail: 4.25rem;
		--wide: clamp(20rem, 36%, 30rem);
		--chat: calc(var(--wide) + var(--rail));
		/** Lo que mide la cabecera de un chat. */
		--head: 4.5rem;
		position: relative;

		/* Mientras el mini PC llega, lo que aún no ha cubierto se ve como el fondo del chat, que ya está en su ancho. */
		&.split {
			background: linear-gradient(to right, transparent var(--chat), var(--wall) var(--chat)) 0 var(--head) no-repeat, linear-gradient(var(--surface), var(--surface));
		}
	}
	:global(.inbox) .open.narrow {
		flex: none;
		width: var(--wide);
		container-type: inline-size;
	}
	/* Las caras de los bots, a mano para pasar de uno a otro sin soltar la pantalla. */
	.rail {
		display: flex;
		flex: none;
		flex-direction: column;
		align-items: center;
		gap: 0.375rem;
		width: var(--rail);
		/* Tapa la lista, que se va por debajo. */
		position: relative;
		z-index: 1;
		background: linear-gradient(var(--surface), var(--surface)) var(--color-page);
		padding-block: 0.75rem;
		border-right: 1px solid var(--color-line);
		overflow-y: auto;
		scrollbar-width: none;

		& > :global(.tool) {
			flex: none;
			margin-bottom: 0.25rem;
		}
		& a {
			position: relative;
			display: grid;
			flex: none;
			place-items: center;
			width: 3rem;
			height: 3rem;
			border-radius: 0.875rem;

			&:hover {
				background-color: color-mix(in oklab, var(--color-ink) 5%, transparent);
			}
			&.current {
				background-color: color-mix(in oklab, var(--accent) 20%, transparent);
			}
			&:focus-visible {
				outline: 2px solid var(--color-ink);
			}
		}
		& .many {
			position: absolute;
			top: 0;
			right: 0;
			min-width: 1.125rem;
			padding-inline: 0.25rem;
			border-radius: 999px;
			background-color: var(--accent);
			color: light-dark(#fff, var(--color-page));
			font-size: 0.6875rem;
			font-weight: 600;
			line-height: 1.125rem;
			text-align: center;
		}
	}
	.tools {
		display: flex;
		flex: none;
		gap: 0.25rem;
	}
	.watching {
		background-color: color-mix(in oklab, var(--color-ink) 9%, transparent);
		color: var(--color-ink);
	}
	/* En qué conversación se está, bajo su nombre: tocándolo se pasa a otra. */
	.person :global(.which) {
		display: flex;
		align-items: center;
		gap: 0.1875rem;
		min-width: 0;
		max-width: 100%;
		width: fit-content;
		border-radius: var(--round-xs);
		color: var(--color-muted);
		font-size: 0.8125rem;
		line-height: 1.125rem;
		cursor: pointer;

		&:hover {
			color: var(--color-ink);
		}
		&:focus-visible {
			outline: 2px solid var(--color-ink);
			outline-offset: 2px;
		}
	}
	.person a {
		flex: none;
		border-radius: 50%;
	}
	/* En el teléfono, su mini PC encima del chat, y entero si se pide. */
	.strip {
		flex: none;
		height: calc(min(100vw, 48rem) * 0.684 + 2.75rem);
		border-block: 1px solid var(--color-line);
	}
	.whole-pc {
		position: absolute;
		inset: 0;
		z-index: 6;
		padding-top: env(safe-area-inset-top);
		background-color: var(--color-page);
	}
	/* La lista se va entera por la izquierda, sin encogerse, y a la vez que llega el mini PC. Se la ve hasta que ha salido. */
	:global(.inbox) .list {
		transition: visibility 320ms;

		&.folded {
			margin-left: calc(-1 * clamp(18rem, 36%, 24rem));
			visibility: hidden;
		}
	}
	/* Fuera de la fila, con su tamaño de siempre: al irse, el chat ya ocupa su sitio por debajo. */
	.seen {
		position: absolute;
		inset: 0 0 0 auto;
		z-index: 2;
		width: calc(100% - var(--chat));
		overflow: hidden;
		background: linear-gradient(var(--surface), var(--surface)) var(--color-page);

		&.over {
			width: 100%;
		}
	}
	.whole {
		height: 100%;
		border-left: 1px solid var(--color-line);

		.over & {
			border-left: 0;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		:global(.inbox) .list {
			transition: none;
		}
	}
</style>
