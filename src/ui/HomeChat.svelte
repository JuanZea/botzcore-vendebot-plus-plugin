<script lang="ts">
	import { Button, ChatTabs, Drafting, Input, Presence, shownFile, Thread } from '@botzcore/ui';
	import Bell from '@lucide/svelte/icons/bell';
	import Check from '@lucide/svelte/icons/check';
	import X from '@lucide/svelte/icons/x';
	import { tick, untrack, type Snippet } from 'svelte';
	import { slide } from 'svelte/transition';
	import { eased } from '@botzcore/ui/look';
	import { seedOf } from '@botzcore/ui';
	import { goto } from '$app/navigation';
	import { choicesIn } from '../shell/asked';
	import { crm } from '../crm/crm.svelte';
	import { tame } from '../crm/gist';
	import { pending } from '../crm/pending.svelte';
	import type { Bot } from '../crm/types';
	import { heart, Moved, type Word } from '../shell/heart.svelte';
	import { moodIn } from '../shell/deeds';
	import Buddies from './Buddies.svelte';
	import Deeds from './Deeds.svelte';
	import HoldNote from './HoldNote.svelte';
	import { near } from './near';
	import { shell } from './shell.svelte';

	// Una conversación de botzcore con un bot: su Home o cualquiera de las que tenga abiertas. Es la misma que se ve allí, con su hilo, sus
	// pestañas y lo que se dejó a medio escribir: lo que se diga en un sitio aparece en el otro.
	let { bot, session = bot.id, head, pc, extra }: { bot: Bot; session?: string; head: Snippet; /** Su mini PC, donde va encima de lo que se dice. */ pc?: Snippet; /** Lo que Plus guarda aparte con este bot, si hay algo. */ extra?: { id: string; title: string } } = $props();
	const chat = $derived(heart.chat(bot.id, session));
	const room = $derived(crm.rooms.find((one) => one.id === bot.id)!);
	const place = $derived(heart.writing(bot.id, session));
	const drafting = new Drafting(() => place);

	let failed = $state(false);
	function bring() {
		failed = false;
		void heart.visit(bot.id, session).catch(() => (failed = true));
	}
	$effect(() => {
		void [bot.id, session];
		if (heart.chats && !chat) untrack(bring);
	});

	// Las pestañas: las de botzcore, sin las que Plus usa para lo suyo.
	const tabs = $derived([
		{ id: bot.id, title: 'Home', home: true },
		...heart.placesOf(bot.id).filter((one) => pending.placesOf(bot.id).includes(one.id) || one.id === session).map((one) => ({ id: one.id, title: one.name ?? 'Conversación' })),
		...(extra ? [extra] : [])
	]);
	const pick = (id: string) => void goto(`/equipo?con=${bot.id}${id === bot.id ? '' : `&chat=${id}`}`, { reset: false });

	/** El aviso con que el escritorio despierta al bot no lo escribió nadie. */
	const isNotice = (word?: Word) => word?.who === 'botzcore:desktop';
	/** Si lo que lo despertó no le hizo falta: botzcore tampoco lo enseña. */
	const silent = (word: Word) => isNotice(word) && chat?.activities?.[word.id]?.acknowledgement === '' && !chat.activities[word.id]?.failure;
	const words = $derived([...(chat?.spoken ?? []), ...(chat?.sending ? [chat.sending] : [])].filter((one) => !silent(one)));
	const byId = $derived(new Map(words.map((one) => [one.id, one])));
	const messages = $derived(
		words.map((one) => ({
			id: one.id,
			by: one.by,
			who: one.who,
			sending: one === chat?.sending,
			relay: isNotice(one) ? 'Escritorio' : one.sender && `${one.sender.name}${one.sender.reply_to ? ' respondió' : ' escribió'}`,
			text: one.by === 'bot' ? tame(choicesIn(one.text).text) : one.text,
			at: one.at,
			files: (one.files ?? []).map((file) => shownFile(file, heart.whole))
		}))
	);
	const hours = new Intl.DateTimeFormat('es', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });

	// Lo de antes, al ir subiendo. La página se queda donde se estaba leyendo.
	let pane = $state<HTMLElement>();
	let loading = false;
	async function earlier() {
		if (loading || !chat?.older) return;
		loading = true;
		const log = pane?.querySelector<HTMLElement>('.log');
		const [high, top] = [log?.scrollHeight ?? 0, log?.scrollTop ?? 0];
		await heart.before(bot.id, session).catch(() => undefined);
		await tick();
		if (log && log.scrollTop < 40) log.scrollTop = top + log.scrollHeight - high;
		loading = false;
	}

	const presence = new Presence();
	let answering = false;
	$effect(() => {
		const [busy, step, why] = [chat?.replying !== undefined, chat?.report?.steps?.at(-1), chat?.why];
		untrack(() => {
			if (busy) [presence.at, presence.words] = [moodIn(step), undefined];
			else if (answering) presence.ended(why ? 'failed' : 'complete');
			answering = busy;
		});
	});

	/** Lo que pregunta en esta conversación, si algo: se contesta aquí mismo con un toque. */
	const asks = $derived(pending.in(bot.id, session));
	const said = $derived(asks && pending.words(asks));
	$effect(() => {
		const one = asks;
		untrack(() => pending.hint(one));
	});
	const offered = $derived(!drafting.text && asks ? pending.likely(asks) : '');

	let field = $state<HTMLElement | null>(null);
	let input = $state<Input>();
	let going = $state(false);
	function note(file: File) {
		drafting.attach([file]);
		going = true;
	}
	// La nota de voz sale sola en cuanto está en botzcore. Si no llega, se queda en el campo.
	$effect(() => {
		if (!going) return;
		const [one] = drafting.files;
		if (one && !one.kept) return;
		going = false;
		if (one) untrack(send);
	});
	function send() {
		const taken = drafting.take();
		if (!taken) return;
		const { text, files } = taken;
		presence.sent();
		const stopped = asks?.stopped && !files.length ? asks : undefined;
		const place = stopped?.place && 'question' in stopped.place ? stopped.place : undefined;
		void (place ? heart.tellNow(bot.id, session, place.turn, place.question, text) : heart.say(bot.id, session, text, { files })).catch((wrong) => {
			if (!drafting.text && !drafting.files.length) taken.back();
			shell.tell(wrong instanceof Moved || wrong instanceof Error ? wrong.message : 'No se pudo enviar');
		});
	}
