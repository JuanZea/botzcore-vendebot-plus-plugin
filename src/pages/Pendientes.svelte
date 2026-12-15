<script lang="ts">
	import ArrowLeft from '@lucide/svelte/icons/arrow-left';
	import ArrowUpRight from '@lucide/svelte/icons/arrow-up-right';
	import Check from '@lucide/svelte/icons/check';
	import ChevronDown from '@lucide/svelte/icons/chevron-down';
	import CircleCheck from '@lucide/svelte/icons/circle-check';
	import MessagesSquare from '@lucide/svelte/icons/messages-square';
	import VolumeX from '@lucide/svelte/icons/volume-x';
	import Send from '@lucide/svelte/icons/send';
	import Undo from '@lucide/svelte/icons/undo-2';
	import X from '@lucide/svelte/icons/x';
	import { tick } from 'svelte';
	import { MediaQuery, SvelteMap } from 'svelte/reactivity';
	import Customer from '#lib/components/Customer.svelte';
	import Inbox from '#lib/components/Inbox.svelte';
	import Link from '#lib/components/Link.svelte';
	import PendingBoard from '#lib/components/PendingBoard.svelte';
	import Reach from '#lib/components/Reach.svelte';
	import { getGo } from '#lib/go.ts';
	import { byCustomer, customerKey, forCustomer, guidance, type Pending, type PendingRules } from '#lib/pending.ts';
	import { noted, teamed } from '#lib/said.ts';
	import { getSeeing, when } from '#lib/seen.svelte.ts';

	const go = getGo();
	const seeing = getSeeing();
	let history = $state(false);
	let rules = $state<PendingRules>();
	let settingsError = $state(false);
	let now = $state(Date.now());
	let selectedCustomer = $state<string>();
	let returnTo: HTMLButtonElement | undefined;
	let back = $state<HTMLButtonElement>();
	let board = $state<HTMLDivElement>();
	let selected = $state<string>();
	let busy = $state<string>();
	let error = $state('');
	let notice = $state('');
	const edits = new SvelteMap<string, string>();
	async function refreshRules() {
		try {
			rules = await go.talks.closures.rules();
			settingsError = false;
		} catch {
			settingsError = true;
		}
	}
	const connected = $derived(seeing.open);
	$effect(() => {
		if (!connected) return;
		void refreshRules();
		const clock = setInterval(() => (now = Date.now()), 30_000);
		window.addEventListener('focus', refreshRules);
		return () => {
			clearInterval(clock);
			window.removeEventListener('focus', refreshRules);
		};
	});

	const groups = $derived(rules ? byCustomer(history ? seeing.requests.filter((item) => item.closed) : seeing.pending, rules, now) : []);
	const group = $derived(groups.find((one) => one.key === selectedCustomer));
	const current = $derived(group?.cases.find((item) => item.id === selected) ?? group?.first);
	const botName = (item: Pending) => seeing.bot(item.talk.bot)?.name ?? 'Bot';
	const room = new MediaQuery('(width >= 56rem)');
	let preview = $state(false);
	let opener = $state<HTMLButtonElement>();
	let closer = $state<HTMLButtonElement>();
	const agent = $derived(seeing.bot(current?.talk.bot));
	const showing = $derived(preview && !!current && !!agent);
	$effect(() => {
		if (!showing) preview = false;
	});

	async function togglePreview() {
		preview = !preview;
		await tick();
		(preview ? closer : opener)?.focus();
	}

	function showDrawer(dialog: HTMLDialogElement) {
		dialog.showModal();
		return { destroy: () => dialog.close() };
	}
	const field = (item: Pending) => item.draft?.id ?? item.id;
	const value = (item: Pending) => edits.get(field(item)) ?? (item.draft ? forCustomer(item.draft.text) : item.answer ?? '');

	async function pick(item: Pending, button: HTMLButtonElement) {
		returnTo = button;
		selectedCustomer = customerKey(item.talk);
		selected = item.id;
		error = notice = '';
		await tick();
		back?.focus();
	}

	async function overview() {
		selectedCustomer = selected = undefined;
		preview = false;
		await tick();
		(returnTo?.isConnected ? returnTo : board)?.focus({ preventScroll: true });
	}

	$effect(() => {
		if (selectedCustomer && !group) void overview();
	});

	async function act(item: Pending, action: 'prepare' | 'send' | 'close' | 'reopen') {
		if (busy) return;
		const { bot, session } = item.talk;
		const text = value(item).trim();
		busy = item.id;
		error = notice = '';
		try {
			if (action === 'close' || action === 'reopen') {
				await seeing.mark(item.id, action === 'close');
				if (action === 'close' && item.draft) await go.talks.reach(bot, session, { dismiss: item.draft.id });
				notice = action === 'close' ? 'Pendiente resuelto sin enviar mensajes.' : 'Caso reabierto.';
			} else {
				await seeing.refreshClosures();
				const latest = seeing.pending.find((one) => one.id === item.id);
				if (seeing.closureError || !latest || latest.draft?.id !== item.draft?.id || latest.talk.replying !== undefined ||
					latest.talk.spoken.at(-1)?.id !== item.talk.spoken.at(-1)?.id) {
					throw new Error('El caso cambió. Revisa la conversación antes de continuar.');
				}
				if (action === 'prepare') {
					if (!text) return;
					await go.talks.prepare(bot, session, guidance(item, text));
				} else {
					const message = forCustomer(text);
					if (!item.draft || !message) return;
					await go.talks.reach(bot, session, { text: message, draft: item.draft.id });
					notice = `Mensaje enviado a ${item.talk.via!.name}.`;
					try {
						await seeing.mark(item.id, true);
					} catch {
						error = 'El mensaje salió, pero no se guardó el cierre. No vuelvas a enviarlo.';
					}
				}
			}
			edits.delete(field(item));
		} catch (wrong) {
			error = wrong instanceof Error ? wrong.message : 'No se pudo completar la acción. Inténtalo de nuevo.';
		} finally {
			busy = undefined;
		}
	}
