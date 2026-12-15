<script lang="ts">
	import { untrack } from 'svelte';
	import { Input, Presence } from '@botzcore/ui';
	import ImageIcon from '@lucide/svelte/icons/image';
	import Pencil from '@lucide/svelte/icons/pencil';
	import Send from '@lucide/svelte/icons/send';
	import X from '@lucide/svelte/icons/x';
	import { getGo } from '#lib/go.ts';
	import { noted, pieces, teamed, type Piece } from '#lib/said.ts';
	import type { Bot, Talk } from '../../kit.ts';

	// Una conversación que un plugin trajo de un canal de la persona (lo que un cliente le escribe por WhatsApp), como
	// se lee en una bandeja de entrada: lo que escribió el cliente a un lado, y al otro lo que se le contestó, lo dijera
	// su bot o ella misma. Lo que se escribe aquí no es para el bot: sale por ese canal, al cliente. Y lo que el bot
	// contestaría ahora, mientras no ha salido, queda a la vista para enviarlo como está, retocarlo o dejarlo.
	// En Pendientes se consulta el hilo mientras se prepara la respuesta en el panel central.
	let { talk, bot, preview = false }: { talk: Talk; bot: Bot; preview?: boolean } = $props();
	const go = getGo();
	const via = $derived(talk.via!);

	const presence = new Presence();
	$effect(() => {
		if (!preview) return presence.attend();
	});

	let text = $state('');
	let problem = $state('');
	let sending = $state(false);
	// Lo escrito es de cada conversación.
	$effect(() => {
		void talk.session;
		untrack(() => {
			text = '';
			problem = '';
		});
	});

	async function reach(how: { text: string } | 'approve' | 'dismiss') {
		if (sending) return;
		sending = true;
		problem = '';
		try {
			await go.talks.reach(talk.bot, talk.session, how);
			if (typeof how === 'object') text = '';
		} catch (wrong) {
			problem = wrong instanceof Error ? wrong.message : 'No se pudo enviar.';
		} finally {
			sending = false;
		}
	}

	// Lo último, a la vista: al llegar algo, y al abrirla.
	let thread = $state<HTMLElement>();
	$effect(() => {
		void [via.thread.length, via.suggested?.id, talk.replying !== undefined];
		const list = thread;
		if (list) queueMicrotask(() => (list.scrollTop = list.scrollHeight));
	});

	// El papel de fondo: la marca del canal, repetida, pequeña y ladeada, como pegatinas sueltas. Tenue, para que no
	// compita con lo que se lee.
	const wall = $derived.by(() => {
		const mark = via.icon.replace(/&/g, '&amp;').replace(/"/g, '&quot;');
		const stuck = (x: number, y: number, size: number, turn: number) => `<image href="${mark}" x="${x}" y="${y}" width="${size}" height="${size}" transform="rotate(${turn} ${x + size / 2} ${y + size / 2})"/>`;
		const tile = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">${stuck(10, 14, 26, -14)}${stuck(72, 8, 16, 18)}${stuck(66, 68, 30, 10)}${stuck(18, 78, 18, -24)}</svg>`;
		return `url("data:image/svg+xml,${encodeURIComponent(tile)}")`;
	});

	const hour = new Intl.DateTimeFormat('es', { hour: 'numeric', minute: '2-digit' });
	const who = (from: 'customer' | 'bot' | 'you') => (from === 'customer' ? via.name : from === 'bot' ? bot.name : 'Tú');
</script>

<!-- Lo que se contestó, o se propone contestar, como le llega al cliente: cada mensaje, cada foto; y aparte, lo que es solo para quien lo lee aquí. -->
{#snippet said(all: Piece[])}
	{#each all as piece, at (at)}
		{#if piece.kind === 'image'}
			<img class="shot" src={piece.url} alt={piece.alt} loading="lazy" referrerpolicy="no-referrer" />
		{:else if piece.kind === 'photo'}
			<!-- La foto de un producto que está en el equipo: aquí se dice de cuál es; al cliente le llega la foto. -->
			<p class="kept-shot"><ImageIcon size={14} strokeWidth={1.75} />Foto de {piece.name}</p>
		{:else if piece.kind === 'note'}
			{@const told = noted(piece.text)}
			<!-- Lo que el bot le deja dicho a su equipo: de qué va, y cada dato en su línea. -->
			<div class="aside">
				<span class="aside-for">Para tu equipo · no le llega al cliente</span>
				<p class="aside-title">{told.title}</p>
				{#if told.rows.length}
					<ul class="aside-rows">
						{#each told.rows as row, at (at)}
							<li>{#if row.label}<span class="aside-label">{row.label}:</span> {/if}{row.text}</li>
						{/each}
					</ul>
				{/if}
			</div>
		{:else}
			<p class="bubble">{piece.text}</p>
		{/if}
	{/each}
{/snippet}

<div class="inbox">
	<div class="paper" style:--wall={wall}>
	<ol class="lines" bind:this={thread} aria-label="Conversación con {via.name}">
		{#each via.thread as line (line.id)}
			{@const team = line.from === 'customer' ? teamed(line.text) : undefined}
			<li class="line" data-ours={line.from !== 'customer'}>
				{#if team}
					<!-- Lo que su equipo contestó a algo que el bot le preguntó: no lo escribió el cliente, ni le llega. -->
					<p class="aside"><span class="aside-for">Tu equipo respondió a «{team.asked}»</span>{team.answer}</p>
				{:else if line.from === 'customer'}
					<p class="bubble">{line.text}</p>
				{:else}
					{@render said(pieces(line.text))}
				{/if}
				<p class="meta">{team ? 'Tu equipo' : who(line.from)} · {hour.format(line.at)}</p>
			</li>
		{:else}
			<li class="none">{talk.read ? 'Aún no hay mensajes en esta conversación.' : 'Trayendo la conversación…'}</li>
		{/each}
		{#if talk.replying !== undefined}<li class="none" role="status">{bot.name} está viendo qué contestar…</li>{/if}
	</ol>
	</div>

	{#if !preview && via.suggested}
		<!-- Lo que su bot contestaría: aún no salió. -->
		<div class="offer">
			<p class="offer-head">{bot.name} propone contestar</p>
			<div class="offer-text">{@render said(pieces(via.suggested.text))}</div>
			<div class="acts">
				<button class="btn btn-ghost" type="button" disabled={sending} onclick={() => reach('dismiss')}><X class="size-4" /> Descartar</button>
				<button class="btn btn-ghost" type="button" disabled={sending} onclick={() => (text = via.suggested!.text)}><Pencil class="size-4" /> Editar</button>
				<button class="btn" type="button" disabled={sending || !via.sends} onclick={() => reach('approve')}><Send class="size-4" /> Enviar</button>
			</div>
		</div>
	{/if}

	{#if !preview}
		<div class="box">
			{#if via.sends}
				<Input {presence} bind:text busy={false} onsend={() => void reach({ text })} placeholder="Escríbele a {via.name} por {via.label}…" />
			{:else}
				<p class="none">Desde aquí solo se lee: este canal aún no envía.</p>
			{/if}
			{#if problem}<p class="wrong" role="alert">{problem}</p>{/if}
		</div>
	{/if}
</div>

<style>
	.inbox {
		height: 100%;
		display: flex;
		flex: 1;
		flex-direction: column;
		min-height: 0;
	}

	/* Donde se lee, con su papel de fondo: quieto, mientras lo dicho se desplaza encima. */
	.paper {
		position: relative;
		display: flex;
		flex: 1;
		min-height: 0;
	}

	.paper::before {
		content: '';
		position: absolute;
		inset: 0;
		background: var(--wall) 0 0 / 7.5rem;
		opacity: 0.07;
		pointer-events: none;
	}

	.lines {
		position: relative;
		display: flex;
		flex: 1;
		flex-direction: column;
		gap: 0.75rem;
		min-height: 0;
		padding: 1rem;
		overflow-y: auto;
	}

	/* Lo del cliente a un lado, lo que se le contestó al otro. */
	.line {
		display: flex;
		flex-direction: column;
		align-items: flex-start;
		gap: 0.125rem;
		max-width: min(36rem, 85%);
		overflow-wrap: anywhere;
	}

	.line[data-ours='true'] {
		align-self: flex-end;
		align-items: flex-end;
	}

	.bubble {
		padding: 0.5rem 0.75rem;
		border-radius: 1rem 1rem 1rem 0.25rem;
		background: color-mix(in oklab, var(--color-ink) 9%, var(--color-card));
		overflow-wrap: anywhere;
		white-space: pre-wrap;
	}

	.line[data-ours='true'] .bubble {
		border-radius: 1rem 1rem 0.25rem 1rem;
		background: color-mix(in oklab, var(--color-good) 18%, var(--color-card));
	}

	/* Una foto que se manda: como llega, pequeña. */
	.shot {
		display: block;
		width: 12rem;
		max-width: 100%;
		aspect-ratio: 4 / 3;
		border-radius: 0.75rem;
		background: color-mix(in oklab, var(--color-ink) 7%, var(--color-card));
		object-fit: cover;
	}

	/* La foto de un producto, dicha por su nombre. */
	.kept-shot {
		display: inline-flex;
		align-items: center;
		gap: 0.375rem;
		width: fit-content;
		padding: 0.375rem 0.625rem;
		border: 1px dashed var(--color-line-strong);
		border-radius: 0.75rem;
		color: var(--color-muted);
		font-size: 0.8125rem;
	}

	/* Lo que el bot deja dicho para su persona: al cliente no le llega, y se ve distinto de lo que sí. */
	.aside {
		display: flex;
		flex-direction: column;
		gap: 0.125rem;
		max-width: 100%;
		padding: 0.5rem 0.75rem;
		border-radius: 0.75rem;
		background: var(--color-warn-soft, color-mix(in oklab, var(--color-warning) 14%, transparent));
		overflow-wrap: anywhere;
		white-space: pre-wrap;
	}

	.aside-title {
		font-weight: 600;
	}

	.aside-rows {
		display: flex;
		flex-direction: column;
		gap: 0.125rem;
		margin-top: 0.25rem;
	}

	.aside-label {
		color: var(--color-muted);
		font-weight: 500;
	}

	.aside-for {
		color: var(--color-muted);
		font-size: 0.75rem;
		font-weight: 500;
	}

	.offer-text {
		display: flex;
		flex-direction: column;
		align-items: flex-start;
		gap: 0.375rem;
	}

	.offer-text .bubble {
		padding: 0;
		border-radius: 0;
		background: none;
	}

	.meta,
	.none,
	.offer-head {
		color: var(--color-muted);
		font-size: 0.75rem;
	}

	.none {
		margin: auto;
		text-align: center;
	}

	.lines .none[role='status'] {
		margin: 0;
		text-align: left;
	}

	/* Lo que el bot propone, sobre la caja: de él a su persona, antes de que salga. */
	.offer {
		display: flex;
		flex: none;
		flex-direction: column;
		gap: 0.375rem;
		max-height: 40%;
		margin: 0 0.75rem;
		padding: 0.75rem;
		border-radius: var(--radius);
		box-shadow: inset 0 0 0 1px var(--color-line-strong);
	}

	.offer-head {
		font-weight: 500;
	}

	.offer-text {
		min-height: 0;
		overflow-y: auto;
		overflow-wrap: anywhere;
		white-space: pre-wrap;
	}

	.acts {
		display: flex;
		flex-wrap: wrap;
		justify-content: flex-end;
		gap: 0.5rem;
	}

	.box {
		flex: none;
		padding: 0.5rem 0.75rem 0.75rem;
	}

	@media (width < 44rem) {
		.lines {
			padding: 0.75rem;
		}

		.offer {
			max-height: 50%;
			padding: 0.5rem;
		}

		.acts {
			gap: 0.25rem;
		}

		.acts .btn {
			padding-inline: 0.375rem;
		}
	}

	.wrong {
		padding-top: 0.375rem;
		color: var(--color-problem);
		font-size: 0.75rem;
	}
</style>
