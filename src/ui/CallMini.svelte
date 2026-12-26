<script lang="ts">
	import { Avatar, seedOf, tintOf } from '@botzcore/ui';
	import { eased } from '@botzcore/ui/look';
	import Mic from '@lucide/svelte/icons/mic';
	import MicOff from '@lucide/svelte/icons/mic-off';
	import PhoneOff from '@lucide/svelte/icons/phone-off';
	import type { Attachment } from 'svelte/attachments';
	import { prefersReducedMotion, Spring } from 'svelte/motion';
	import { slide } from 'svelte/transition';
	import { page } from '$app/state';
	import { crm } from '../crm/crm.svelte';
	import { clock } from '../crm/gist';
	import { call } from './call.svelte';
	import Clock from './Clock.svelte';
	import { simple, titleOf } from './rooms';
	import { shell } from './shell.svelte';
	import { pulse } from './voice';

	// La llamada, pequeña, mientras se hace otra cosa: quién es, si habla y lo que dice. Se toca para volver a ella, y se
	// arrastra o se lanza hacia el borde donde menos estorbe, que allí se queda.
	const on = $derived(crm.rooms.find((one) => one.id === (call.room ?? call.ended?.room)));
	/** Al irse se sigue viendo con quién era, hasta que se va del todo. */
	let was: typeof on;
	const room = $derived((was = on ?? was));
	const bots = $derived((room?.bots ?? []).flatMap((id) => crm.bot(id) ?? []));
	/** A quién se le ve la cara: al que habla; si no, al primero, y cuántos más hay. */
	const face = $derived(bots.find((one) => one.id === call.speaking) ?? bots[0]);
	const live = $derived(!!call.room && call.phase === 'live');
	const thinking = $derived(live && crm.typing?.room === call.room && crm.typing?.mood !== 'waiting' ? crm.typing : undefined);
	const said = $derived(call.speaking ? room?.said.findLast((one) => one.by === call.speaking && one.text) : undefined);
	const caption = $derived(call.draft || (said ? simple(said.text) : ''));
	const telling = $derived(
		!call.room ? 'Terminada' : call.phase === 'connecting' ? 'Llamando…' : call.speaking ? (bots.length > 1 ? `Habla ${crm.nameOf(call.speaking)}` : 'Hablando') : thinking ? `${thinking.words}…` : call.trouble || (call.muted ? 'Silenciado' : call.hearing ? 'Te oye' : 'Te escucha')
	);

	let [wide, high] = $state([0, 0]);
	let [width, height] = $state([0, 0]);
	const place = new Spring({ x: 0, y: 0 }, { stiffness: 0.14, damping: 0.62 });
	/** Los bordes, sin tapar la barra de arriba ni la de abajo. */
	const edges = $derived(shell.phone.current ? { top: 76, bottom: 98, side: 12 } : { top: 60, bottom: ['/equipo', '/conversaciones'].includes(page.url.pathname) ? 92 : 20, side: 20 });
	/** De entrada, donde menos tapa: en el teléfono arriba, y si hay sitio en la esquina de abajo. */
	const side = $derived(call.spot ?? (shell.phone.current ? ({ x: 'center', y: 'top' } as const) : ({ x: 'right', y: 'bottom' } as const)));
	const spot = $derived({
		x: { left: edges.side, center: (width - wide) / 2, right: width - wide - edges.side }[side.x],
		y: side.y === 'top' ? edges.top : height - high - edges.bottom
	});
	let held = $state(false);
	let seated = false;
	$effect(() => {
		if (!wide || !width || held) return;
		void place.set({ ...spot }, { instant: !seated || prefersReducedMotion.current });
		seated = true;
	});
	/** Se ladea hacia donde va, como si pesara. */
	const lean = $derived(Math.max(-7, Math.min(7, (place.target.x - place.current.x) * 0.06)));

	/** Arrastrarla: sigue al dedo, y al soltarla va al borde hacia el que se la lanzó. */
	const drag: Attachment<HTMLElement> = (node) => {
		let from: { id: number; px: number; py: number; x: number; y: number } | undefined;
		let [speedX, speedY, last, lastX, lastY, moved] = [0, 0, 0, 0, 0, false];
		const down = (event: PointerEvent) => {
			if (event.button || (event.target as Element).closest('.key')) return;
			from = { id: event.pointerId, px: event.clientX, py: event.clientY, ...place.current };
			[speedX, speedY, last, lastX, lastY, moved] = [0, 0, event.timeStamp, event.clientX, event.clientY, false];
		};
		const move = (event: PointerEvent) => {
			if (from?.id !== event.pointerId) return;
			const [dx, dy] = [event.clientX - from.px, event.clientY - from.py];
			if (!moved && Math.hypot(dx, dy) < 6) return;
			moved = held = true;
			const time = Math.max(1, event.timeStamp - last);
			speedX = speedX * 0.6 + ((event.clientX - lastX) / time) * 0.4;
			speedY = speedY * 0.6 + ((event.clientY - lastY) / time) * 0.4;
			[last, lastX, lastY] = [event.timeStamp, event.clientX, event.clientY];
			void place.set({ x: from.x + dx, y: from.y + dy }, { instant: true });
		};
		const up = (event: PointerEvent) => {
			if (from?.id !== event.pointerId) return;
			from = undefined;
			if (!moved) return;
			// Donde acabaría si siguiera rodando un momento.
			const [x, y] = [place.current.x + speedX * 180 + wide / 2, place.current.y + speedY * 180 + high / 2];
			call.spot = { x: x < width / 3 ? 'left' : x > (width * 2) / 3 ? 'right' : 'center', y: y < height / 2 ? 'top' : 'bottom' };
			held = false;
			// El toque que sigue a soltarla llega enseguida, o no llega.
			setTimeout(() => (moved = false));
		};
		// Haberla movido no es tocarla.
		const click = (event: MouseEvent) => {
			if (moved) (event.preventDefault(), event.stopPropagation());
			moved = false;
		};
		node.addEventListener('pointerdown', down);
		// En la ventana: un tirón rápido se sale de ella antes de que se note.
		addEventListener('pointermove', move);
		addEventListener('pointerup', up);
		addEventListener('pointercancel', up);
		node.addEventListener('click', click, true);
		return () => {
			node.removeEventListener('pointerdown', down);
			removeEventListener('pointermove', move);
			removeEventListener('pointerup', up);
			removeEventListener('pointercancel', up);
			node.removeEventListener('click', click, true);
		};
	};
	/** Aparece donde acaba de encogerse la grande. */
	const arrive = (_: Element, { delay = 0, duration = 260 } = {}) => ({ delay, duration: prefersReducedMotion.current ? 0 : duration, css: (t: number) => `opacity:${t};scale:${0.86 + 0.14 * t}` });
	$effect(() => {
		call.box = wide ? { ...spot, wide, high } : undefined;
	});