</script>

<svelte:window onkeydown={(event) => {
	if (showing && room.current && event.key === 'Escape' && !event.defaultPrevented) void togglePreview();
}} />

{#snippet conversation()}
	{#if current && agent}
		{@const talk = current.talk}
		<header class="flex items-center gap-3 border-b border-line p-3">
			<div class="min-w-0 flex-1">
				<h2 class="font-semibold">Conversación</h2>
				<p class="truncate text-sm text-muted">{talk.via!.name} · {talk.via!.label}</p>
			</div>
			<button class="icon-btn" bind:this={closer} aria-label="Cerrar conversación" onclick={togglePreview}><X class="size-5" /></button>
		</header>
		<div class="min-h-0 flex-1">
			{#key talk.session}<Inbox {talk} bot={agent} preview />{/key}
		</div>
		<footer class="border-t border-line p-2">
			<Link class="btn btn-ghost w-full justify-center" to={`conversaciones/${talk.bot}/${talk.session}`}>
				Abrir en Conversaciones <ArrowUpRight class="size-4" />
			</Link>
		</footer>
	{/if}
{/snippet}

{#if seeing.seen.standing !== 'open'}
	<div class="mx-auto max-w-6xl p-4 md:p-6"><Reach standing={seeing.seen.standing} /></div>
{:else if seeing.closureError}
	<div class="flex flex-col items-center gap-3 p-8" role="alert">
		<p>No se pudieron consultar los pendientes resueltos.</p>
		<button class="btn" onclick={() => seeing.refreshClosures()}>Reintentar</button>
	</div>
{:else if !seeing.closed}
	<p class="p-8 text-center text-muted" role="status">Cargando pendientes…</p>
{:else}
	<div class="flex h-full flex-col gap-3 p-2 md:p-3 md:pt-0">
		{#if error}<p class="px-2 text-problem" role="alert">{error}</p>
		{:else if notice}<p class="px-2 text-sm text-muted" role="status">{notice}</p>{/if}
		{#if settingsError}
			<div class="flex items-center gap-2" role="alert">No se pudieron leer los ajustes de pendientes.<button class="btn" onclick={refreshRules}>Reintentar</button></div>
		{:else if rules}
			<div hidden={!!current} tabindex="-1" bind:this={board} class="min-h-0 flex-1 overflow-y-auto px-1 pb-4">
				<PendingBoard {groups} bind:history bind:rules onpick={pick} />
			</div>
			{#if current && group}
				<div class="queue grid min-h-0 flex-1 gap-3" class:split={showing && room.current}>
					{#key current.id}
						{@const item = current}
						{@const via = item.talk.via!}
						{@const note = noted(item.text)}
						{@const followup = via.thread.findLast((line) => line.from === 'customer' && line.at > item.at && !teamed(line.text))}
						{@const writing = item.talk.replying !== undefined || busy === item.id}
						<section class="card flex min-h-0 min-w-0 flex-col overflow-y-auto" aria-label="Detalle del pendiente">
							<header class="flex flex-wrap items-center gap-3 border-b border-line p-3 md:px-5">
								<button class="btn btn-ghost" aria-label="Volver a los pendientes" bind:this={back} onclick={overview}><ArrowLeft class="size-4" /><span class="hidden sm:inline">Pendientes</span></button>
								<Customer {via} size={38} />
								<div class="min-w-0 flex-1">
									<p class="truncate font-semibold">{via.name}</p>
									<p class="truncate text-sm text-muted">{via.label} · {botName(item)}</p>
								</div>
								<button class="btn btn-ghost" bind:this={opener} aria-expanded={showing}
									aria-controls={showing ? 'pending-conversation' : undefined} onclick={togglePreview}
									aria-label={showing ? 'Ocultar conversación' : 'Ver conversación'}>
									<MessagesSquare class="size-4" /><span class="hidden sm:inline">{showing ? 'Ocultar conversación' : 'Ver conversación'}</span>
								</button>
							</header>
							<div class="mx-auto flex w-full max-w-4xl flex-col gap-5 p-4 wrap-anywhere md:p-7">
								<div>
									<div class="mb-2 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-sm text-muted">
										{#if group.cases.length > 1}
											<label class="btn relative font-medium text-ink focus-within:outline">
												Asunto {group.cases.indexOf(item) + 1} de {group.cases.length}
												<ChevronDown class="size-4" />
												<select class="absolute inset-0 h-full w-full cursor-pointer opacity-0" aria-label="Asuntos de {via.name}"
													value={item.id} onchange={(event) => { selected = event.currentTarget.value; notice = error = ''; }}>
													{#each group.cases as one, index (one.id)}
														<option value={one.id}>{index + 1}. {noted(one.text).title}{one.draft ? ' · Por enviar' : ''}</option>
													{/each}
												</select>
											</label>
										{/if}
										<span>{new Date(item.at).toLocaleString('es-CO', { dateStyle: 'medium', timeStyle: 'short' })}</span>
									</div>
									<h2 class="text-xl leading-snug font-semibold">{note.title}</h2>
								</div>
								{#if note.rows.length}
									<dl class="grid grid-cols-[fit-content(40%)_1fr] gap-x-5 gap-y-2">
										{#each note.rows as row}
											{#if row.label}<dt class="text-muted">{row.label}</dt>{/if}
											<dd class:col-span-2={!row.label}>{row.text}</dd>
										{/each}
									</dl>
								{/if}
								{#if item.customer}
									<div>
										<p class="mb-1 text-sm font-medium text-muted">Mensaje de {via.name}</p>
										<blockquote class="whitespace-pre-wrap">{item.customer}</blockquote>
									</div>
								{/if}
								{#if followup && !item.closed}
									<div>
										<p class="mb-1 text-sm font-medium text-muted">Último mensaje de {via.name} · {when(followup.at)}</p>
										<blockquote class="whitespace-pre-wrap">{followup.text}</blockquote>
									</div>
								{/if}
								{#if item.answer && (item.draft || item.closed)}
									<div>
										<p class="mb-1 text-sm font-medium text-muted">Respuesta del equipo</p>
										<p class="whitespace-pre-wrap">{item.answer}</p>
									</div>
								{/if}
								{#if item.closed}
									<div class="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
										<p class="flex items-center gap-2"><CircleCheck class="size-4 text-accent" />Resuelto · {when(item.closed)}</p>
										{#if item.manual && !item.answer}
											<button class="btn" disabled={!!busy} onclick={() => act(item, 'reopen')}><Undo class="size-4" />Reabrir</button>
										{/if}
									</div>
								{:else}
									<div class="flex flex-col gap-2 border-t border-line pt-4">
										<div class="flex flex-wrap items-center justify-between gap-2">
											<label for="pending-answer" class="font-semibold">{item.draft ? `Mensaje para ${via.name}` : `Respuesta para ${botName(item)}`}</label>
											{#if rules.silent}<span class="flex items-center gap-1 text-sm text-muted"><VolumeX class="size-4" />Silencio activo</span>{/if}
										</div>
										<p class="text-sm text-muted">{item.draft ? `Revisa el borrador antes de enviarlo por ${via.label}.` : 'Nota interna. Revisarás el borrador antes de enviar.'}</p>
										{#if item.answer && !item.draft && !writing && !item.talk.why}
											<p class="text-sm text-muted">Ya no hay un borrador vigente. Revisa la conversación antes de pedir otro.</p>
										{/if}
										<textarea id="pending-answer" class="field min-h-28 w-full resize-y py-2" disabled={writing}
											placeholder={item.draft ? 'Escribe el mensaje para el cliente' : '¿Qué debe tener en cuenta el bot?'}
											value={value(item)} oninput={(event) => edits.set(field(item), event.currentTarget.value)}></textarea>
										{#if item.talk.why && item.answer && !item.draft}<p role="alert" class="text-problem">{item.talk.why}</p>{/if}
										{#if item.draft && !via.sends}<p class="text-muted">Este canal solo permite leer. Responde en el canal y marca el caso como resuelto.</p>{/if}
										<div class="mt-1 flex flex-wrap justify-between gap-2">
											<button class="btn btn-ghost" disabled={!!busy || writing} onclick={() => act(item, 'close')}><Check class="size-4" />Resolver sin enviar</button>
											{#if item.draft}
												<button class="btn btn-primary" disabled={!!busy || writing || !via.sends || !forCustomer(value(item))} onclick={() => act(item, 'send')}>
													<Send class="size-4" />{busy === item.id ? 'Enviando…' : 'Enviar al cliente'}
												</button>
											{:else}
												<button class="btn btn-primary" disabled={!!busy || writing || !value(item).trim()} onclick={() => act(item, 'prepare')}>
													{writing ? 'Preparando…' : 'Preparar borrador'}
												</button>
											{/if}
										</div>
									</div>
								{/if}
							</div>
						</section>
					{/key}
					{#if showing}
						{#if room.current}
							<aside id="pending-conversation" class="card flex min-h-0 min-w-0 flex-col overflow-hidden" aria-label="Conversación del pendiente">
								{@render conversation()}
							</aside>
						{:else}
							<dialog id="pending-conversation" class="card drawer" aria-label="Conversación del pendiente"
								use:showDrawer closedby="any" oncancel={() => (preview = false)} onclose={() => (preview = false)}>
								{@render conversation()}
							</dialog>
						{/if}
					{/if}
				</div>
			{/if}
		{:else}
			<p role="status" class="text-center text-muted">Cargando ajustes…</p>
		{/if}
	</div>
{/if}

<style>
	.queue { grid-template: minmax(0, 1fr) / minmax(0, 1fr); }
	.queue.split { grid-template-columns: minmax(0, 1fr) clamp(18rem, 31%, 23rem); }
	.drawer[open] {
		display: flex;
		flex-direction: column;
		inset: max(0.5rem, env(safe-area-inset-top)) max(0.5rem, env(safe-area-inset-right)) max(0.5rem, env(safe-area-inset-bottom)) auto;
		margin: auto 0;
		width: min(23rem, 100% - 1rem);
		max-width: none;
		height: calc(100dvh - max(0.5rem, env(safe-area-inset-top)) - max(0.5rem, env(safe-area-inset-bottom)));
		max-height: none;
		background: var(--color-card);
		color: var(--color-ink);
		overflow: hidden;
	}
	.drawer::backdrop { background: var(--scrim); }
	button:disabled { opacity: 0.5; cursor: default; }
	button:enabled { cursor: pointer; }
</style>
