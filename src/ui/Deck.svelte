<script lang="ts">
	import Check from '@lucide/svelte/icons/check';
	import Info from '@lucide/svelte/icons/info';
	import Undo from '@lucide/svelte/icons/undo-2';
	import Clock from '@lucide/svelte/icons/clock-3';
	import Reply from '@lucide/svelte/icons/reply';
	import X from '@lucide/svelte/icons/x';
	import { untrack } from 'svelte';
	import { pending, type Pend, type Side } from '../crm/pending.svelte';
	import PendBack, { hasBack } from './PendBack.svelte';
	import PendFront from './PendFront.svelte';
	import PendSay from './PendSay.svelte';

	// Los pendientes de uno en uno, como tarjetas: hacia la derecha, que sí; hacia la izquierda, que no. Lo que no se contesta con un gesto
	// se desliza para dejarlo para luego. Al tocarla se gira, y detrás está lo que dijo el bot. Con el teclado, las flechas.
	let { items }: { items: Pend[] } = $props();
	/** Las que se ven: la de delante y las dos que asoman. */
	const seen = $derived(items.slice(0, 3));
	const front = $derived(items[0]);
	/** Girada, y con el campo abierto para contestar otra cosa. Cada tarjeta empieza de cara. */
	let turned = $state(false);
	let writing = $state(false);
	const now = $derived(front?.id);
	$effect.pre(() => {
		void now;
		untrack(() => (turned = writing = false));
	});
	// Las respuestas a mano solo se piden cuando se van a ver.
	$effect(() => {
		const one = front && (!front.binary || writing) ? front : undefined;
		untrack(() => pending.hint(one));
	});
	const flip = () => front && hasBack(front) && (turned = !turned);

	let card = $state<HTMLElement>();
	let leaving = false;
	const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

	/** Dónde está la de delante mientras se arrastra. Va directo al elemento: son sesenta veces por segundo. */
	function put(x: number, y = 0, eased = false) {
		if (!card) return;
		card.classList.toggle('eased', eased);
		card.style.setProperty('--x', `${x}px`);
		card.style.setProperty('--y', `${y}px`);
		card.style.setProperty('--turn', `${Math.max(-9, Math.min(9, x / 26))}deg`);
		const far = Math.min(1, Math.abs(x) / 110);
		card.style.setProperty('--yes', String(x > 0 ? far : 0));
		card.style.setProperty('--no', String(x < 0 ? far : 0));
		card.parentElement!.style.setProperty('--far', String(far));
	}

	async function go(one: Pend, how: Side | 'later' | { say: string }, side = 0) {
		if (leaving) return;
		leaving = true;
		const to = side || (how === 'no' ? -1 : how === 'later' ? 0 : 1);
		if (card && !calm()) {
			const wide = card.offsetWidth * 1.4;
			put(to * wide, to ? 30 : -card.offsetHeight * 1.1, true);
			await new Promise((done) => setTimeout(done, 210));
		}
		if (how === 'later') pending.later(one);
		else pending.answer(one, typeof how === 'string' ? how : how.say);
		leaving = false;
	}

	let from: { id: number; x: number; y: number; at: number; held: boolean } | undefined;
	const touchy = 'button, a, input, textarea, select, label, [contenteditable]';
	function down(event: PointerEvent) {
		if (leaving || event.button || (event.target as Element).closest(touchy)) return;
		from = { id: event.pointerId, x: event.clientX, y: event.clientY, at: event.timeStamp, held: false };
	}
	function move(event: PointerEvent) {
		if (!from || event.pointerId !== from.id) return;
		const [x, y] = [event.clientX - from.x, event.clientY - from.y];
		if (!from.held) {
			if (Math.abs(x) < 8) return Math.abs(y) > 12 ? void (from = undefined) : undefined;
			from.held = true;
			card!.setPointerCapture(event.pointerId);
			getSelection()?.removeAllRanges();
		}
		put(x, y * 0.25);
	}
	function up(event: PointerEvent) {
		if (!from || event.pointerId !== from.id) return;
		const { held, x, at } = from;
		from = undefined;
		if (!held) return void (event.type === 'pointerup' && flip());
		const gone = event.clientX - x;
		const speed = Math.abs(gone) / Math.max(1, event.timeStamp - at);
		if (event.type === 'pointercancel' || (Math.abs(gone) < 110 && !(speed > 0.55 && Math.abs(gone) > 42))) return put(0, 0, true);
		void go(front!, front!.binary ? (gone > 0 ? 'yes' : 'no') : 'later', Math.sign(gone));
	}
	function key(event: KeyboardEvent) {
		if (!front || event.ctrlKey || event.metaKey || event.altKey || (event.target as Element).closest?.('input, textarea, select, [contenteditable], [role="dialog"], [role="menu"]')) return;
		if (event.key === 'ArrowRight' && front.binary) void go(front, 'yes');
		else if (event.key === 'ArrowLeft' && front.binary) void go(front, 'no');
		else if (event.key === 'ArrowUp') void go(front, 'later');
		else if (event.key === 'ArrowDown') flip();
		else return;
		event.preventDefault();
	}
