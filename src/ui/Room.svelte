<script lang="ts">
	import { at as way } from '../shell/route.svelte';
	import { goto } from '$app/navigation';
	import { botMention, Button, Input, mentionPartsOf, Presence, ToolButton } from '@botzcore/ui';
	import AppWindow from '@lucide/svelte/icons/app-window';
	import Check from '@lucide/svelte/icons/check';
	import ChevronLeft from '@lucide/svelte/icons/chevron-left';
	import Copy from '@lucide/svelte/icons/copy';
	import EllipsisVertical from '@lucide/svelte/icons/ellipsis-vertical';
	import Pencil from '@lucide/svelte/icons/pencil';
	import RotateCw from '@lucide/svelte/icons/rotate-cw';
	import ScrollText from '@lucide/svelte/icons/scroll-text';
	import AudioLines from '@lucide/svelte/icons/audio-lines';
	import Phone from '@lucide/svelte/icons/phone';
	import Settings from '@lucide/svelte/icons/settings-2';
	import Trash from '@lucide/svelte/icons/trash-2';
	import { tick, untrack } from 'svelte';
	import { crm } from '../crm/crm.svelte';
	import { lens } from './lens';
	import { firstPage, near } from './near';
	import { shell } from './shell.svelte';
	import { dayOf, hour } from '../crm/said';
	import type { Line, Room } from '../crm/types';
	import { bare, clock } from '../crm/gist';
	import { call } from './call.svelte';
	import About from './About.svelte';
	import BotWords from './BotWords.svelte';
	import Buddies from './Buddies.svelte';
	import Face from './Face.svelte';
	import Faces from './Faces.svelte';
	import Choices from './Choices.svelte';
	import HoldNote from './HoldNote.svelte';
	import Voice from './Voice.svelte';
	import { lending } from './lending';
	import Mentions from './Mentions.svelte';
	import type { Option } from './option';
	import Options from './Options.svelte';
	import { simple, titleOf } from './rooms';
	import { copy, selected, menuHere } from './talking';
	import { paper } from './paper';

	// Lo que se habla con un bot, o con varios en un grupo. Nada de esto le llega a un cliente. Con una @ se llama a otro, que
	// entra en la conversación, y lo que se acuerde se puede dejar como regla de los que están.
	let { room, watching = false, onedit }: { room: Room; /** Si se está viendo al lado el navegador de uno. */ watching?: boolean; onedit: () => void } = $props();
	const phone = $derived(shell.phone.current);
	const calling = $derived(call.room === room.id);
	const title = $derived(titleOf(room));
	const others = $derived(room.bots.filter((id) => id !== room.id).map(crm.nameOf));
	const typing = $derived(crm.typing?.room === room.id ? crm.typing : crm.asksIn(room.id));
	/** Si uno preguntó algo y espera: lo que se escriba es la respuesta. */
	const asked = $derived(crm.askedIn(room.id));
	const answerable = $derived(asked ? asked.id : typing ? undefined : room.said.at(-1)?.id);
	$effect(() => {
		void room.id;
		untrack(() => crm.wake(room.id));
	});
	$effect(() => {
		if (asked) untrack(() => crm.heed(room.id));
	});
	/** Quién fue el último que hizo algo: al acabar, lo que lo cuenta aún se está quitando. */
	let was: typeof typing;
	const doing = $derived((was = typing ?? was));
	const list = new Intl.ListFormat('es', { type: 'conjunction' });
	const names = (ids: string[]) => list.format(ids.map(crm.nameOf));

	/** Cuántos se pintan, contando desde el último: los de antes, al ir subiendo hacia ellos. */
	let shown = $state(firstPage(48));
	async function earlier() {
		const [high, top] = [thread?.scrollHeight ?? 0, thread?.scrollTop ?? 0];
		shown += 16;
		await tick();
		if (thread) thread.scrollTop = top + thread.scrollHeight - high;
	}

	const days = $derived.by(() => {
		const out: { day: string; runs: Line[][] }[] = [];
		for (const one of room.said.slice(-shown)) {
			const day = dayOf(one.at);
			let last = out.at(-1);
			if (last?.day !== day) out.push((last = { day, runs: [] }));
			const run = last.runs.at(-1);
			if (run && run[0].by === one.by) run.push(one);
			else last.runs.push([one]);
		}
		return out;
	});

	/** Al que se le está activando el navegador que pidió. */
	let lent = $state<string>();
	async function lend(line: string) {
		lent = line;
		const why = await crm.lend(room.id, line);
		lent = undefined;
		if (why) shell.tell(why);
	}

	let thread = $state<HTMLElement>();
	$effect(() => {
		void [room.said.length, typing?.bot];
		void tick().then(() => thread?.scrollTo({ top: thread.scrollHeight }));
	});
	$effect(() => {
		if (room.unread) crm.looked(room.id);
	});

	/** Qué hacen los bots mientras se les escribe y mientras contestan: lo leen el campo y los que van sentados en él. */
	const presence = new Presence();
	let answering = false;
	$effect(() => {
		// Con uno solo, lo que hace se le ve a él; con varios, a cada uno lo suyo (Buddies.svelte).
		const now = typing ?? (room.bots.length === 1 ? crm.doingOf(room.bots[0]) : undefined);
		untrack(() => {
			if (now) [presence.at, presence.words] = room.bots.length === 1 ? [now.mood, now.words] : [undefined, undefined];
			else if (answering) presence.ended('complete');
			answering = !!now;
		});
	});

	let text = $state('');
	let field = $state<HTMLElement | null>(null);
	let caret = $state<number | null>(null);
	let input = $state<Input>();
	let menu = $state<Mentions>();
	function send() {
		if (!text.trim()) return;
		crm.ask(room.id, text.trim());
		if (calling && call.speaking) call.interrupt();
		text = '';
	}

	const optionsOf = $derived<Option[][]>([
		room.name ? [{ value: 'editar', label: 'Editar grupo', icon: Pencil }] : [{ value: 'ajustes', label: `Ajustes de ${title}`, icon: Settings }],
		room.name || room.said.length ? [{ value: 'quitar', label: room.name ? 'Eliminar grupo' : 'Vaciar chat', icon: Trash, danger: true }] : []
	]);
	function onact(value: string) {
		if (value === 'editar') onedit();
		if (value === 'ajustes') void goto(`/bots?bot=${room.id}`);
		if (value === 'quitar') {
			// Al quitarlo deja de haber conversación: lo que se necesite de ella, antes.
			const group = !!room.name;
			crm.leave(room.id);
			if (group) void goto('/equipo?con=', { reset: false });
		}
	}
	const lineOptions = $derived<Option[][]>([
		[{ value: 'copiar', label: 'Copiar', icon: Copy }],
		[
			...room.bots.map((id) => ({ value: id, label: `Guardar como regla de ${crm.nameOf(id)}`, icon: ScrollText })),
			...(room.bots.length > 1 ? [{ value: 'todos', label: 'Guardar como regla de todos', icon: ScrollText }] : [])
		]
	]);
	/** El mensaje sobre el que se abre el menú; sobre el fondo, ninguno: sale el del chat. */
	let over = $state<Line>();
	let taken = '';
	const point = (event: Event) => {
		if (event.type === 'contextmenu') taken = selected();
		const id = (event.target as Element).closest<HTMLElement>('[data-said]')?.dataset.said;
		over = id ? room.said.find((one) => one.id === id) : undefined;
	};
	function online(value: string, one: Line) {
		const words = one.rule ?? bare(simple(one.text));
		if (value === 'copiar') void copy(taken || words);
		else crm.teach(value === 'todos' ? room.bots : [value], words);
	}
