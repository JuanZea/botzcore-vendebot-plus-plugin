<script lang="ts">
	import { Avatar, seedOf, tintOf } from '@botzcore/ui';
	import Square from '@lucide/svelte/icons/square';
	import { crm } from '../crm/crm.svelte';
	import type { Bot, Chore } from '../crm/types';
	import Clock from './Clock.svelte';
	import InkRim from './InkRim.svelte';

	// Encima de la pantalla de un bot mientras trabaja en ella: su tinta la rodea, una luz la recorre y se ve en qué anda y desde cuándo.
	// La pantalla se sigue viendo, pero no se toca: a medio trabajo, un clic de la persona le cambiaría la página debajo. Si se intenta, lo
	// dice. Solo se mueve con transform y opacity, para que no cueste nada.
	let { bot, now }: { bot: Bot; now: { does: Chore['does']; words: string; mood: NonNullable<ReturnType<typeof crm.doingOf>>['mood']; since: number } } = $props();

	const notes: Partial<Record<Chore['does'], string>> = {
		revisar: 'Copia lo nuevo de los chats que elegiste.',
		listar: 'Solo mira la lista. No abre ningún chat.',
		historial: 'Sube por la conversación y copia lo de antes.',
		entrar: 'Prepara la página para que entres.',
		enviar: 'Escribe el mensaje y comprueba que salga.',
		publicar: 'Prepara la publicación y la sube.'
	};
	let nudged = $state(0);
</script>

<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
<div class="veil" style:--tint={tintOf(bot.look)} onclick={() => nudged++}>
	<span class="light" aria-hidden="true"></span>
	<InkRim bot={bot.id} mood={now.mood} whole />
	{#key nudged}
		<div class={['card', { nudged }]}>
			<span class="who"><Avatar avatar={bot.look} seed={seedOf(bot.id)} size={38} mood={now.mood} still={false} quiet /></span>
			<div class="said">
				<strong>{now.words}<span class="dots" aria-hidden="true"><i>.</i><i>.</i><i>.</i></span></strong>
				<span class="note"><Clock since={now.since} /> · <span role="status">{nudged ? `Espera a que ${bot.name} termine, o detenlo para usarla tú.` : (notes[now.does] ?? 'Está trabajando en esta pantalla.')}</span></span>
			</div>
			<button type="button" aria-label="Detener a {bot.name}" title="Detener" onclick={(event) => (event.stopPropagation(), crm.halt(bot.id))}><Square size={14} strokeWidth={0} fill="currentColor" /></button>
		</div>
	{/key}
</div>

<style>
	.veil {
		position: absolute;
		inset: 0;
		z-index: 2;
		display: grid;
		align-items: end;
		justify-items: center;
		padding: 1.25rem;
		overflow: hidden;
		background-image: linear-gradient(to top, rgb(12 14 12 / 0.62), rgb(12 14 12 / 0.36) 60%);
		cursor: progress;
		animation: arrive 320ms ease-out;
	}
	@keyframes arrive {
		from {
			opacity: 0;
		}
	}
	/* La luz que recorre la pantalla de arriba abajo, del color del bot: si es oscuro, aclarado, para que alumbre. */
	.light {
		--glow: oklch(from var(--tint) max(l, 0.82) c h);
		position: absolute;
		inset: 0;
		background-image: linear-gradient(to bottom, transparent 30%, color-mix(in oklab, var(--glow) 42%, transparent) 49.7%, white 50%, transparent 50.2%);
		animation: sweep 3.4s cubic-bezier(0.45, 0, 0.55, 1) infinite;
		will-change: transform;
	}
	@keyframes sweep {
		from {
			transform: translateY(-52%);
		}
		to {
			transform: translateY(72%);
		}
	}
	.card {
		position: relative;
		z-index: 2;
		display: flex;
		align-items: center;
		gap: 0.75rem;
		width: min(100%, 27rem);
		padding: 0.625rem 0.75rem;
		border-radius: 1.375rem;
		background-color: rgb(20 23 21 / 0.94);
		box-shadow: 0 10px 30px rgb(0 0 0 / 0.3);
		color: #fff;
		cursor: default;

		&.nudged {
			animation: nudge 380ms ease-out;
		}
	}
	@keyframes nudge {
		20% {
			transform: translateX(-7px);
		}
		45% {
			transform: translateX(6px);
		}
		70% {
			transform: translateX(-3px);
		}
	}
	.said {
		display: grid;
		flex: 1;
		min-width: 0;
		text-wrap: pretty;
	}
	strong {
		font-size: 0.875rem;
		font-weight: 600;
	}
	.note {
		color: rgb(255 255 255 / 0.72);
		font-size: 0.8125rem;
	}
	.dots i {
		animation: dot 1.2s ease-in-out infinite;
		font-style: normal;

		&:nth-child(2) {
			animation-delay: 160ms;
		}
		&:nth-child(3) {
			animation-delay: 320ms;
		}
	}
	@keyframes dot {
		50% {
			opacity: 0.2;
		}
	}
	.who {
		display: grid;
		flex: none;
		place-items: center;
		width: 3rem;
		height: 3rem;
		border-radius: 50%;
		background-color: color-mix(in oklab, var(--tint) 16%, white);
	}
	button {
		display: grid;
		flex: none;
		place-items: center;
		width: 2.5rem;
		height: 2.5rem;
		border-radius: 50%;
		background-color: rgb(255 255 255 / 0.14);
		cursor: pointer;

		&:hover {
			background-color: rgb(255 255 255 / 0.24);
		}
		&:focus-visible {
			outline: 2px solid #fff;
			outline-offset: 2px;
		}
	}
	@media (width < 48rem) {
		.veil {
			padding: 0.75rem;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.light {
			display: none;
		}
		.card.nudged,
		.dots i {
			animation: none;
		}
	}
</style>
