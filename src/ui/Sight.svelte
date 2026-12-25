<script lang="ts">
	import { untrack } from 'svelte';
	import type { Seat } from '../crm/types';
	import { Sight, size } from './seeing.svelte';

	// La pantalla de una cuenta del negocio. Se mira y, con el control, lo que se haga con el ratón, el dedo o el teclado va a su página.
	let { seat, sight = new Sight(), label, waiting }: { seat: Seat; sight?: Sight; label: string; /** Qué se dice mientras no hay nada que ver. */ waiting: string } = $props();
	const profile = $derived(seat.profile);
	const machine = $derived(seat.machine);
	$effect(() => {
		const its = { machine, profile };
		return untrack(() => sight.watch(its));
	});

	let view = $state<HTMLElement>();
	let keys = $state<HTMLTextAreaElement>();
	const at = (event: MouseEvent) => {
		const box = view!.getBoundingClientRect();
		return { x: ((event.clientX - box.left) / box.width) * size.width, y: ((event.clientY - box.top) / box.height) * size.height };
	};
	const mods = (event: MouseEvent | KeyboardEvent) => (event.altKey ? 1 : 0) | (event.ctrlKey ? 2 : 0) | (event.metaKey ? 4 : 0) | (event.shiftKey ? 8 : 0);
	// Dos toques seguidos eligen una palabra, y tres una línea.
	let pressed = { at: 0, x: 0, y: 0, times: 0 };
	function times(event: PointerEvent) {
		const again = event.timeStamp - pressed.at < 450 && Math.hypot(event.clientX - pressed.x, event.clientY - pressed.y) < 6;
		pressed = { at: event.timeStamp, x: event.clientX, y: event.clientY, times: again ? (pressed.times % 3) + 1 : 1 };
		return pressed.times;
	}
	/** Con el dedo: arrastrar es bajar por la página, y tocar es pulsar. */
	let touch: { x: number; y: number; moved: boolean } | undefined;
	function down(event: PointerEvent) {
		if (!sight.mine) return;
		event.preventDefault();
		view?.setPointerCapture(event.pointerId);
		if (event.pointerType === 'touch') return void (touch = { x: event.clientX, y: event.clientY, moved: false });
		keys?.focus({ preventScroll: true });
		sight.act({ t: 'down', ...at(event), button: event.button, buttons: event.buttons, clicks: times(event), mods: mods(event) });
	}
	function move(event: PointerEvent) {
		if (!sight.mine) return;
		if (!touch) return sight.act({ t: 'move', ...at(event), buttons: event.buttons, mods: mods(event) });
		const [dx, dy] = [touch.x - event.clientX, touch.y - event.clientY];
		if (!touch.moved && Math.hypot(dx, dy) < 8) return;
		const scale = size.width / view!.getBoundingClientRect().width;
		touch = { x: event.clientX, y: event.clientY, moved: true };
		sight.act({ t: 'wheel', ...at(event), dx: dx * scale, dy: dy * scale, mods: 0 });
	}
	function up(event: PointerEvent) {
		if (!sight.mine) return;
		const tapped = touch && !touch.moved;
		if (!touch) sight.act({ t: 'up', ...at(event), button: event.button, buttons: event.buttons, clicks: pressed.times || 1, mods: mods(event) });
		else if (tapped) {
			const clicks = times(event);
			sight.act({ t: 'move', ...at(event), buttons: 0, mods: 0 });
			sight.act({ t: 'down', ...at(event), button: 0, buttons: 1, clicks, mods: 0 });
			sight.act({ t: 'up', ...at(event), button: 0, buttons: 0, clicks, mods: 0 });
			// Con el foco aquí sale el teclado del teléfono.
			keys?.focus({ preventScroll: true });
		}
		touch = undefined;
	}
	function keyed(event: KeyboardEvent, down: boolean) {
		// Lo que se compone (un acento, el teclado del teléfono) llega ya escrito, por `written`.
		if (event.isComposing || ['Dead', 'Process', 'Unidentified'].includes(event.key)) return;
		const command = event.ctrlKey || event.metaKey;
		const graph = event.getModifierState('AltGraph');
		if (command && !graph && event.key.toLowerCase() === 'v') return;
		event.preventDefault();
		event.stopPropagation();
		const text = down && (!command || graph) ? (event.key.length === 1 ? event.key : event.key === 'Enter' ? '\r' : undefined) : undefined;
		sight.act({ t: 'key', down, key: event.key, code: event.code, vk: event.keyCode, text, mods: graph ? (event.shiftKey ? 8 : 0) : mods(event), repeat: event.repeat });
	}
	function written(event: Event & { currentTarget: HTMLTextAreaElement }) {
		if ((event as unknown as InputEvent).isComposing) return;
		const text = event.currentTarget.value;
		event.currentTarget.value = '';
		if (text) sight.act({ t: 'text', text });
	}
	function pasted(event: ClipboardEvent) {
		event.preventDefault();
		const text = event.clipboardData?.getData('text/plain');
		if (text) sight.act({ t: 'text', text });
	}
	$effect(() => {
		const box = view;
		if (!box) return;
		const turned = (event: WheelEvent) => {
			if (!sight.mine) return;
			event.preventDefault();
			const step = event.deltaMode === 1 ? 32 : event.deltaMode === 2 ? size.height : 1;
			sight.act({ t: 'wheel', ...at(event), dx: event.deltaX * step, dy: event.deltaY * step, mods: mods(event) });
		};
		box.addEventListener('wheel', turned, { passive: false });
		return () => box.removeEventListener('wheel', turned);
	});
