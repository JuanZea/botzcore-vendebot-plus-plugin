<script lang="ts">
	import Check from '@lucide/svelte/icons/check';
	import Down from '@lucide/svelte/icons/chevron-down';
	import Clock from '@lucide/svelte/icons/clock-3';
	import Info from '@lucide/svelte/icons/info';
	import Reply from '@lucide/svelte/icons/reply';
	import Undo from '@lucide/svelte/icons/undo-2';
	import X from '@lucide/svelte/icons/x';
	import { cubicOut } from 'svelte/easing';
	import { untrack } from 'svelte';
	import { SvelteSet } from 'svelte/reactivity';
	import { pending, type Pend, type Side } from '../crm/pending.svelte';
	import { fit } from './fit';
	import Noted from './Noted.svelte';
	import PendBack, { hasBack } from './PendBack.svelte';
	import PendFront from './PendFront.svelte';
	import PendSay from './PendSay.svelte';

	// Los pendientes de uno en uno, como tarjetas: hacia la derecha, que sí; hacia la izquierda, que no; hacia arriba, para luego. Al tocarla se
	// gira, y detrás está lo que dijo el bot. La que se va sigue su camino sola, así que se puede ir a por la siguiente sin esperarla. Con el
	// teclado, las flechas.
	let { items }: { items: Pend[] } = $props();
	/** Las que se ven: la de delante y las dos que asoman. Cada una conserva su sitio en la página al pasar adelante. */
	const seen = $derived(items.slice(0, 3));
	const front = $derived(items[0]);
	const now = $derived(front?.id);
	const notes = $derived(front && pending.notes(front));
	/** Girada, y con el campo abierto para contestar otra cosa. Cada tarjeta empieza de cara. */
	let turned = $state(false);
	let writing = $state(false);
	/** Las que llevan mucho que leer: a esas se les da más sitio, si lo hay. Una vez dado no se les quita, o no pararían de cambiar de tamaño. */
	const roomy = new SvelteSet<string>();
	/** Baja casi una pantalla de lo que queda por leer. */
	const onward = (event: MouseEvent) => {
		const flow = (event.currentTarget as Element).previousElementSibling!;
		flow.scrollBy({ top: flow.clientHeight * 0.75, behavior: calm() ? 'auto' : 'smooth' });
	};
	/** De cuál se pintó ya el reverso: se deja listo al poco de llegar delante, y girarla no espera. */
	let primed = $state('');
	$effect.pre(() => {
		const id = now;
		// Con una respuesta a medias, se vuelve a ella.
		untrack(() => ([turned, writing] = [false, !!id && !!pending.draft(id)]));
	});
	$effect(() => {
		const id = now;
		if (!id) return;
		const timer = setTimeout(() => (primed = id), 420);
		return () => clearTimeout(timer);
	});
	// Mientras se lee por detrás, no se cambia por otra.
	$effect(() => {
		const on = turned;
		untrack(() => pending.hold(on ? front : undefined));
	});
	// Las respuestas a mano solo se piden cuando se van a ver.
	$effect(() => {
		const one = front && (!front.binary || writing) ? front : undefined;
		untrack(() => pending.hint(one));
	});
	function flip() {
		if (!front || !hasBack(front)) return;
		primed = front.id;
		if (!turned) pending.look(front);
		requestAnimationFrame(() => (turned = !turned));
	}

	const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
	type Way = Side | 'later';
	/** Por dónde se va la última que se resolvió, y desde dónde la soltaron: por ahí vuelve, si se deshace. */
	let gone: { id: string; x: number; y: number; turn: number; toX: number; toY: number; time: number } | undefined;
	const path = (at: NonNullable<typeof gone>, u: number) => `transform: translate3d(${at.x + (at.toX - at.x) * u}px, ${at.y + (at.toY - at.y) * u}px, 0) rotate(${at.turn + (at.toX ? Math.sign(at.toX) * 14 - at.turn : 0) * u}deg);`;
	const leave = (_: Element, id: string) => {
		const at = gone?.id === id ? gone : undefined;
		// La que solo deja de asomar, porque volvió otra, se quita por debajo, sin que se vea.
		if (!at || calm()) return { duration: at ? 120 : 200, css: (t: number) => (at ? `z-index: 5; opacity: ${t}` : 'z-index: 0') };
		return { duration: at.time, easing: (t: number) => t, css: (_: number, u: number) => `z-index: 5; ${path(at, u * (1.6 - 0.6 * u))} opacity: ${u > 0.7 ? (1 - u) / 0.3 : 1}` };
	};
	const land = (_: Element, id: string) => {
		const at = gone?.id === id ? { ...gone, x: 0, y: 0, turn: 0 } : undefined;
		if (!at || calm()) return { duration: 200, css: (t: number) => `opacity: ${t}` };
		return { duration: 380, easing: cubicOut, css: (_: number, u: number) => `z-index: 5; ${path(at, u)}` };
	};
	function go(one: Pend, how: Way | { say: string }, from = { x: 0, y: 0, turn: 0, speed: 0 }, side = 0) {
		const wide = innerWidth / 2 + 260;
		const to = side || (how === 'no' ? -1 : how === 'later' ? 0 : 1);
		// Cuanto más fuerte se lanza, antes llega.
		gone = { id: one.id, ...from, toX: to * wide, toY: to ? from.y * 2 + 24 : -innerHeight * 0.8, time: Math.max(170, 320 - from.speed * 90) };
		if (how === 'later') pending.later(one);
		else pending.answer(one, typeof how === 'string' ? how : how.say);
	}

	// El arrastre. Se escribe directo en cada elemento, y solo lo que no obliga a recolocar nada: son hasta 120 veces por segundo.
	let pile = $state<HTMLElement>();
	type Drag = { id: number; x: number; y: number; at: number; axis?: 'x' | 'y'; armed: boolean; trail: { at: number; x: number; y: number }[]; card: HTMLElement; next: HTMLElement[]; veil: HTMLElement; stamps: Record<Way, HTMLElement> };
	let drag: Drag | undefined;
	const touchy = 'button, a, input, textarea, select, label, [contenteditable]';
	const reach = () => Math.min(104, (pile?.offsetWidth ?? 400) * 0.25);

	function down(event: PointerEvent) {
		if (drag || event.button || (event.target as Element).closest(touchy)) return;
		const card = event.currentTarget as HTMLElement;
		const stamp = (name: string) => card.querySelector<HTMLElement>(`.stamp.${name}`)!;
		drag = { id: event.pointerId, x: event.clientX, y: event.clientY, at: event.timeStamp, armed: false, trail: [], card, next: [...pile!.querySelectorAll<HTMLElement>('.card.behind')], veil: card.querySelector<HTMLElement>('.veil')!, stamps: { yes: stamp('yes'), no: stamp('no'), later: stamp('later') } };
	}
	const wayOf = (x: number, y: number): Way => (drag!.axis === 'y' || !front!.binary ? 'later' : x > 0 ? 'yes' : 'no');
	function put(x: number, y: number) {
		const { card, next, veil, stamps, axis } = drag!;
		const far = Math.min(1, (axis === 'y' ? Math.max(0, -y) : Math.abs(x)) / reach());
		const way = wayOf(x, y);
		card.style.transform = `translate3d(${x}px, ${y}px, 0) rotate(${axis === 'y' ? 0 : Math.max(-11, Math.min(11, x / 24))}deg)`;
		next.forEach((one, nth) => (one.style.transform = rest(nth + 1 - far)));
		veil.dataset.way = way;
		veil.style.opacity = String(far * 0.2);
		for (const [name, one] of Object.entries(stamps)) {
			const on = name === way ? far : 0;
			one.style.opacity = String(on);
			one.style.transform = `translate(-50%, -50%) scale(${0.6 + on * 0.4})`;
		}
		// Al llegar a donde ya cuenta, se nota en el dedo.
		if (far === 1 && !drag!.armed) navigator.vibrate?.(7);
		drag!.armed = far === 1;
	}
	const rest = (nth: number) => `translate3d(0, ${nth * 0.875}rem, 0) scale(${1 - nth * 0.045})`;
	function move(event: PointerEvent) {
		if (!drag || event.pointerId !== drag.id) return;
		const [x, y] = [event.clientX - drag.x, event.clientY - drag.y];
		if (!drag.axis) {
			if (Math.hypot(x, y) < 7) return;
			// El pulgar no va recto: basta con que vaya más de lado que de frente.
			drag.axis = Math.abs(x) > Math.abs(y) * 0.8 ? 'x' : 'y';
			drag.card.setPointerCapture(event.pointerId);
			pile!.classList.add('held');
			getSelection()?.removeAllRanges();
			// Desde donde ya está el dedo, sin saltar.
			[drag.x, drag.y] = [event.clientX - x * 0.3, event.clientY - y * 0.3];
		}
		drag.trail.push({ at: event.timeStamp, x: event.clientX, y: event.clientY });
		if (drag.trail.length > 6) drag.trail.shift();
		const [dx, dy] = [event.clientX - drag.x, event.clientY - drag.y];
		if (drag.axis === 'x') put(dx, dy * 0.3);
		else put(dx * 0.15, dy < 0 ? dy : dy * 0.18);
	}
	function up(event: PointerEvent) {
		if (!drag || event.pointerId !== drag.id) return;
		const { axis, x, y, at, trail, card, next, veil, stamps } = drag;
		if (!axis) {
			drag = undefined;
			if (event.type === 'pointerup' && event.timeStamp - at < 600) flip();
			return;
		}
		const [dx, dy] = [event.clientX - x, event.clientY - y];
		const first = trail.find((one) => event.timeStamp - one.at < 100) ?? trail.at(-1)!;
		const lapse = Math.max(8, event.timeStamp - first.at);
		const along = axis === 'x' ? dx : dy;
		const speed = (axis === 'x' ? event.clientX - first.x : event.clientY - first.y) / lapse;
		// Vale si llegó lejos y no volvía, o si se lanzó con ganas aunque fuera corto.
		const same = Math.sign(speed) === Math.sign(along);
		const goes = event.type === 'pointerup' && (axis === 'x' || dy < 0) && ((Math.abs(along) >= reach() && (same || Math.abs(speed) < 0.25)) || (same && Math.abs(speed) > 0.35 && Math.abs(along) > 22));
		const way = wayOf(dx, dy);
		pile!.classList.remove('held');
		drag = undefined;
		for (const one of next) one.style.transform = '';
		if (goes) return go(front!, way, { x: axis === 'x' ? dx : dx * 0.15, y: axis === 'x' ? dy * 0.3 : dy, turn: axis === 'x' ? Math.max(-11, Math.min(11, dx / 24)) : 0, speed: Math.abs(speed) }, axis === 'x' ? Math.sign(dx) : 0);
		card.style.transform = '';
		veil.style.opacity = '0';
		for (const one of Object.values(stamps)) one.style.opacity = '0';
	}
	/** Una vez que la tarjeta va con el dedo, la página no se mueve debajo. */
	const hold = (node: HTMLElement) => {
		const stop = (event: TouchEvent) => drag?.axis && event.cancelable && event.preventDefault();
		node.addEventListener('touchmove', stop, { passive: false });
		return () => node.removeEventListener('touchmove', stop);
	};

	function key(event: KeyboardEvent) {
		if (!front || event.ctrlKey || event.metaKey || event.altKey || (event.target as Element).closest?.('input, textarea, select, [contenteditable], [role="dialog"], [role="menu"]')) return;
		if (event.key === 'ArrowRight' && front.binary) go(front, 'yes');
		else if (event.key === 'ArrowLeft' && front.binary) go(front, 'no');
		else if (event.key === 'ArrowUp') go(front, 'later');
		else if (event.key === 'ArrowDown') flip();
		else return;
		event.preventDefault();
	}
