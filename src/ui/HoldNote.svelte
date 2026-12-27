<script lang="ts">
	import ArrowUp from '@lucide/svelte/icons/arrow-up';
	import ChevronLeft from '@lucide/svelte/icons/chevron-left';
	import ChevronUp from '@lucide/svelte/icons/chevron-up';
	import Lock from '@lucide/svelte/icons/lock';
	import Mic from '@lucide/svelte/icons/mic';
	import Trash from '@lucide/svelte/icons/trash-2';
	import { onDestroy } from 'svelte';
	import { clock } from '../crm/gist';
	import { heard, keep } from '../crm/files';
	import type { Media } from '../crm/types';
	import { Note, records, type Hearer } from './note.svelte';
	import { shell } from './shell.svelte';

	// La nota de voz, como en WhatsApp: con el campo vacío, el botón de enviar es un micrófono. Con el dedo se graba mientras se
	// mantiene; al soltar se envía, hacia la izquierda se cancela y hacia arriba se bloquea, para seguir sin tener el dedo puesto. Con el
	// ratón o el teclado, que no se mantienen con comodidad, se empieza ya bloqueada.
	let { empty, hearer, onnote, onfile }: { /** Para quien la quiere tal cual, sin guardarla aquí. */ onfile?: (file: File) => void; /** Si no hay nada escrito ni adjunto. */ empty: boolean; hearer: Hearer; onnote?: (media: Media) => void } = $props();

	const far = { cancel: 110, lock: 72 };
	const note = new Note();
	const able = records();
	let locked = $state(false);
	let held = $state(false);
	let off = $state({ x: 0, y: 0 });
	let saving = $state(false);
	let button = $state<HTMLButtonElement>();
	let from: { id: number; x: number; y: number; at: number } | undefined;
	const taking = $derived(note.state !== 'idle');
	const hint = 'Mantén pulsado para grabar y suelta para enviar';

	const buzz = (how: number | number[]) => navigator.vibrate?.(how);
	async function begin() {
		const why = await note.start(hearer);
		if (why) {
			reset();
			shell.tell(why);
		} else if (note.state === 'going') buzz(12);
	}
	function reset() {
		from = undefined;
		held = locked = false;
		off = { x: 0, y: 0 };
	}
	function cancel() {
		note.drop();
		reset();
	}
	async function send() {
		const seconds = note.seconds;
		const taken = note.finish();
		reset();
		saving = true;
		try {
			const file = await taken;
			if (!file) return shell.tell('No se grabó nada');
			if (onfile) return onfile(file);
			// Lo que no se sepa leer aquí se envía igual: solo se queda sin sus barras.
			const drawn = await heard(file).catch(() => ({ seconds, waves: Array.from({ length: 40 }, () => 0.3) }));
			onnote?.({ kind: 'audio', src: await keep(file), ...drawn });
		} finally {
			saving = false;
		}
	}
	note.onfull = () => (from = undefined, held = false, locked = true, void send());
	onDestroy(() => note.drop());

	function down(event: PointerEvent) {
		if (event.pointerType === 'mouse' || locked || from || saving) return;
		from = { id: event.pointerId, x: event.clientX, y: event.clientY, at: performance.now() };
		held = true;
		button?.setPointerCapture(event.pointerId);
		void begin();
	}
	function move(event: PointerEvent) {
		if (event.pointerId !== from?.id || !held) return;
		const [x, y] = [Math.min(0, event.clientX - from.x), Math.min(0, event.clientY - from.y)];
		// Se va hacia un lado o hacia el otro, no en diagonal.
		off = -x > -y ? { x, y: 0 } : { x: 0, y };
		if (note.state !== 'going') return;
		if (-off.x >= far.cancel) {
			buzz([10, 40, 10]);
			cancel();
		} else if (-off.y >= far.lock) lock();
	}
	function lock() {
		buzz(12);
		from = undefined;
		held = false;
		locked = true;
		off = { x: 0, y: 0 };
	}
	function up(event: PointerEvent) {
		// El toque que levanta el dedo no cuenta como pulsar; el siguiente, sí.
		setTimeout(() => (touched = false), 80);
		if (event.pointerId !== from?.id) return;
		const brief = performance.now() - from.at < 500 || note.seconds < 0.6;
		// Se soltó contestando a si puede usar el micrófono: ya está dicho, y a la siguiente graba.
		if (note.state !== 'going' || brief) {
			cancel();
			return shell.tell(hint);
		}
		void send();
	}
	/** El sistema se quedó con el dedo: lo grabado no se pierde. */
	function lost(event: PointerEvent) {
		if (event.pointerId !== from?.id) return;
		if (note.state === 'going') lock();
		else cancel();
	}
	let touched = false;
	function press() {
		if (touched) return;
		if (locked) return void (note.state === 'going' && send());
		if (taking || saving) return;
		locked = true;
		void begin();
	}
</script>

<svelte:window onkeydown={(event) => taking && event.key === 'Escape' && (event.preventDefault(), event.stopPropagation(), cancel())} />

