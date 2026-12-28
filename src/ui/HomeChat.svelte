<script lang="ts">
	import { Drafting, Input, Markdown, Me, Presence, ToolButton } from '@botzcore/ui';
	import ArrowDown from '@lucide/svelte/icons/arrow-down';
	import Bell from '@lucide/svelte/icons/bell';
	import Check from '@lucide/svelte/icons/check';
	import CircleAlert from '@lucide/svelte/icons/circle-alert';
	import Clock from '@lucide/svelte/icons/clock-3';
	import Copy from '@lucide/svelte/icons/copy';
	import EllipsisVertical from '@lucide/svelte/icons/ellipsis-vertical';
	import RotateCw from '@lucide/svelte/icons/rotate-cw';
	import ScrollText from '@lucide/svelte/icons/scroll-text';
	import Square from '@lucide/svelte/icons/square';
	import X from '@lucide/svelte/icons/x';
	import { onMount, tick, untrack, type Snippet } from 'svelte';
	import { fade, fly } from 'svelte/transition';
	import { eased } from '@botzcore/ui/look';
	import { mine } from '../crm/account.svelte';
	import { crm } from '../crm/crm.svelte';
	import { bare, tame } from '../crm/gist';
	import { pending } from '../crm/pending.svelte';
	import { places } from '../crm/places.svelte';
	import { dayOf } from '../crm/said';
	import type { Bot } from '../crm/types';
	import { choicesIn } from '../shell/asked';
	import { moodIn, stepOf } from '../shell/deeds';
	import { heart, type Attached, type Word } from '../shell/heart.svelte';
	import { outbox } from '../shell/outbox.svelte';
	import BotWords from './BotWords.svelte';
	import Buddies from './Buddies.svelte';
	import Deeds from './Deeds.svelte';
	import Files from './Files.svelte';
	import HoldNote from './HoldNote.svelte';
	import { near } from './near';
	import type { Option } from './option';
	import Options from './Options.svelte';
	import { shell } from './shell.svelte';
	import Ticks from './Ticks.svelte';
	import { copy, menuHere, selected } from './talking';
	import { paper } from './paper';

	// Una conversación de botzcore con un bot: su Home o cualquiera de las que tenga abiertas. Es la misma que se ve allí, y lo que se diga en
	// un sitio aparece en el otro; aquí va con el aspecto de los demás chats de Plus (chat.css).
	let { bot, session = bot.id, head, pc }: { bot: Bot; session?: string; head: Snippet; /** Su mini PC, donde va encima de lo que se dice. */ pc?: Snippet } = $props();
	const chat = $derived(heart.chat(bot.id, session));
	const room = $derived(crm.rooms.find((one) => one.id === bot.id));
	/** Cuándo se tecleó por última vez en el campo. */
	let typed = 0;
	const place = $derived(heart.writing(bot.id, session, () => Date.now() - typed < 8000));
	const drafting = new Drafting(() => place);
	$effect(() => {
		void drafting.text;
		if (field && field.contains(document.activeElement)) typed = Date.now();
	});

	let failed = $state(false);
	function bring() {
		failed = false;
		void heart.visit(bot.id, session).catch(() => (failed = true));
	}
	$effect(() => {
		void [bot.id, session];
		if (heart.chats && !chat) untrack(bring);
	});

	const busy = $derived(chat?.replying !== undefined);
	const step = $derived(chat?.report?.steps?.at(-1));
	/** El aviso con que el escritorio despierta al bot no lo escribió nadie. */
	const isNotice = (word?: Word) => word?.who === 'botzcore:desktop';
	/** Si lo que lo despertó no le hizo falta: botzcore tampoco lo enseña. */
	const silent = (word: Word) => isNotice(word) && chat?.activities?.[word.id]?.acknowledgement === '' && !chat.activities[word.id]?.failure;
	const words = $derived((chat?.spoken ?? []).filter((one) => !silent(one)));
	/** Lo que la persona ya envió y aún no está en la conversación: lo que va de camino, y lo que espera en la cola a que acabe. */
	const leaving = $derived(outbox.of(session));
	const queued = $derived(chat?.queued ?? []);
	const parked = $derived(outbox.parked(session, chat));
	/** Hasta cuándo lo leyó el bot: si está contestando, todo. */
	const heard = $derived(busy ? Infinity : (words.findLast((one) => one.by === 'bot')?.at ?? 0));
	const members = $derived('members' in places.here ? places.here.members : []);
	/** Quién lo dijo, si fue otra persona del negocio. */
	const other = (word: Word) => (word.by === 'person' && word.who && word.who !== mine.email && !isNotice(word) ? word.who : undefined);
	const sideOf = (word: Word) => (word.by === 'bot' ? 'bot' : word.sender ? `de ${word.sender.name}` : (other(word) ?? 'yo'));

	/** Cuántos se pintan, contando desde el último: los de antes, al ir subiendo hacia ellos. */
	let shown = $state(8);
	type Row = { id: string; notice?: Word; run: Word[] };
	const days = $derived.by(() => {
		const out: { day: string; rows: Row[] }[] = [];
		for (const one of words.slice(-shown)) {
			const day = dayOf(one.at);
			let last = out.at(-1);
			if (last?.day !== day) out.push((last = { day, rows: [] }));
			const row = last!.rows.at(-1);
			if (isNotice(one)) last!.rows.push({ id: one.id, notice: one, run: [] });
			else if (row && !row.notice && sideOf(row.run[0]!) === sideOf(one)) row.run.push(one);
			else last!.rows.push({ id: one.id, run: [one] });
		}
		return out;
	});
	const hours = new Intl.DateTimeFormat('es', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
	/** Lo último, si es de la persona y se quedó sin respuesta. */
	const unanswered = $derived.by(() => {
		const last = words.at(-1);
		return !busy && last?.by === 'person' && !leaving.length && !queued.length && (chat?.why || chat?.activities?.[last.id]?.failure) ? last : undefined;
	});

	// Se sigue por el final mientras no se suba a leer. Lo de antes se añade por arriba sin mover lo que se está leyendo.
	let log = $state<HTMLElement>();
	/** Si se está leyendo más arriba. Solo cuenta si subió la persona: que el chat crezca no la mueve de donde estaba. */
	let away = $state(false);
	let pinned = true;
	let reached = 0;
	let loading = false;
	const gap = () => (log ? log.scrollHeight - log.clientHeight - log.scrollTop : 0);
	function end(smooth = false) {
		pinned = true;
		log?.scrollTo({ top: log.scrollHeight, behavior: smooth ? 'smooth' : 'instant' });
	}
	function scrolled() {
		const [was, left] = [reached, gap()];
		reached = log!.scrollTop;
		if (left < 32) pinned = true;
		else if (reached < was - 1) pinned = false;
		away = !pinned && left > 160;
	}
	// Lo que cambie de alto (una foto que llega, las respuestas a mano, el mini PC que se abre al lado) no despega el final.
	const follow = (node: HTMLElement) => {
		const seen = new ResizeObserver(() => pinned && log && (log.scrollTop = log.scrollHeight));
		seen.observe(node);
		seen.observe(node.parentElement!);
		return () => seen.disconnect();
	};
	async function earlier() {
		if (loading || !log) return;
		loading = true;
		if (shown >= words.length && chat?.older) await heart.before(bot.id, session).catch(() => undefined);
		const [high, top] = [log.scrollHeight, log.scrollTop];
		shown += 20;
		await tick();
		log.scrollTop = top + log.scrollHeight - high;
		loading = false;
	}
	$effect(() => {
		void [words.length, leaving.length, queued.length, chat?.replying, busy, asks?.id];
		if (pinned) void tick().then(() => end());
	});
	// Lo que se añade la persona la lleva al final, esté donde esté leyendo.
	let had = 0;
	$effect(() => {
		const now = words.length;
		if (had && now > had && words[now - 1]?.by === 'person' && !other(words[now - 1]!)) pinned = true;
		had = now;
	});

	/** Primero se pinta la conversación, y en cuanto se ve, el campo y quien se sienta en él: montarlo todo de una vez se notaba al abrir. */
	let settled = $state(false);
	onMount(() => {
		// En el teléfono el chat llega deslizándose: el campo se monta al parar, para no frenarlo a mitad de camino.
		const timer = setTimeout(() => (settled = true), shell.phone.current ? 360 : 40);
		return () => clearTimeout(timer);
	});

	const presence = new Presence();
	let answering = false;
	$effect(() => {
		const [now, at, why] = [busy, step, chat?.why];
		untrack(() => {
			if (now) [presence.at, presence.words] = [moodIn(at), undefined];
			else if (answering) presence.ended(why ? 'failed' : 'complete');
			answering = now;
		});
	});

	/** Lo que pregunta en esta conversación, si algo: se contesta aquí mismo con un toque. */
	const asks = $derived(pending.in(bot.id, session));
	const said = $derived(asks && pending.words(asks));
	$effect(() => {
		const one = asks;
		untrack(() => pending.hint(one));
	});
	/** Se toma con la tecla Tab: en el teléfono no la hay, y para eso están los botones de abajo. */
	const offered = $derived(!shell.phone.current && !drafting.text && asks ? pending.likely(asks) : '');

	let field = $state<HTMLElement | null>(null);
	let input = $state<Input>();
	let going = $state(false);
	function note(file: File) {
		drafting.attach([file]);
		going = true;
	}
	// La nota de voz, y lo que se envió con archivos a medio subir, sale solo en cuanto están en botzcore. Si alguno no llega, se queda en el campo.
	$effect(() => {
		if (!going || drafting.coming) return;
		going = false;
		if (drafting.files.length) untrack(send);
	});
	const complain = (wrong: unknown) => shell.tell(wrong instanceof Error ? wrong.message : 'No se pudo hacer');
	function send() {
		const taken = drafting.take();
		if (!taken) {
			if (drafting.coming) going = true;
			else if (drafting.files.length) shell.tell('Quita el archivo que no subió, o vuelve a subirlo.');
			return;
		}
		const { text, files } = taken;
		presence.sent();
		pinned = true;
		const at = files.length || !asks?.stopped ? undefined : asks.place;
		outbox.say(bot.id, session, text, { files, ...(at && 'question' in at && { guide: { turn: at.turn, question: at.question } }) });
	}

	/** El mensaje sobre el que se abre el menú. */
	let over = $state<Word>();
	let taken = '';
	const point = (event: Event) => {
		if (event.type === 'contextmenu') taken = selected();
		const id = (event.target as Element).closest<HTMLElement>('[data-said]')?.dataset.said;
		over = id ? words.find((one) => one.id === id) : undefined;
	};
	const lineOptions = $derived<Option[][]>([[{ value: 'copiar', label: 'Copiar', icon: Copy }, { value: 'regla', label: `Guardar como regla de ${bot.name}`, icon: ScrollText }]]);
	function onact(value: string) {
		if (!over) return;
		const text = bare(choicesIn(over.text).text);
		if (value === 'copiar') void copy(taken || text);
		else crm.teach([bot.id], taken || text);
	}
</script>

{#snippet hour(one: Word, own = false)}<span class="meta figures"><time datetime={new Date(one.at).toISOString()}>{hours.format(one.at)}</time>{#if own}<Ticks one={{ at: one.at, got: 'entregado' }} answered={heard} />{/if}</span>{/snippet}

<!-- Lo enviado que aún no está en la conversación: con su reloj, y debajo, solo si hace falta, qué pasa y qué se puede hacer. -->
{#snippet ahead(text: string, files: Attached[], at: number | undefined, trouble: boolean, under?: Snippet)}
	<div class="run" in:fly={{ y: 8, ...eased(180) }}>
		<div class="line ours">
			<div class={['bubble tail', { framed: !text && !!files.length }]}>
				{#if files.length}<Files {files} bot={bot.id} who="yo" />{/if}
				<div class="words">{text}<span class="meta figures">{#if at}<time datetime={new Date(at).toISOString()}>{hours.format(at)}</time>{/if}{#if trouble}<span class="unsent" role="img" aria-label="Sin enviar"><CircleAlert size={14} strokeWidth={2} /></span>{:else}<span class="leaving" role="img" aria-label={at ? 'Enviando' : 'En cola'}><Clock size={13} strokeWidth={2} /></span>{/if}</span></div>
			</div>
			{@render under?.()}
		</div>
	</div>
{/snippet}

<section class={['talking home', { watching: !!pc }]} aria-label="Conversación con {bot.name}">
	{@render head()}
	{@render pc?.()}
	<div class="wall" {@attach paper}>
		<Options label="Opciones del mensaje" groups={over ? lineOptions : []} {onact}>
			{#snippet area(props)}
		<div {...props} class="thread" bind:this={log} onscroll={scrolled} oncontextmenucapture={point} onpointerdowncapture={point}>
			<div class={['lines', { under: busy && leaving.length + queued.length > 0 }]} role="log" aria-label="Mensajes" {@attach follow}>
				{#if chat}
					{#if shown < words.length || chat.older}{#key `${shown} ${chat.older}`}<div {@attach near(() => void earlier(), 600)}></div>{/key}{/if}
					{#each days as { day, rows } (day)}
						<p class="day">{day}</p>
						{#each rows as { id, notice, run } (id)}
							{#if notice}
								<p class="day notice" title="Algo cambió en su escritorio y se puso a mirar"><Bell size={12} strokeWidth={2.25} />{notice.text.includes(' · ') ? notice.text.split(' · ')[0] : 'Escritorio'} <span class="figures">{hours.format(notice.at)}</span></p>
							{:else}
								{@const from = sideOf(run[0]!)}
								<div class="run">
									{#each run as one, at (one.id)}
										<div class={['line', { ours: from === 'yo' }]}>
											<div class={['bubble', { tail: !at, framed: !one.text && !!one.files?.length }]} data-said={one.id}>
												{#if !at && from !== 'yo' && from !== 'bot'}<p class="bot">{#if one.sender}{one.sender.name}{:else}<Me email={from} size={15} />{members.find((who) => who.email === from)?.name || from.split('@')[0]}{/if}</p>{/if}
												{#if one.by === 'bot'}<Deeds deed={chat.activities?.[one.id]} />{/if}
												{#if one.files?.length}<Files files={one.files} bot={bot.id} who={one.by === 'bot' ? bot.id : 'yo'} />{/if}
												<div class="words">{#if one.by === 'bot'}<BotWords text={choicesIn(one.text).text} />{:else}{one.text}{/if}{@render hour(one, from === 'yo')}</div>
												<div class="acts"><ToolButton label="Opciones del mensaje" icon={EllipsisVertical} aria-haspopup="menu" onclick={menuHere} /></div>
											</div>
										</div>
									{/each}
								</div>
							{/if}
						{/each}
					{:else}
						<p class="day none">Escríbele a {bot.name}. Lo verás también en botzcore.</p>
					{/each}
					{#if busy}
						<div class="run" in:fly={{ y: 8, ...eased(220) }}>
							<div class="line">
								<div class="bubble tail">
									{#if chat.report?.dialogue?.entries.length}<Deeds deed={chat.report} asked />{/if}
									{#if chat.replying?.trim()}<div class="words"><div class="writing"><Markdown text={tame(chat.replying)} growing /></div></div>
									{:else}<p class="doing" role="status"><span class="dots" aria-hidden="true"><i></i><i></i><i></i></span>{asks?.stopped ? 'Te espera' : step ? stepOf(step) : 'Pensando'}</p>{/if}
								</div>
							</div>
						</div>
					{/if}
					{#each leaving as one (one.id)}
						{#snippet under()}
							{#if one.state !== 'sending'}
								<p class={['trouble', { calm: one.state === 'waiting' }]} role="status">
									<span>{one.state === 'waiting' ? 'Sin conexión. Sale en cuanto vuelva.' : one.state === 'doubt' ? 'No se sabe si llegó.' : `No se envió. ${one.why ?? ''}`}</span>
									{#if one.state !== 'waiting'}<button type="button" onclick={() => outbox.again(one.id)}>Enviar otra vez</button>{/if}
									<button type="button" onclick={() => (outbox.drop(one.id), pending.reopen(one.pend))}>Quitar</button>
								</p>
							{/if}
						{/snippet}
						{@render ahead(one.text, one.files, one.at, one.state === 'doubt' || one.state === 'failed', under)}
					{/each}
					{#each queued as one (one.id)}
						{#snippet under()}
							<p class="trouble calm">
								<span>{parked ? 'En pausa' : 'En cola'}</span>
								{#if parked}<button type="button" onclick={() => void outbox.resume(bot.id, session).catch(complain)}>Enviar ahora</button>{/if}
								<button type="button" onclick={() => pending.reopen(outbox.unqueue(bot.id, session, one.id))}>Quitar</button>
							</p>
						{/snippet}
						{@render ahead(one.text, one.files ?? [], undefined, false, under)}
					{/each}
					{#if unanswered}
						<p class="day retry"><span>No contestó.</span><button type="button" onclick={() => void heart.retry(bot.id, session, unanswered.id).catch(complain)}><RotateCw size={13} strokeWidth={2.25} />Volver a intentar</button></p>
					{/if}
					{#if asks && said && !leaving.length && (parked || !queued.length)}
						{#if asks.title}<p class="step"><b>{asks.title}</b> {asks.ask}</p>{/if}
						<div class="picks" role="group" aria-label="Contestar a: {asks.ask}" in:fly={{ y: 10, delay: 60, ...eased(260) }}>
							{#if asks.binary}
								<button type="button" class="yes" onclick={() => pending.answer(asks, 'yes')}><Check size={17} strokeWidth={2.5} />Sí</button>
								<button type="button" class="no" onclick={() => pending.answer(asks, 'no')}><X size={17} strokeWidth={2.5} />No</button>
							{/if}
							{#each said.more.slice(0, asks.binary ? 2 : 4) as it (it)}<button type="button" onclick={() => pending.answer(asks, it)}>{it}</button>{/each}
						</div>
					{/if}
				{:else}
					<p class="day none" role="status">{#if failed}No se pudo traer la conversación. <button type="button" class="lead-to" onclick={bring}>Volver a intentarlo</button>{:else if !heart.chats}Conectando con botzcore…{:else}Trayendo la conversación…{/if}</p>
				{/if}
			</div>
		</div>
			{/snippet}
		</Options>
		<form onsubmit={(event) => (event.preventDefault(), send())}>
			{#if away}<button type="button" class="down" aria-label="Ir a lo último" title="Ir a lo último" transition:fade={{ duration: 140 }} onclick={() => end(true)}><ArrowDown size={20} strokeWidth={2} /></button>{/if}
			{#if busy}<button type="button" class="halt" transition:fade={{ duration: 140 }} onclick={() => outbox.hush(bot.id, session)}><Square size={11} fill="currentColor" strokeWidth={0} />Detener</button>{/if}
			<!-- El pie y su clase son lo que busca la pintura de los bots (toss/splashes.ts) para seguir las esquinas del campo. -->
			<footer>
				{#if !settled}<div class="soon" aria-hidden="true"></div>{:else}
				{#if room}<Buddies {room} {presence} />{/if}
				<div class="chat-entry">
					<Input bind:this={input} {presence} bind:text={drafting.text} bind:field files={drafting.files} onattach={drafting.attach} ondetach={drafting.detach} onretry={drafting.retry} busy={false} suggestion={offered} onsend={send} placeholder={asks?.stopped ? `Contéstale a ${bot.name}…` : `Escríbele a ${bot.name}…`} unable={heart.chats || chat ? undefined : 'Sin conexión con botzcore'} />
					<HoldNote empty={!drafting.text.trim() && !drafting.files.length} hearer="bot" onfile={note} />
				</div>
				{/if}
			</footer>
		</form>
	</div>
</section>

<style>
	.notice,
	.retry {
		display: flex;
		align-items: center;
		gap: 0.375rem;
	}
	.notice {
		background-color: color-mix(in oklab, var(--theirs) 65%, transparent);
		box-shadow: none;
		font-size: 0.6875rem;
	}
	.retry button {
		display: flex;
		align-items: center;
		gap: 0.25rem;
		color: var(--color-ink);
		font-weight: 600;
		cursor: pointer;
	}
	/* Con varias preguntas a la vez, a cuál van los botones. */
	.step {
		max-width: 32rem;
		margin: 0.5rem 0 0;
		color: var(--color-muted);
		font-size: 0.8125rem;
		line-height: 1.125rem;
	}
	.step b {
		color: var(--color-ink);
		font-weight: 600;
	}
	/* Que «Detener» no tape lo que se dice de lo enviado. */
	.under {
		padding-bottom: 3rem;
	}
	.calm {
		color: var(--color-muted);
	}
	/* En qué está, mientras no escribe nada. */
	.doing {
		display: flex;
		align-items: center;
		gap: 0.5rem;
		min-height: 1.5rem;
		padding-inline: 0.125rem 0.375rem;
		color: var(--color-muted);
		font-size: 0.875rem;
	}
	.dots {
		display: flex;
		gap: 0.1875rem;

		& i {
			width: 0.4375rem;
			height: 0.4375rem;
			border-radius: 50%;
			background-color: var(--accent);
			animation: hop 1.1s ease-in-out infinite;
		}
		& i:nth-child(2) {
			animation-delay: 140ms;
		}
		& i:nth-child(3) {
			animation-delay: 280ms;
		}
	}
	@keyframes hop {
		30% {
			transform: translateY(-0.25rem);
			opacity: 1;
		}
		0%,
		60%,
		100% {
			opacity: 0.45;
		}
	}
	.writing :global(.markdown > :last-child) {
		margin-bottom: 0;
	}
	/* Contestar con un toque, justo bajo la pregunta. */
	.picks {
		display: flex;
		flex-wrap: wrap;
		gap: 0.4375rem;
		max-width: min(85%, 34rem);

		& button {
			display: flex;
			align-items: center;
			gap: 0.375rem;
			min-height: 2.5rem;
			padding: 0.375rem 1rem;
			border-radius: 1.25rem;
			background-color: var(--theirs);
			box-shadow: 0 1px 1px rgb(0 0 0 / 0.13);
			color: color-mix(in oklab, var(--accent) 70%, var(--color-ink));
			font-size: 0.9375rem;
			font-weight: 600;
			line-height: 1.25rem;
			text-align: left;
			cursor: pointer;
			transition:
				scale 140ms var(--ease-fluid),
				background-color 160ms;

			&:hover {
				background-color: color-mix(in oklab, var(--accent) 12%, var(--theirs));
			}
			&:active {
				scale: 0.96;
			}
			&:focus-visible {
				outline: 2px solid var(--color-ink);
				outline-offset: 2px;
			}
		}
		& .yes,
		& .yes:hover {
			background-color: var(--accent);
			color: light-dark(#fff, var(--color-page));
		}
		& .no {
			color: var(--color-problem);
		}
	}
	/* Las opciones, al lado del mensaje, al acercarse. Con el dedo salen dejándolo presionado. */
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
	@media (hover: none) {
		.acts {
			display: none;
		}
	}
	form {
		position: relative;
	}
	/* Lo que mide el campo de una línea, con quien va encima. */
	.soon {
		height: 3.25rem;
		margin-top: 2.5rem;
		border-radius: 1.5rem;
		background-color: var(--color-card);
	}
	.down,
	.halt {
		position: absolute;
		right: 1rem;
		bottom: calc(100% + 0.25rem);
		z-index: 1;
		display: grid;
		place-items: center;
		height: 2.5rem;
		border-radius: 999px;
		background-color: var(--theirs);
		box-shadow: 0 2px 8px rgb(0 0 0 / 0.18);
		cursor: pointer;

		&:focus-visible {
			outline: 2px solid var(--color-ink);
			outline-offset: 2px;
		}
	}
	.down {
		width: 2.5rem;
	}
	.halt {
		display: flex;
		gap: 0.4375rem;
		height: 2rem;
		padding-inline: 0.75rem 0.875rem;
		font-size: 0.8125rem;
		font-weight: 600;
	}
	.down + .halt {
		right: 4rem;
		bottom: calc(100% + 0.5rem);
	}
	@media (prefers-reduced-motion: reduce) {
		.dots i {
			animation: none;
		}
	}
</style>