</script>

<svelte:window bind:innerWidth={width} bind:innerHeight={height} />

{#if on && room && face && !call.big}
	<div class={['place', { held }]} style:translate="{place.current.x}px {place.current.y}px" style:rotate="{lean}deg">
		<section
			class={['mini', { speaking: call.speaking, ringing: call.room && call.phase === 'connecting', over: !call.room }]}
			style:--tone={tintOf(face.look)}
			aria-label="Llamada con {titleOf(room)}"
			bind:offsetWidth={wide}
			bind:offsetHeight={high}
			{@attach drag}
			{@attach pulse}
			in:arrive={{ delay: 160 }}
			out:arrive={{ duration: 160 }}
		>
			<div class="row">
				<button type="button" class="back" aria-label="Volver a la llamada con {titleOf(room)}" disabled={!call.room} onclick={() => (call.big = true)}>
					<span class="face">
						<i class="halo" aria-hidden="true"></i>
						<Avatar avatar={face.look} seed={seedOf(face.id)} size={44} mood={call.room ? (crm.doingOf(face.id)?.mood ?? 'idle') : 'idle'} quiet still={false} />
						{#if bots.length > 1}<span class="more figures">+{bots.length - 1}</span>{/if}
					</span>
					<span class="text">
						<strong class="cut">{titleOf(room)}</strong>
						<span class="cut" role="status">{telling}</span>
					</span>
					<span class="beat">
						<span class="wave" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></span>
						<span class="time">{#if live}<Clock since={call.since} />{:else if call.ended && !call.room}<span class="figures">{clock(call.ended?.seconds ?? 0)}</span>{/if}</span>
					</span>
				</button>
				{#if call.room}
					{#if !call.trouble}<button type="button" class={['key', { on: call.muted }]} aria-pressed={call.muted} aria-label={call.muted ? 'Activar el micrófono' : 'Silenciar el micrófono'} title={call.muted ? 'Activar el micrófono' : 'Silenciar'} disabled={!live} onclick={() => call.mute()}>{#if call.muted}<MicOff size={19} strokeWidth={1.75} />{:else}<Mic size={19} strokeWidth={1.75} />{/if}</button>{/if}
					<button type="button" class="key hangup" aria-label="Colgar" title="Colgar" onclick={() => call.end()}><PhoneOff size={19} strokeWidth={1.75} /></button>
				{/if}
			</div>
			{#if caption && call.room}<p transition:slide={eased(240)}><span>{caption}</span></p>{/if}
		</section>
	</div>
{/if}

<style>
	.place {
		position: fixed;
		top: 0;
		left: 0;
		z-index: 30;
		will-change: translate;
	}
	/* De la misma noche que la llamada entera, con la luz de quien habla: se la reconoce sobre cualquier pantalla. */
	.mini {
		--color-ink: #f3f5f2;
		width: min(22.5rem, 100vw - 1.5rem);
		overflow: hidden;
		border-radius: 2.125rem;
		background-color: color-mix(in oklab, var(--tone) 24%, #0d100e);
		box-shadow:
			0 1px 0 rgb(255 255 255 / 0.14) inset,
			0 14px 36px -10px rgb(0 0 0 / 0.5);
		color: #f3f5f2;
		color-scheme: dark;
		cursor: grab;
		touch-action: none;
		user-select: none;
		transition:
			background-color 500ms var(--ease-fluid),
			scale 220ms var(--ease-fluid);
	}
	.held .mini {
		cursor: grabbing;
		scale: 1.03;
	}
	.row {
		display: flex;
		align-items: center;
		gap: 0.5rem;
		padding: 0.625rem 0.75rem 0.625rem 0.625rem;
	}
	.back {
		display: flex;
		flex: 1;
		align-items: center;
		gap: 0.75rem;
		min-width: 0;
		border-radius: 1.5rem;
		text-align: left;
		cursor: inherit;
	}
	.face {
		position: relative;
		display: grid;
		flex: none;
		place-items: center;
		width: 3rem;
		height: 3rem;
	}
	/* Su voz: crece alrededor de la cara con cada palabra. */
	.halo {
		position: absolute;
		inset: 0;
		border-radius: 50%;
		background-color: color-mix(in oklab, var(--tone) 42%, transparent);
		transform: scale(calc(0.94 + var(--voice, 0) * 0.42));
	}
	.more {
		position: absolute;
		right: -0.25rem;
		bottom: -0.125rem;
		padding-inline: 0.25rem;
		border-radius: 999px;
		background-color: #f3f5f2;
		color: #141816;
		font-size: 0.6875rem;
		font-weight: 600;
		line-height: 1.0625rem;
	}
	.text {
		display: grid;
		flex: 1;
		min-width: 0;
		font-size: 0.8125rem;
		line-height: 1.125rem;

		& strong {
			font-size: 0.9375rem;
			font-weight: 600;
			line-height: 1.25rem;
		}
		& > span {
			color: rgb(243 245 242 / 0.76);
		}
	}
	.beat {
		display: grid;
		flex: none;
		justify-items: center;
		min-width: 2.25rem;
		font-size: 0.8125rem;
		line-height: 1.125rem;
	}
	.wave {
		display: flex;
		align-items: center;
		gap: 2.5px;
		height: 1.25rem;

		& i {
			width: 3px;
			height: 100%;
			border-radius: 3px;
			background-color: color-mix(in oklab, var(--tone) 60%, white);
			transform: scaleY(calc(0.2 + var(--voice, 0) * var(--tall)));
		}
		& i:nth-child(1) {
			--tall: 0.35;
		}
		& i:nth-child(2) {
			--tall: 0.7;
		}
		& i:nth-child(3) {
			--tall: 0.95;
		}
		& i:nth-child(4) {
			--tall: 0.6;
		}
		& i:nth-child(5) {
			--tall: 0.4;
		}
	}
	.key {
		display: grid;
		flex: none;
		place-items: center;
		width: 2.75rem;
		height: 2.75rem;
		border-radius: 50%;
		background-color: rgb(255 255 255 / 0.14);
		cursor: pointer;
		transition:
			background-color 180ms var(--ease-fluid),
			scale 180ms var(--ease-fluid);

		&:hover:not(:disabled) {
			background-color: rgb(255 255 255 / 0.24);
		}
		&:active:not(:disabled) {
			scale: 0.92;
		}
		&:disabled {
			opacity: 0.4;
		}
		&.on {
			background-color: #f3f5f2;
			color: #141816;
		}
		&.hangup,
		&.hangup:hover:not(:disabled) {
			background-color: #d63a31;
			color: #fff;
		}
	}
	button:focus-visible {
		outline: 2px solid #f3f5f2;
		outline-offset: 2px;
	}
	/* Lo que dice, según lo dice. */
	p {
		padding: 0 1.25rem 0.875rem;
		font-size: 0.875rem;
		line-height: 1.3125rem;

		& span {
			display: -webkit-box;
			overflow: hidden;
			-webkit-box-orient: vertical;
			-webkit-line-clamp: 2;
			line-clamp: 2;
		}
	}
	@media (prefers-reduced-motion: no-preference) {
		.ringing .halo {
			animation: ring 1.6s var(--ease-fluid) infinite;
		}
		.ringing .wave i {
			animation: wait 900ms ease-in-out infinite alternate;
		}
		.ringing .wave i:nth-child(2) {
			animation-delay: 120ms;
		}
		.ringing .wave i:nth-child(3) {
			animation-delay: 240ms;
		}
		.ringing .wave i:nth-child(4) {
			animation-delay: 360ms;
		}
		.ringing .wave i:nth-child(5) {
			animation-delay: 480ms;
		}
	}
	@keyframes ring {
		from {
			opacity: 1;
			transform: scale(0.7);
		}
		to {
			opacity: 0;
			transform: scale(1.4);
		}
	}
	@keyframes wait {
		to {
			transform: scaleY(0.7);
		}
	}
</style>