</script>

<svelte:window onkeydown={key} />

{#snippet next()}<button type="button" class="next" aria-label="Seguir leyendo" title="Seguir leyendo" onclick={onward}><Down size={20} strokeWidth={2.25} /></button>{/snippet}

<div class={['deck', { roomy: !!now && roomy.has(now) }]}>
	<div class="pile" bind:this={pile}>
		{#each seen as one, nth (one.id)}
			<!-- svelte-ignore a11y_no_noninteractive_element_interactions: lo mismo se hace con los botones de abajo y con las flechas. -->
			<article class={['card', { behind: nth > 0 }]} style:--nth={nth} inert={nth > 0} aria-hidden={nth > 0} aria-label="Pendiente" onpointerdown={down} onpointermove={move} onpointerup={up} onpointercancel={up} {@attach hold} in:land={one.id} out:leave={one.id}>
				<div class={['turn', { turned: turned && nth === 0 }]}>
					<div class="face sheet" inert={turned && nth === 0}><div class="flow" {@attach fit(5, () => roomy.add(one.id))}><PendFront {one} still={nth > 0} /></div>{@render next()}</div>
					{#if nth === 0 && primed === one.id && hasBack(one)}<div class="face sheet other" inert={!turned}><div class="flow" {@attach fit(0, () => roomy.add(one.id))}><PendBack {one} whole /></div>{@render next()}</div>{/if}
				</div>
				{#if hasBack(one)}<button type="button" class="flip" aria-pressed={turned} aria-label={turned ? 'Ver la decisión' : 'Ver el detalle'} title={turned ? 'Volver (↓)' : 'Detalle (↓)'} onclick={flip}>{#if turned && nth === 0}<Undo size={20} strokeWidth={2} />{:else}<Info size={20} strokeWidth={2} />{/if}</button>{/if}
				<span class="veil" aria-hidden="true"></span>
				<span class="stamp yes" aria-hidden="true"><Check size={48} strokeWidth={3} /></span>
				<span class="stamp no" aria-hidden="true"><X size={48} strokeWidth={3} /></span>
				<span class="stamp later" aria-hidden="true"><Clock size={42} strokeWidth={2.5} /></span>
			</article>
		{/each}
	</div>
	{#if front && notes}
		<div class="acts">
			<!-- Escribir ocupa el sitio de los botones, no se suma a ellos: la tarjeta sigue midiendo lo mismo. -->
			{#if front.kind === 'pregunta' && (!front.binary || writing)}<PendSay one={front} {writing} offered={front.binary || !writing} onsay={(say) => go(front, { say })} onclose={() => (writing = false)} />{/if}
			{#if !writing}<div class="row">
				{#if front.binary}<Noted class="big no" label={front.kind === 'pregunta' ? 'No' : front.no} note={notes.no} onclick={() => go(front, 'no')}><X size={30} strokeWidth={2.5} /></Noted>{/if}
				<Noted class="small" label="Luego" note={notes.later} onclick={() => go(front, 'later')}><Clock size={20} strokeWidth={2} /></Noted>
				{#if front.kind === 'pregunta'}<Noted class="small" label="Responder" note={notes.reply} onclick={() => (writing = true)}><Reply size={20} strokeWidth={2} /></Noted>{/if}
				{#if front.binary}<Noted class="big yes" label={front.kind === 'pregunta' ? 'Sí' : front.yes} note={notes.yes} onclick={() => go(front, 'yes')}><Check size={32} strokeWidth={2.5} /></Noted>{/if}
			</div>{/if}
		</div>
	{/if}
</div>

<style>
	.deck {
		display: flex;
		flex-direction: column;
		/* Si no cabe, que crezca hacia abajo, y no sobre el título. */
		justify-content: safe center;
		width: min(100%, 26rem);
		height: 100%;
		margin-inline: auto;
	}
	.pile {
		position: relative;
		flex: 1 1 0;
		min-height: 9rem;
		max-height: 28rem;
		margin-bottom: 2.25rem;
	}
	.roomy {
		width: min(100%, 32rem);

		& .pile {
			max-height: 40rem;
		}
	}
	.card {
		position: absolute;
		inset: 0;
		z-index: calc(3 - var(--nth));
		cursor: grab;
		touch-action: none;
		user-select: none;
		-webkit-touch-callout: none;
		perspective: 1200px;
		transform: translate3d(0, calc(var(--nth) * 0.875rem), 0) scale(calc(1 - var(--nth) * 0.045));
		transition: transform 340ms cubic-bezier(0.22, 1.2, 0.36, 1);
		will-change: transform;

		&:active {
			cursor: grabbing;
		}
	}
	.pile:global(.held) .card {
		transition: none;
	}
	/* De las de atrás solo se ve el borde. Al apartar la de delante, lo que llevan. */
	.face > :global(*) {
		transition: opacity 160ms;
	}
	.behind .face > :global(*) {
		opacity: 0;
	}
	.pile:global(.held) .behind .face > :global(*) {
		opacity: 1;
	}
	/* Las dos caras de la tarjeta. */
	.turn {
		position: absolute;
		inset: 0;
		transform-style: preserve-3d;
		transition: transform 440ms cubic-bezier(0.22, 1, 0.36, 1);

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
		overflow: hidden;
	}
	.flow {
		position: absolute;
		inset: 0;
		overflow-y: auto;
		overscroll-behavior: contain;
		scrollbar-width: none;
		/* Si lo decidiera el navegador, al primer movimiento se quedaría con el dedo para desplazar esto, y la tarjeta se soltaría. */
		touch-action: none;

		&:global(.long) {
			touch-action: pan-y;
		}
		/* Queda algo por leer debajo: se va borrando, y no se corta. */
		&:global(.more) {
			mask-image: linear-gradient(#000 calc(100% - min(5rem, 40%)), transparent calc(100% - 1rem));
		}
	}
	/* Que hay más, y con qué seguir si no se quiere arrastrar. */
	.next {
		position: absolute;
		bottom: 0.625rem;
		right: 0.625rem;
		z-index: 1;
		display: grid;
		place-items: center;
		width: 2.5rem;
		height: 2.5rem;
		border-radius: 50%;
		/* Opaco: el texto pasa por debajo. */
		background-color: color-mix(in oklab, var(--color-ink) 11%, var(--color-page));
		cursor: pointer;
		visibility: hidden;

		.flow:global(.more) + & {
			visibility: visible;
		}
		.behind & {
			visibility: hidden !important;
		}
		&:focus-visible {
			outline: 2px solid var(--color-ink);
			outline-offset: 2px;
		}
	}
	.other {
		transform: rotateY(180deg);
	}
	.flip {
		position: absolute;
		top: 0.625rem;
		right: 0.625rem;
		z-index: 2;
		display: grid;
		place-items: center;
		width: 2.75rem;
		height: 2.75rem;
		border-radius: 50%;
		color: var(--color-muted);
		cursor: pointer;

		&:hover {
			background-color: color-mix(in oklab, var(--color-ink) 6%, transparent);
			color: var(--color-ink);
		}
		&:focus-visible {
			outline: 2px solid var(--color-ink);
			outline-offset: -2px;
		}
		.behind & {
			opacity: 0;
		}
	}
	/* Al bajar leyendo, el texto pasa por debajo: que no se mezcle con el dibujo. */
	.card:has(:global(.flow.long)) .flip {
		background-color: color-mix(in oklab, var(--color-ink) 7%, var(--color-page));
	}
	/* Se tiñe de lo que va a pasar, y sale su seña. */
	.veil {
		position: absolute;
		inset: 0;
		z-index: 1;
		border-radius: 1.75rem;
		background-color: var(--color-muted);
		opacity: 0;
		pointer-events: none;
		transition: opacity 200ms;

		&:global([data-way='yes']) {
			background-color: var(--color-good);
		}
		&:global([data-way='no']) {
			background-color: var(--color-problem);
		}
	}
	.stamp {
		position: absolute;
		top: 50%;
		left: 50%;
		z-index: 2;
		display: grid;
		place-items: center;
		width: 6rem;
		height: 6rem;
		border-radius: 50%;
		background-color: color-mix(in oklab, var(--color-ink) 78%, var(--color-page));
		box-shadow: 0 8px 28px rgb(0 0 0 / 0.22);
		color: light-dark(#fff, var(--color-page));
		opacity: 0;
		pointer-events: none;
		transform: translate(-50%, -50%) scale(0.6);
		transition: opacity 200ms;

		&.yes {
			background-color: var(--color-good);
		}
		&.no {
			background-color: var(--color-problem);
		}
	}
	.pile:global(.held) :is(.veil, .stamp) {
		transition: none;
	}
	/* Mide siempre lo mismo con una fila de respuestas o sin ella: la tarjeta no cambia de tamaño al pasar de una a otra. */
	.acts {
		display: grid;
		flex: none;
		align-content: center;
		gap: 0.875rem;
		/* Lo que miden los botones: al escribir en su lugar, la tarjeta no cambia de tamaño. */
		min-height: 4.5rem;
	}
	/* Las respuestas no le quitan el sitio a la pregunta: si son muchas, se baja por ellas. En la lista salen todas. */
	.acts :global(.picks) {
		max-height: 30dvh;
	}
	.row {
		display: flex;
		align-items: center;
		justify-content: center;
		/* Con la letra del celular en grande no caben a su tamaño: encogen antes de salirse. */
		gap: min(1rem, 3.5vw);

		& :global(button) {
			display: grid;
			place-items: center;
			border-radius: 50%;
			cursor: pointer;
			transition:
				scale 160ms cubic-bezier(0.22, 1, 0.36, 1),
				background-color 160ms;
		}
		& :global(button:active) {
			scale: 0.9;
		}
		& :global(button:focus-visible) {
			outline: 2px solid var(--color-ink);
			outline-offset: 3px;
		}
		& :global(.big) {
			width: min(4.5rem, 20vw);
			height: auto;
			aspect-ratio: 1;
		}
		& :global(.big.no) {
			background-color: color-mix(in oklab, var(--color-problem) 15%, var(--color-card));
			color: var(--color-problem);
		}
		& :global(.big.yes) {
			background-color: var(--accent);
			color: light-dark(#fff, var(--color-page));
		}
		& :global(.small) {
			width: min(3.25rem, 14.5vw);
			height: auto;
			aspect-ratio: 1;
			background-color: color-mix(in oklab, var(--color-ink) 7%, var(--color-card));
		}
	}
	@media (height < 44rem) {
		.pile {
			margin-bottom: 1.5rem;
		}
		.acts {
			gap: 0.625rem;
			min-height: 4rem;
		}
		.row :global(.big) {
			width: min(4rem, 20vw);
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.card,
		.turn {
			transition: none;
		}
	}
</style>