</script>

<svelte:window onkeydown={key} />

<div class="deck">
	<div class="pile">
		{#each seen as one, nth (one.id)}
			{#if nth === 0}
				<!-- svelte-ignore a11y_no_noninteractive_element_interactions: lo mismo se hace con los botones de abajo y con las flechas. -->
				<article class="card" style:--nth={0} bind:this={card} onpointerdown={down} onpointermove={move} onpointerup={up} onpointercancel={up} aria-label="Pendiente">
					<div class={['turn', { turned }]}>
						<div class="face sheet" inert={turned}><PendFront {one} /></div>
						{#if hasBack(one)}<div class="face sheet other" inert={!turned}><PendBack {one} whole /></div>{/if}
					</div>
					{#if hasBack(one)}<button type="button" class="flip" aria-pressed={turned} aria-label={turned ? 'Ver la decisión' : 'Ver el detalle'} title={turned ? 'Volver (↓)' : 'Detalle (↓)'} onclick={flip}>{#if turned}<Undo size={20} strokeWidth={2} />{:else}<Info size={20} strokeWidth={2} />{/if}</button>{/if}
					<span class="stamp yes" aria-hidden="true">{#if one.binary}<Check size={44} strokeWidth={3} />{:else}<Clock size={40} strokeWidth={2.5} />{/if}</span>
					<span class="stamp no" aria-hidden="true">{#if one.binary}<X size={44} strokeWidth={3} />{:else}<Clock size={40} strokeWidth={2.5} />{/if}</span>
				</article>
			{:else}
				<article class="card behind" style:--nth={nth} aria-hidden="true" inert><div class="turn"><div class="face sheet"><PendFront {one} still /></div></div></article>
			{/if}
		{/each}
	</div>
	{#if front}
		<div class="acts">
			{#if front.kind === 'pregunta' && (!front.binary || writing)}<PendSay one={front} {writing} onsay={(say) => void go(front, { say })} />{/if}
			<div class="row">
				{#if front.binary}<button type="button" class="big no" aria-label={front.kind === 'pregunta' ? 'No' : front.no} title="{front.kind === 'pregunta' ? 'No' : front.no} (←)" onclick={() => void go(front, 'no')}><X size={30} strokeWidth={2.5} /></button>{/if}
				<button type="button" class="small" aria-label="Luego" title="Luego (↑)" onclick={() => void go(front, 'later')}><Clock size={20} strokeWidth={2} /></button>
				{#if front.kind === 'pregunta'}<button type="button" class="small" aria-pressed={writing} aria-label="Responder otra cosa" title="Responder" onclick={() => (writing = !writing)}><Reply size={20} strokeWidth={2} /></button>{/if}
				{#if front.binary}<button type="button" class="big yes" aria-label={front.kind === 'pregunta' ? 'Sí' : front.yes} title="{front.kind === 'pregunta' ? 'Sí' : front.yes} (→)" onclick={() => void go(front, 'yes')}><Check size={32} strokeWidth={2.5} /></button>{/if}
			</div>
		</div>
	{/if}
</div>

<style>
	.deck {
		display: flex;
		flex-direction: column;
		justify-content: center;
		width: min(100%, 26rem);
		height: 100%;
		margin-inline: auto;
	}
	.pile {
		--far: 0;
		position: relative;
		flex: 1 1 0;
		min-height: 9rem;
		max-height: 28rem;
		margin-bottom: 2rem;
		perspective: 1200px;
	}
	.card {
		--x: 0px;
		--y: 0px;
		--turn: 0deg;
		--yes: 0;
		--no: 0;
		position: absolute;
		inset: 0;
		z-index: calc(3 - var(--nth));
		cursor: grab;
		touch-action: pan-y;
		user-select: none;
		transform: translate3d(var(--x), var(--y), 0) rotate(var(--turn));
		will-change: transform;

		&:active {
			cursor: grabbing;
		}
		&:global(.eased) {
			transition: transform 240ms cubic-bezier(0.22, 1, 0.36, 1);
		}
		&.behind {
			/* Al apartarse la de delante, la siguiente se adelanta. */
			transform: translate3d(0, calc((var(--nth) - var(--far)) * 0.875rem), 0) scale(calc(1 - (var(--nth) - var(--far)) * 0.045));
			transition: transform 200ms cubic-bezier(0.22, 1, 0.36, 1);

			& .face > :global(*) {
				opacity: calc(var(--far) * 1.2 - (var(--nth) - 1));
			}
		}
	}
	/* Las dos caras de la tarjeta. */
	.turn {
		position: absolute;
		inset: 0;
		transform-style: preserve-3d;
		transition: transform 420ms cubic-bezier(0.22, 1, 0.36, 1);

		&.turned {
			transform: rotateY(180deg);
		}
	}
	.face {
		position: absolute;
		inset: 0;
		border-radius: 1.75rem;
		background: linear-gradient(var(--surface, var(--color-card)), var(--surface, var(--color-card))) var(--color-page);
		backface-visibility: hidden;
		overflow-y: auto;
		overscroll-behavior: contain;
		scrollbar-width: none;
	}
	.other {
		transform: rotateY(180deg);
	}
	.flip {
		position: absolute;
		top: 0.75rem;
		right: 0.75rem;
		z-index: 2;
		display: grid;
		place-items: center;
		width: 2.5rem;
		height: 2.5rem;
		border-radius: 50%;
		color: var(--color-muted);
		cursor: pointer;

		&:hover {
			background-color: color-mix(in oklab, var(--color-ink) 6%, transparent);
			color: var(--color-ink);
		}
	}
	/* Se tiñe de lo que va a pasar. */
	.card:not(.behind)::after {
		content: '';
		position: absolute;
		inset: 0;
		z-index: 1;
		border-radius: 1.75rem;
		background-color: color-mix(in oklab, var(--color-good) calc(var(--yes) * 18%), color-mix(in oklab, var(--color-problem) calc(var(--no) * 16%), transparent));
		pointer-events: none;
	}
	.stamp {
		position: absolute;
		top: 1.25rem;
		z-index: 2;
		display: grid;
		place-items: center;
		width: 4.75rem;
		height: 4.75rem;
		border-radius: 50%;
		color: light-dark(#fff, var(--color-page));
		pointer-events: none;

		&.yes {
			left: 1.25rem;
			background-color: var(--color-good);
			opacity: var(--yes);
			scale: calc(0.6 + var(--yes) * 0.4);
		}
		&.no {
			right: 1.25rem;
			background-color: var(--color-problem);
			opacity: var(--no);
			scale: calc(0.6 + var(--no) * 0.4);
		}
	}
	.acts {
		display: grid;
		flex: none;
		gap: 1rem;
	}
	.row {
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 1rem;

		& button {
			display: grid;
			flex: none;
			place-items: center;
			border-radius: 50%;
			cursor: pointer;
			transition: scale 140ms cubic-bezier(0.22, 1, 0.36, 1), background-color 160ms;

			&:active {
				scale: 0.92;
			}
			&:focus-visible {
				outline: 2px solid var(--color-ink);
				outline-offset: 3px;
			}
		}
	}
	.big {
		width: 4.5rem;
		height: 4.5rem;

		&.no {
			background-color: color-mix(in oklab, var(--color-problem) 15%, var(--color-card));
			color: var(--color-problem);
		}
		&.yes {
			background-color: var(--accent);
			color: light-dark(#fff, var(--color-page));
		}
	}
	.small {
		width: 3rem;
		height: 3rem;
		background-color: color-mix(in oklab, var(--color-ink) 7%, var(--color-card));

		&[aria-pressed='true'] {
			background-color: color-mix(in oklab, var(--accent) 26%, var(--color-card));
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.card,
		.card.behind,
		.card:global(.eased),
		.turn {
			transition: none;
		}
	}
</style>