</script>

<div class={['sight', { mine: sight.mine }]}>
	{#if sight.image && !sight.closed}
		<!-- svelte-ignore a11y_no_static_element_interactions -->
		<div class="view" bind:this={view} onpointerdown={down} onpointermove={move} onpointerup={up} onpointercancel={() => (touch = undefined)} oncontextmenu={(event) => sight.mine && event.preventDefault()}>
			<img src={sight.image} alt={label} draggable="false" width={size.width} height={size.height} />
			{#if sight.mine}<textarea bind:this={keys} aria-label="{label}: lo que escribas va a su página" autocomplete="off" autocapitalize="off" spellcheck="false" onkeydown={(event) => keyed(event, true)} onkeyup={(event) => keyed(event, false)} oninput={written} oncompositionend={written} onpaste={pasted}></textarea>{/if}
		</div>
		{#if sight.trouble}<p class="over" role="status">{sight.trouble}. Se sigue intentando.</p>{/if}
	{:else}
		<p class="quiet" role="status">{sight.trouble ? `${sight.trouble}.` : sight.closed ? 'En reposo. Se abre sola cuando hay que leer o enviar.' : waiting}</p>
	{/if}
</div>

<style>
	.sight {
		position: relative;
		display: grid;
		flex: 1;
		place-items: center;
		min-height: 0;
		overflow: hidden;

		& > p {
			max-width: 24rem;
			padding: 2rem 1rem;
			text-align: center;
			text-wrap: pretty;
		}
	}
	.view {
		position: relative;
		width: min(100%, 100cqh * 1.6);
		aspect-ratio: 1280 / 800;
	}
	.mine .view {
		outline: 2px solid var(--accent, var(--color-ink));
		outline-offset: -2px;
		touch-action: none;
	}
	img {
		display: block;
		width: 100%;
		height: 100%;
		user-select: none;
	}
	textarea {
		position: absolute;
		top: 50%;
		left: 50%;
		width: 1px;
		height: 1px;
		padding: 0;
		border: 0;
		opacity: 0;
		/* Con menos, el iPhone acerca la página al escribir. */
		font-size: 16px;
		resize: none;
		pointer-events: none;
	}
	.sight > .over {
		position: absolute;
		bottom: 0.75rem;
		padding: 0.375rem 0.75rem;
		border-radius: 999px;
		background-color: var(--color-card);
		font-size: 0.8125rem;
	}
</style>
