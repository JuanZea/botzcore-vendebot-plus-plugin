<script lang="ts">
	import { Avatar, seedOf, tintOf } from '@botzcore/ui';
	import { eased } from '@botzcore/ui/look';
	import Hand from '@lucide/svelte/icons/hand';
	import Keyboard from '@lucide/svelte/icons/keyboard';
	import Mic from '@lucide/svelte/icons/mic';
	import MicOff from '@lucide/svelte/icons/mic-off';
	import Minimize from '@lucide/svelte/icons/minimize-2';
	import PhoneOff from '@lucide/svelte/icons/phone-off';
	import SendHorizontal from '@lucide/svelte/icons/send-horizontal';
	import type { Attachment } from 'svelte/attachments';
	import { cubicInOut } from 'svelte/easing';
	import { prefersReducedMotion } from 'svelte/motion';
	import { fade, scale } from 'svelte/transition';
	import { crm } from '../crm/crm.svelte';
	import { clock } from '../crm/gist';
	import { call } from './call.svelte';
	import Clock from './Clock.svelte';
	import { simple, titleOf } from './rooms';
	import { pulse } from './voice';

	// La llamada, a pantalla completa: la cara de con quien se habla, lo que dice según lo dice, y los botones de un teléfono.
	// Se puede hacer pequeña y seguir con otra cosa; al colgar, se queda un momento diciendo cuánto duró.
	const on = $derived(crm.rooms.find((one) => one.id === (call.room ?? call.ended?.room)));
	/** Al irse se sigue viendo con quién era, hasta que se va del todo. */
	let was: typeof on;
	const room = $derived((was = on ?? was));
	const bots = $derived((room?.bots ?? []).flatMap((id) => crm.bot(id) ?? []));
	const shown = $derived(!!on && call.big);
	const live = $derived(!!call.room && call.phase === 'live');
	const thinking = $derived(live && crm.typing?.room === call.room && crm.typing?.mood !== 'waiting' ? crm.typing : undefined);
	/** Lo último que dijo un bot en esta llamada. */
	const said = $derived(live ? room?.said.findLast((one) => one.at >= call.since && one.by !== 'yo' && one.text) : undefined);
	/** Lo último que dijo la persona, hasta que le contestan. */
	const mine = $derived(call.draft || (thinking ? (room?.said.findLast((one) => one.by === 'yo' && one.at >= call.since)?.text ?? '') : ''));
	const telling = $derived(
		!call.room ? 'Llamada terminada'
		: call.phase === 'connecting' ? 'Llamando…'
		: call.speaking ? (bots.length > 1 ? `Habla ${crm.nameOf(call.speaking)}` : 'Hablando')
		: thinking ? `${thinking.words}…`
		: call.trouble ? `${call.trouble}. Escríbele y te contesta hablando.`
		: call.muted ? 'Tienes el micrófono apagado' : call.hearing ? 'Te está oyendo' : 'Te escucha'
	);

	/** La luz: el color de quien habla, o el del primero. */
	const tone = $derived.by(() => {
		const one = bots.find((bot) => bot.id === call.speaking) ?? bots[0];
		return one ? tintOf(one.look) : undefined;
	});

	let typed = $state(false);
	let text = $state('');
	const writing = $derived(live && (typed || !!call.trouble));
	function send(event: SubmitEvent) {
		event.preventDefault();
		if (!text.trim() || !call.room) return;
		if (call.speaking) call.interrupt();
		crm.ask(call.room, text.trim(), true);
		text = '';
	}
	$effect(() => {
		if (!call.room) (typed = false), (text = '');
	});

	/** Se encoge hasta la pequeña, y crece desde ella; al colgar, se apaga. */
	function fold(_: Element, { duration = 380 } = {}) {
		const box = call.box ?? { x: innerWidth / 2 - 180, y: 60, wide: 360, high: 68 };
		if (prefersReducedMotion.current || !call.room || (call.phase === 'connecting' && call.big)) return { duration: prefersReducedMotion.current ? 0 : 240, css: (t: number) => `opacity:${t}` };
		return {
			duration,
			easing: cubicInOut,
			css: (t: number, u: number) => `clip-path:inset(${box.y * u}px ${(innerWidth - box.x - box.wide) * u}px ${(innerHeight - box.y - box.high) * u}px ${box.x * u}px round ${34 * u}px);opacity:${Math.min(1, t * 5)}`
		};
	}
	/** Lo de detrás no se toca mientras está delante. */
	const modal: Attachment<HTMLDialogElement> = (node) => {
		node.showModal();
		return () => node.close();
	};
</script>