{#if able && (empty || taking)}
	{#if taking}
		<div class={['strip', { locked }]}>
			{#if locked}<button type="button" class="drop" aria-label="Eliminar la nota de voz" title="Eliminar" onclick={cancel}><Trash size={18} strokeWidth={1.75} /></button>{/if}
			<span class={['lit', { asking: note.state === 'asking' }]} aria-hidden="true"></span>
			<span class="time figures" role="timer" aria-label="Grabando una nota de voz">{clock(note.seconds)}</span>
			{#if locked}
				<span class="waves" aria-hidden="true">{#each note.waves as level, index (index)}<i style:--level={level}></i>{/each}</span>
			{:else}
				<span class="slide" style:translate="{off.x * 0.6}px 0" style:opacity={Math.max(0, 1 + off.x / far.cancel)}><ChevronLeft size={16} strokeWidth={2} />Desliza para cancelar</span>
			{/if}
		</div>
		{#if held}
			<div class="lock" aria-hidden="true" style:--near={Math.min(1, -off.y / far.lock)}><Lock size={17} strokeWidth={2} /><ChevronUp size={17} strokeWidth={2} /></div>
		{/if}
	{/if}
	<button
		bind:this={button}
		type="button"
		class={['hold', { held, taking }]}
		style:translate="{off.x}px {off.y * 0.5}px"
		aria-label={locked ? 'Enviar la nota de voz' : 'Grabar una nota de voz'}
		title={taking ? undefined : 'Grabar una nota de voz'}
		aria-disabled={saving || note.state === 'asking'}
		onmousedown={(event) => event.preventDefault()}
		onpointerdown={(event) => ((touched = event.pointerType !== 'mouse' && !locked), down(event))}
		onpointermove={move}
		onpointerup={up}
		onpointercancel={lost}
		oncontextmenu={(event) => event.preventDefault()}
		onclick={press}
	>
		{#if locked}<ArrowUp size={18} strokeWidth={1.75} />{:else}<Mic size={18} strokeWidth={1.75} />{/if}
	</button>
{/if}

<style>
	/* Justo encima del de enviar del campo, que con el campo vacío no hace nada. */
	.hold {
		position: absolute;
		z-index: 4;
		right: 0.375rem;
		bottom: 0.375rem;
		display: grid;
		place-items: center;
		width: 2.25rem;
		height: 2.25rem;
		border-radius: max(var(--round-sm), calc(var(--radius) - 0.375rem));
		background-color: var(--color-ink);
		color: var(--color-page);
		cursor: pointer;
		transform-origin: 70% 65%;
		touch-action: none;
		user-select: none;
		-webkit-touch-callout: none;
		transition:
			scale 220ms var(--ease-fluid),
			translate 220ms var(--ease-fluid);

		/* El sitio de un dedo, aunque se vea más pequeño. */
		&::after {
			content: '';
			position: absolute;
			inset: -0.375rem;
		}
		&.held {
			scale: 1.75;
			border-radius: 50%;
			transition: scale 220ms var(--ease-fluid);
		}
	}
	@media (max-width: 47.99rem) {
		.hold {
			border-radius: 50%;
		}
	}
	.strip {
		position: absolute;
		z-index: 3;
		inset: auto 0 0;
		display: flex;
		align-items: center;
		gap: 0.625rem;
		height: 3rem;
		padding: 0 3.25rem 0 1rem;
		overflow: hidden;
		border-radius: var(--radius);
		background-color: var(--surface);
		color: var(--color-muted);
		font-size: 0.875rem;
		user-select: none;

		&.locked {
			padding-left: 0.375rem;
		}
	}
	.drop {
		display: grid;
		flex: none;
		place-items: center;
		width: 2.25rem;
		height: 2.25rem;
		border-radius: 50%;
		color: var(--color-problem);
	}
	.lit {
		flex: none;
		width: 0.5rem;
		height: 0.5rem;
		border-radius: 50%;
		background-color: var(--color-problem);
		animation: lit 1.4s ease-in-out infinite;

		&.asking {
			background-color: var(--color-muted);
		}
	}
	@keyframes lit {
		50% {
			opacity: 0.25;
		}
	}
	.time {
		flex: none;
		color: var(--color-ink);
		font-size: 1rem;
	}
	.slide {
		display: flex;
		flex: 1;
		align-items: center;
		justify-content: center;
		gap: 0.125rem;
		white-space: nowrap;
	}
	.waves {
		display: flex;
		flex: 1;
		align-items: center;
		justify-content: flex-end;
		gap: 2px;
		min-width: 0;
		height: 1.5rem;
		overflow: hidden;
		color: var(--color-ink);
		mask-image: linear-gradient(to right, transparent, #000 2rem);

		& i {
			flex: none;
			width: 2px;
			height: max(2px, calc(var(--level) * 100%));
			border-radius: 1px;
			background-color: currentColor;
			opacity: calc(0.35 + 0.65 * var(--level));
		}
	}
	/* Sube al encuentro del dedo, y se llena según se acerca. */
	.lock {
		position: absolute;
		z-index: 3;
		right: 0.25rem;
		bottom: calc(100% + 1.75rem);
		display: grid;
		justify-items: center;
		gap: 0.375rem;
		padding: 0.75rem 0;
		width: 2.5rem;
		border-radius: 999px;
		background-color: var(--color-card);
		box-shadow:
			inset 0 0 0 1px var(--color-line),
			0 8px 24px -12px rgb(0 0 0 / 0.35);
		color: color-mix(in oklab, var(--color-ink) calc(55% + 45% * var(--near)), transparent);
		translate: 0 calc(var(--near) * 0.75rem);
		animation: rise 220ms var(--ease-fluid);

		& > :global(:last-child) {
			animation: nudge 1.2s ease-in-out infinite;
		}
	}
	@keyframes rise {
		from {
			opacity: 0;
			translate: 0 1rem;
		}
	}
	@keyframes nudge {
		50% {
			translate: 0 -0.25rem;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.lit,
		.lock,
		.lock > :global(:last-child) {
			animation: none;
		}
	}
</style>
