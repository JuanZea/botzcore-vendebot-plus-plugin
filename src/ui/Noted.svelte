<script lang="ts">
	import type { Snippet } from 'svelte';
	import { scale } from 'svelte/transition';
	import { eased } from '@botzcore/ui/look';

	// Un botón que solo lleva un icono, y que dice qué hace exactamente si se deja presionado, o al parar el ratón en él. Al soltarlo después
	// de leer la nota no hace nada: era para saber qué hacía.
	type Props = { label: string; /** Qué pasa al pulsarlo, con lo concreto de este caso. */ note: string; class?: string; onclick: () => void; pressed?: boolean; children: Snippet };
	let { label, note, class: kind = '', onclick, pressed, children }: Props = $props();
	let open = $state(false);
	let button = $state<HTMLButtonElement>();
	/** Cuánto se corre la nota para no salirse por un lado. */
	let shift = $state(0);
	let timer: ReturnType<typeof setTimeout> | undefined;
	let read = false;

	function show() {
		const { x, width } = button!.getBoundingClientRect();
		const half = 128;
		const middle = x + width / 2;
		shift = Math.max(half + 12 - middle, 0) - Math.max(middle + half + 12 - innerWidth, 0);
		open = true;
	}
	function down(event: PointerEvent) {
		clearTimeout(timer);
		read = false;
		if (event.pointerType === 'mouse' && event.button) return;
		timer = setTimeout(() => {
			read = true;
			show();
			navigator.vibrate?.(8);
		}, 380);
	}
	/** Se queda un momento después de levantar el dedo, que la tapaba. */
	function up(event: PointerEvent) {
		clearTimeout(timer);
		if (open && event.pointerType !== 'mouse') timer = setTimeout(() => (open = false), 1300);
	}
	const enter = (event: PointerEvent) => {
		if (event.pointerType !== 'mouse') return;
		clearTimeout(timer);
		timer = setTimeout(show, 450);
	};
	function leave(event: PointerEvent) {
		if (event.pointerType !== 'mouse') return;
		clearTimeout(timer);
		open = read = false;
	}
	function click() {
		// El toque que llega al levantar el dedo tras leerla no cuenta.
		if (read) return void (read = false);
		clearTimeout(timer);
		open = false;
		onclick();
	}
	$effect(() => () => clearTimeout(timer));
</script>

<svelte:window onkeydown={(event) => event.key === 'Escape' && (open = false)} />

<span class="noted">
	<button type="button" bind:this={button} class={kind} aria-label={label} {...{ 'aria-description': note }} aria-pressed={pressed} onpointerdown={down} onpointerup={up} onpointercancel={up} onpointerenter={enter} onpointerleave={leave} oncontextmenu={(event) => event.preventDefault()} onclick={click}>{@render children()}</button>
	{#if open}<span class="note" role="tooltip" style:--shift="{shift}px" transition:scale={{ start: 0.92, ...eased(160) }}><strong>{label}</strong>{note}</span>{/if}
</span>

<style>
	.noted {
		position: relative;
		display: inline-flex;
		flex: none;
	}
	button {
		-webkit-touch-callout: none;
		user-select: none;
		touch-action: manipulation;
	}
	.note {
		position: absolute;
		bottom: calc(100% + 0.625rem);
		left: 50%;
		z-index: 20;
		width: max-content;
		max-width: 16rem;
		margin-left: var(--shift);
		padding: 0.5625rem 0.8125rem 0.625rem;
		border-radius: 0.875rem;
		background-color: var(--color-ink);
		box-shadow: 0 6px 20px rgb(0 0 0 / 0.22);
		color: var(--color-page);
		font-size: 0.875rem;
		line-height: 1.25rem;
		text-align: left;
		text-wrap: pretty;
		translate: -50% 0;
		transform-origin: 50% 100%;
		pointer-events: none;

		& strong {
			display: block;
			font-weight: 600;
		}
	}
</style>