{#if shown && room}
	<dialog style:--tone={tone} class={{ ringing: call.phase === 'connecting', over: !call.room, many: bots.length > 1 }} aria-label="Llamada con {titleOf(room)}" {@attach modal} oncancel={(event) => (event.preventDefault(), (call.big = false))} transition:fold>
		<header>
			{#if call.room}<button type="button" class="small" aria-label="Hacer pequeña la llamada" title="Hacer pequeña" onclick={() => (call.big = false)}><Minimize size={20} strokeWidth={1.75} /></button>{/if}
		</header>

		<div class="who" in:scale={{ start: 0.92, ...eased(360) }}>
			<div class="faces" {@attach pulse}>
				{#each bots as bot (bot.id)}
					<div class={['one', { speaking: call.speaking === bot.id, listening: live && !call.speaking }]}>
						<span class="waves" aria-hidden="true"><i></i><i></i><i></i></span>
						<span class="face"><Avatar avatar={bot.look} seed={seedOf(bot.id)} size={bots.length > 1 ? 128 : 200} mood={call.room ? (crm.doingOf(bot.id)?.mood ?? 'idle') : 'idle'} quiet still={false} /></span>
						{#if bots.length > 1}<span class="name">{bot.name}</span>{/if}
					</div>
				{/each}
			</div>
			<h2>{titleOf(room)}</h2>
			<p class="time">{#if live}<Clock since={call.since} />{:else if !call.room}{call.ended?.seconds ? clock(call.ended?.seconds ?? 0) : 'Sin contestar'}{:else}{bots.length > 1 ? 'Llamada de grupo' : bots[0]?.does}{/if}</p>
			<p class="state" role="status">{telling}</p>
		</div>

		<div class="captions" aria-live="polite">
			{#if mine}<p class="mine">{mine}</p>
			{:else if said && call.room}{#key said.id}<p in:fade={eased(200)}><span>{#if bots.length > 1}<strong>{crm.nameOf(said.by)}:</strong>{' '}{/if}{simple(said.text)}</span></p>{/key}{/if}
		</div>

		{#if writing}
			<form onsubmit={send} transition:fade={eased(160)}>
				<input aria-label="Escribirle en la llamada" placeholder="Escríbele" bind:value={text} maxlength={600} autocomplete="off" {@attach (node) => node.focus()} />
				<button type="submit" aria-label="Enviar" disabled={!text.trim()}><SendHorizontal size={20} strokeWidth={1.75} /></button>
			</form>
		{/if}
		<div class="keys">
			{#if call.room}
				<span class="key"><button type="button" class={{ on: call.muted }} aria-pressed={call.muted} aria-label="Silenciar" disabled={!live || !!call.trouble} onclick={() => call.mute()}>{#if call.muted || call.trouble}<MicOff size={26} strokeWidth={1.75} />{:else}<Mic size={26} strokeWidth={1.75} />{/if}</button><span aria-hidden="true">Silenciar</span></span>
				<span class="key"><button type="button" class={{ on: writing }} aria-pressed={writing} aria-label="Escribir" disabled={!live || !!call.trouble} onclick={() => (typed = !typed)}><Keyboard size={26} strokeWidth={1.75} /></button><span aria-hidden="true">Escribir</span></span>
				<span class="key"><button type="button" aria-label="Interrumpir" disabled={!call.speaking} onclick={() => call.interrupt()}><Hand size={26} strokeWidth={1.75} /></button><span aria-hidden="true">Interrumpir</span></span>
				<span class="key"><button type="button" class="hangup" aria-label="Colgar" onclick={() => call.end()}><PhoneOff size={26} strokeWidth={1.75} /></button><span aria-hidden="true">Colgar</span></span>
			{/if}
		</div>
	</dialog>
{/if}

<style>
	/* Siempre de noche, en las dos temáticas: la luz es la de quien habla. */
	dialog {
		--color-ink: #f3f5f2;
		position: fixed;
		inset: 0;
		display: grid;
		grid-template-rows: auto minmax(0, 1fr) auto auto auto;
		justify-items: center;
		width: 100%;
		max-width: none;
		height: 100dvh;
		max-height: none;
		margin: 0;
		padding: max(1rem, env(safe-area-inset-top)) max(1.25rem, env(safe-area-inset-right)) max(2rem, env(safe-area-inset-bottom)) max(1.25rem, env(safe-area-inset-left));
		border: 0;
		background-color: color-mix(in oklab, var(--tone, #141816) 20%, #0d100e);
		color: #f3f5f2;
		transition: background-color 600ms var(--ease-fluid);
		color-scheme: dark;

		&::backdrop {
			background: transparent;
		}
	}
	header {
		display: flex;
		align-items: center;
		justify-self: stretch;
		min-height: 2.75rem;
	}
	.who {
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		min-height: 0;
		text-align: center;
	}
	.faces {
		--voice: 0;
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		gap: 1.5rem 3.5rem;
		margin-bottom: 2.75rem;
	}
	.one {
		position: relative;
		display: grid;
		justify-items: center;
		gap: 0.75rem;
	}
	.many .one {
		transition: opacity 240ms var(--ease-fluid);
	}
	.many:has(.speaking) .one:not(.speaking) {
		opacity: 0.55;
	}
	.face {
		position: relative;
		display: grid;
		place-items: center;
		width: 12.5rem;
		height: 12.5rem;
	}
	.many .face {
		width: 8rem;
		height: 8rem;
	}
	.waves {
		position: absolute;
		top: 0;
		left: 50%;
		width: 12.5rem;
		height: 12.5rem;
		translate: -50% 0;

		& i {
			position: absolute;
			inset: -8%;
			border-radius: 50%;
			background-color: color-mix(in oklab, var(--tone, white) 22%, transparent);
			transform: scale(calc(1 + var(--voice) * var(--far)));
		}
		& i:nth-child(1) {
			--far: 0.22;
		}
		& i:nth-child(2) {
			--far: 0.46;
		}
		& i:nth-child(3) {
			--far: 0.72;
		}
	}
	.many .waves {
		width: 8rem;
		height: 8rem;
	}
	.many .one:not(.speaking) .waves {
		opacity: 0;
	}
	h2 {
		font-size: 1.875rem;
		font-weight: 600;
		line-height: 2.25rem;
		text-wrap: balance;
	}
	.time {
		margin-top: 0.375rem;
		color: rgb(243 245 242 / 0.72);
		font-size: 1.0625rem;
		line-height: 1.5rem;
	}
	.state {
		max-width: 26rem;
		margin-top: 0.25rem;
		color: rgb(243 245 242 / 0.72);
		font-size: 0.9375rem;
		line-height: 1.375rem;
	}
	/* Siempre el mismo sitio, se diga algo o no: los botones no se mueven bajo el dedo. */
	.captions {
		display: grid;
		align-items: end;
		width: min(100%, 36rem);
		height: 6.75rem;
		margin-block: 1rem 1.5rem;
		overflow: hidden;
		font-size: 1.125rem;
		line-height: 1.6875rem;
		text-align: center;
		text-wrap: pretty;

		& p {
			display: -webkit-box;
			overflow: hidden;
			-webkit-box-orient: vertical;
			-webkit-line-clamp: 4;
			line-clamp: 4;
		}
		& .mine {
			color: rgb(243 245 242 / 0.72);
		}
	}
	form {
		display: flex;
		align-items: center;
		gap: 0.5rem;
		width: min(100%, 28rem);
		margin-bottom: 1.75rem;
		padding: 0.25rem 0.25rem 0.25rem 1.25rem;
		border-radius: 999px;
		background-color: rgb(255 255 255 / 0.12);

		&:focus-within {
			outline: 2px solid #f3f5f2;
			outline-offset: 2px;
		}
		& input {
			flex: 1;
			min-width: 0;
			height: 2.75rem;
			background: none;
			color: inherit;
			font-size: 1rem;
			outline: none;
		}
		& input::placeholder {
			color: rgb(243 245 242 / 0.66);
		}
		& button {
			width: 2.75rem;
			height: 2.75rem;
			background-color: #f3f5f2;
			color: #141816;
		}
	}
	.keys {
		display: flex;
		align-items: flex-start;
		justify-content: center;
		gap: clamp(1rem, 6vw, 2.25rem);
		min-height: 6rem;
	}
	.key {
		display: grid;
		justify-items: center;
		gap: 0.5rem;
		width: 4.25rem;
		font-size: 0.8125rem;
		line-height: 1.125rem;
	}
	button {
		display: grid;
		flex: none;
		place-items: center;
		width: 4.25rem;
		height: 4.25rem;
		border-radius: 50%;
		background-color: rgb(255 255 255 / 0.13);
		cursor: pointer;
		transition:
			background-color 180ms var(--ease-fluid),
			opacity 180ms var(--ease-fluid),
			scale 180ms var(--ease-fluid);

		&:hover:not(:disabled) {
			background-color: rgb(255 255 255 / 0.22);
		}
		&:active:not(:disabled) {
			scale: 0.94;
		}
		&:disabled {
			opacity: 0.38;
			cursor: default;
		}
		&.on {
			background-color: #f3f5f2;
			color: #141816;
		}
		&.small {
			width: 2.75rem;
			height: 2.75rem;
			background: none;
		}
		&.hangup,
		&.hangup:hover:not(:disabled) {
			background-color: #d63a31;
			color: #fff;
		}
		&:focus-visible {
			outline: 2px solid #f3f5f2;
			outline-offset: 3px;
		}
	}
	.over .faces {
		opacity: 0.6;
		transition: opacity 240ms var(--ease-fluid);
	}
	/* En un teléfono tumbado no cabe todo de alto. */
	@media (height < 40rem) {
		.faces {
			margin-bottom: 1rem;
		}
		.captions {
			height: 3.375rem;
			margin-block: 0.5rem;

			& p {
				-webkit-line-clamp: 2;
				line-clamp: 2;
			}
		}
		.face,
		.waves {
			zoom: 0.6;
		}
	}
	@media (prefers-reduced-motion: no-preference) {
		.ringing .waves i {
			animation: ring 2.4s var(--ease-fluid) infinite;
		}
		.ringing .waves i:nth-child(2) {
			animation-delay: 0.35s;
		}
		.ringing .waves i:nth-child(3) {
			animation-delay: 0.7s;
		}
	}
	@keyframes ring {
		from {
			opacity: 1;
			transform: scale(0.9);
		}
		to {
			opacity: 0;
			transform: scale(1.75);
		}
	}
</style>