</script>

{#snippet face(id: string, size: number)}<Face who={id} {size} />{/snippet}

<section class="talking" aria-label="Conversación con {title}">
	<header>
		<a {@attach phone ? lens : undefined} class={['back', phone ? 'round' : 'tool']} href={watching ? `/equipo?con=${room.id}` : phone ? '/equipo' : '/equipo?con='} aria-label="Volver al equipo" onclick={(event) => shell.back(event)}><ChevronLeft size={phone ? 24 : 18} strokeWidth={1.75} /></a>
		<button type="button" {@attach phone ? lens : undefined} class={['person', { glass: phone }]} title={room.name ? 'Editar grupo' : `Ajustes de ${title}`} onclick={() => onact(room.name ? 'editar' : 'ajustes')}>
			<Faces {room} size={phone ? 36 : 40} />
			<span>
				<strong class="cut">{title}</strong>
				<span class="quiet cut">{room.name ? ['Tú', ...room.bots.map(crm.nameOf)].join(', ') : others.length ? `Con ${list.format(others)}` : crm.bot(room.id)?.does}</span>
			</span>
		</button>
		<div class={['tools', { glass: phone }]} {@attach phone ? lens : undefined}>
		<button type="button" class={['tool', { watching: calling }]} aria-label={calling ? 'Volver a la llamada' : `Llamar a ${title}`} title={calling ? 'Volver a la llamada' : 'Llamar'} onclick={() => void call.start(room.id)}><Phone size={17} strokeWidth={1.75} /></button>
		<a class={['tool', { watching }]} href={way(`/equipo?con=${room.id}${watching ? '' : `&ver=${room.bots[0]}`}`)} aria-label={watching ? 'Cerrar el navegador' : room.name ? 'Ver sus navegadores' : 'Ver su navegador'} title={watching ? 'Cerrar el navegador' : room.name ? 'Ver sus navegadores' : 'Ver su navegador'}><AppWindow size={17} strokeWidth={1.75} /></a>
		<Options label="Opciones del chat" groups={optionsOf} {onact}>
			{#snippet trigger()}<EllipsisVertical size={17} strokeWidth={1.75} />{/snippet}
		</Options>
		</div>
	</header>

	<div class="wall" {@attach paper}>
		<Options label={over ? 'Opciones del mensaje' : 'Opciones del chat'} groups={over ? lineOptions : optionsOf} onact={(value) => (over ? online(value, over) : onact(value))}>
			{#snippet area(props)}
		<div {...props} class="thread" bind:this={thread} oncontextmenucapture={point} onpointerdowncapture={point}>
			<div class="lines" role="log" aria-label="Mensajes">
				{#if shown < room.said.length}{#key shown}<div {@attach near(() => void earlier(), 400)}></div>{/key}{/if}
				{#each days as { day, runs } (day)}
					<p class="day">{day}</p>
					{#each runs as run (run[0].id)}
						<div class="run">
							{#each run as one, at (one.id)}
								{#if one.call}
									<p class="day called"><Phone size={13} strokeWidth={2} />Llamada de {clock(one.call)}</p>
								{:else}
								<div class={['line', { ours: one.by === 'yo' }]}>
									<div class={['bubble', { tail: !at }]} data-said={one.id}>
										{#if one.by !== 'yo' && !at}<p class="bot"><Face who={one.by} size={15} />{crm.nameOf(one.by)}</p>{/if}
										{#if one.about}<About about={one.about} />{/if}
										{#each one.media ?? [] as it, nth (nth)}{#if it.kind === 'audio'}<Voice audio={it} face={{ who: one.by }} />{/if}{/each}
										<div class="words">{#if one.by !== 'yo'}<BotWords text={one.text} />{:else}{#each mentionPartsOf(one.text) as part, index (index)}{#if part.mention}<a class="named" href={way(`/equipo?con=${part.mention.ref}`)}>@{crm.bot(part.mention.ref)?.name ?? part.mention.name}</a>{:else}{part.text}{/if}{/each}{/if}<span class="meta figures">{#if one.spoken}<span role="img" aria-label="Dicho en una llamada" title="Dicho en una llamada"><AudioLines size={13} strokeWidth={2} /></span>{/if}<time datetime={new Date(one.at).toISOString()}>{hour(one.at)}</time></span></div>
										{#if one.choices}<Choices choices={one.choices} open={one.id === answerable} onpick={(text) => crm.ask(room.id, text)} />{/if}
										{#if one.screen && one.id === room.said.at(-1)?.id}
											<div class="rule">
												<p>{lending(crm.nameOf(one.by))}</p>
												<Button size="small" look="primary" icon={AppWindow} label="Activar y continuar" disabled={lent === one.id} onclick={() => lend(one.id)} />
											</div>
										{/if}
										{#if one.failed && one.id === room.said.at(-1)?.id}
											<div class="rule"><Button size="small" look="bordered" icon={RotateCw} label="Volver a intentar" disabled={!!typing} onclick={() => crm.again(room.id, one.id)} /></div>
										{/if}
										{#if one.rule}
											{@const known = crm.knows(room.bots, one.rule)}
											<div class="rule">
												<p>{one.rule}</p>
												{#if known}<p class="known"><Check size={15} strokeWidth={2} />Ya es regla de {names(room.bots)}</p>
												{:else}<Button size="small" look="primary" icon={ScrollText} label="Guardar como regla de {names(room.bots)}" onclick={() => crm.teach(room.bots, one.rule!)} />{/if}
											</div>
										{/if}
										<div class="acts">
											<ToolButton label="Opciones del mensaje" icon={EllipsisVertical} aria-haspopup="menu" onclick={menuHere} />
										</div>
									</div>
								</div>
								{/if}
							{/each}
						</div>
					{/each}
				{:else}
					<p class="day none">{room.name ? `Cuéntales qué hay que resolver. Contestan todos, o solo a quien nombres con @.` : `Pregúntale o pídele algo a ${title}. Con @ llamas a otro bot.`}</p>
				{/each}
				{#if typing && room.bots.length > 1}<p class="day typing" role="status"><Face who={doing!.bot} size={20} live />{crm.nameOf(doing!.bot)}: {doing!.words}{asked ? '' : '…'}</p>{/if}
			</div>
		</div>
			{/snippet}
		</Options>
		<form onsubmit={(event) => (event.preventDefault(), send())}>
			<Mentions bind:this={menu} bots={crm.data.bots.filter((one) => one.id !== room.id)} {text} {caret} put={(from, to, written, at) => input?.put(from, to, written, at)} />
			<!-- El pie y su clase son lo que busca la pintura de los bots (toss/splashes.ts) para seguir las esquinas del campo. -->
			<footer>
			<Buddies {room} {presence} />
			<div class="chat-entry">
			<Input bind:this={input} {presence} bind:text bind:field bind:caret busy={false} onkey={(event) => menu?.key(event) ?? false} faces={(id) => crm.bot(id)} {face} onsend={send} placeholder={asked ? `Contéstale a ${crm.nameOf(asked.bot)}…` : room.name ? 'Escríbele al grupo, o a uno con @…' : `Escríbele a ${title}, o llama a otro con @…`} />
			<HoldNote empty={!text.trim()} hearer="bot" onnote={(media) => crm.ask(room.id, '', false, undefined, [media])} />
			</div>
			</footer>
		</form>
	</div>
</section>

<style>
	.tools {
		display: flex;
		gap: 0.375rem;
	}
	.watching {
		background-color: color-mix(in oklab, var(--color-ink) 9%, transparent);
		color: var(--color-ink);
	}
	form {
		position: relative;
	}
	.named {
		color: var(--color-good);
		font-weight: 600;

		&:hover {
			text-decoration: underline;
		}
	}
	.rule {
		display: grid;
		justify-items: start;
		gap: 0.5rem;
		margin-block: 0.375rem 0.25rem;
		padding: 0.625rem 0.75rem;
		border-radius: calc(var(--bubble) * 0.7);
		background-color: color-mix(in oklab, var(--color-ink) 7%, transparent);

		& p {
			font-weight: 500;
		}
		& .known {
			display: flex;
			align-items: center;
			gap: 0.375rem;
			color: var(--color-good);
			font-size: 0.8125rem;
		}
	}
	/* Las opciones, al lado del mensaje: aquí un mensaje puede llevar una regla, y encima la taparían. */
	.acts {
		position: absolute;
		top: 0;
		left: calc(100% + 0.25rem);
		opacity: 0;
		transition: opacity 140ms var(--ease-fluid);

		.ours & {
			right: calc(100% + 0.25rem);
			left: auto;
		}
		.line:hover &,
		&:focus-within {
			opacity: 1;
		}
	}
	.typing {
		display: flex;
		align-items: center;
		align-self: flex-start;
		gap: 0.375rem;
	}
	@media (hover: none) {
		.acts {
			opacity: 0.7;
		}
	}
</style>