</script>

<section class="home" aria-label="Conversación con {bot.name}">
	{@render head()}
	<div class="tabs"><ChatTabs {tabs} current={session} label="Conversaciones de {bot.name}" look={bot.look} seed={seedOf(bot.id)} onpick={pick} onfresh={async () => pick(await heart.begin(bot.id))} named={false} /></div>
	{@render pc?.()}
	<div class="body" bind:this={pane}>
		{#if chat}
			<Thread {messages} replying={chat.replying === undefined ? undefined : tame(chat.replying)} {presence}>
				{#snippet between(id)}{#if !id && chat.older}{#key chat.older}<div class="older" {@attach near(() => void earlier())}></div>{/key}{/if}{/snippet}
				{#snippet activity(answer, question)}
					{@const word = question ? byId.get(question) : undefined}
					{@const now = chat.replying !== undefined && !answer && chat.report?.question === question}
					{#if isNotice(word)}<p class="notice"><Bell size={13} strokeWidth={2} />{word!.text.includes(' · ') ? word!.text.split(' · ')[0] : 'Aviso del escritorio'} <span class="figures">{hours.format(word!.at)}</span></p>{/if}
					<Deeds deed={answer ? chat.activities?.[answer] : now ? chat.report : question ? chat.activities?.[question] : undefined} live={now || (chat.replying === '' && !answer && question === words.findLast((one) => one.by === 'person')?.id)} />
				{/snippet}
				{#snippet empty()}<p class="quiet">Aún no han hablado. Escríbele y verás lo mismo aquí y en botzcore.</p>{/snippet}
			</Thread>
		{:else}
			<p class="wait quiet" role="status">{#if failed}No se pudo traer la conversación. <button type="button" class="lead-to" onclick={bring}>Volver a intentarlo</button>{:else if !heart.chats}Conectando con botzcore…{:else}Trayendo la conversación…{/if}</p>
		{/if}
	</div>
	{#if asks && said && !drafting.text}
		<div class="asks" transition:slide={eased(220)}>
			<div class="picks" role="group" aria-label="Contestar a: {asks.ask}">
				{#if asks.binary}
					<button type="button" class="no" onclick={() => pending.answer(asks, 'no')}><X size={16} strokeWidth={2.5} />No</button>
					<button type="button" class="yes" onclick={() => pending.answer(asks, 'yes')}><Check size={16} strokeWidth={2.5} />Sí</button>
				{/if}
				{#each said.more.slice(0, asks.binary ? 2 : 4) as it (it)}<button type="button" onclick={() => pending.answer(asks, it)}>{it}</button>{/each}
			</div>
		</div>
	{/if}
	<form onsubmit={(event) => (event.preventDefault(), send())}>
		<footer>
			{#if room}<Buddies {room} {presence} />{/if}
			<div class="chat-entry">
				<Input bind:this={input} {presence} bind:text={drafting.text} bind:field files={drafting.files} onattach={drafting.attach} ondetach={drafting.detach} onretry={drafting.retry} busy={false} suggestion={offered} onsend={send} placeholder={asks?.stopped ? `Contéstale a ${bot.name}…` : chat?.replying !== undefined ? `Dile algo más a ${bot.name}…` : `Escríbele a ${bot.name}…`} unable={heart.chats ? undefined : 'Sin conexión con botzcore'} />
				<HoldNote empty={!drafting.text.trim() && !drafting.files.length} hearer="bot" onfile={note} />
			</div>
		</footer>
	</form>
	{#if chat?.replying !== undefined}<p class="stop"><Button size="small" label="Detener" onclick={() => void heart.quiet(bot.id, session)} /></p>{/if}
</section>

<style>
	.home {
		position: relative;
		display: flex;
		flex-direction: column;
		height: 100%;
		min-width: 0;
		container: charla / inline-size;
	}
	.tabs {
		flex: none;
		min-width: 0;
		padding: 0.25rem 0.75rem 0;
	}
	.body {
		position: relative;
		display: flex;
		flex: 1;
		flex-direction: column;
		min-height: 0;

		& > :global(.thread) {
			--thread-side: 1rem;
			flex: 1;
			min-height: 0;
		}
	}
	.older {
		height: 1px;
	}
	.wait {
		margin: auto;
		padding: 2rem;
		text-align: center;
	}
	.notice {
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 0.5rem;
		color: var(--color-muted);
		font-size: 0.8125rem;
	}
	/* Contestar con un toque, encima de donde se escribe. La pregunta ya se lee justo antes. */
	.asks {
		flex: none;
		margin: 0 0.75rem 1.875rem;
	}
	.picks {
		display: flex;
		flex-wrap: wrap;
		gap: 0.5rem;

		& button {
			display: flex;
			align-items: center;
			gap: 0.375rem;
			min-height: 2.5rem;
			padding: 0.25rem 1rem;
			border-radius: 999px;
			background-color: color-mix(in oklab, var(--accent) 14%, var(--color-card));
			font-size: 0.9375rem;
			font-weight: 500;
			line-height: 1.125rem;
			text-align: left;
			cursor: pointer;
		}
		& .yes {
			background-color: var(--accent);
			color: light-dark(#fff, var(--color-page));
		}
		& .no {
			background-color: color-mix(in oklab, var(--color-problem) 13%, var(--color-card));
			color: var(--color-problem);
		}
	}
	form {
		--radius: 1.375rem;
		--surface: var(--color-card);
		flex: none;
		padding: 0.25rem 0.75rem 0.75rem;
	}
	@media (width < 48rem) {
		.home {
			background-color: var(--color-page);
		}
		form {
			padding-bottom: max(0.75rem, env(safe-area-inset-bottom));
		}
	}
	.stop {
		position: absolute;
		right: 1rem;
		bottom: 5rem;
	}
</style>
