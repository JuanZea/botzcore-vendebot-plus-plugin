<script lang="ts" module>
	/** Lo que suena ahora: al empezar otro, se calla. */
	let sounding: (() => void) | undefined;
</script>

<script lang="ts">
	import LoaderCircle from '@lucide/svelte/icons/loader-circle';
	import Mic from '@lucide/svelte/icons/mic';
	import Pause from '@lucide/svelte/icons/pause';
	import Play from '@lucide/svelte/icons/play';
	import { onDestroy, tick } from 'svelte';
	import { heard, stash, stashed, urlOf } from '../crm/files';
	import { clock } from '../crm/gist';
	import type { Media } from '../crm/types';
	import Face from './Face.svelte';
	import type { ComponentProps } from 'svelte';

	// Una nota de voz: se oye, se adelanta tocando sus barras y se lee lo que dice. El sonido de la que
	// mandó un cliente se queda en su chat hasta que se quiere oír: traerlo la da por oída, así que no se hace antes.
	type Audio = Extract<Media, { kind: 'audio' }>;
	let { audio: given, face, bring }: { audio: Audio; face: ComponentProps<typeof Face>; /** De dónde se trae, si no está aquí, y con qué nombre se guarda. */ bring?: { name: string; sound: () => Promise<Blob> } } = $props();
	let got = $state.raw<Audio>();
	const audio = $derived(got ?? given);
	const src = $derived(urlOf(audio.src));

	let coming = $state(false);
	let wrong = $state('');
	const named = $derived(given.src ? undefined : bring?.name);
	$effect(() => {
		const name = named;
		got = undefined;
		wrong = '';
		// La que ya se oyó en este equipo se vuelve a oír sin pedirla.
		if (name) void stashed(name).then((file) => (file && name === named ? ready(file, name) : undefined));
	});
	async function ready(file: Blob, name: string) {
		const { seconds, waves } = await heard(file).catch(() => ({ seconds: 0, waves: Array.from({ length: 40 }, () => 0.35) }));
		if (name === named) got = { ...given, src: name, seconds, waves };
	}
	async function fetchIt() {
		const from = bring;
		if (!from || coming) return;
		coming = true;
		wrong = '';
		try {
			const file = await from.sound();
			await stash(from.name, file);
			await ready(file, from.name);
			for (let nth = 0; nth < 20 && !player?.src; nth++) await new Promise((done) => setTimeout(done, 50));
			await tick();
			if (from.name === named && player?.src) play();
		} catch (why) {
			wrong = why instanceof Error ? why.message.replace(/\.$/, '') : 'No se pudo traer';
		} finally {
			coming = false;
		}
	}

	/** Aún no se sabe cómo suena: unas barras cualquiera, siempre las mismas. */
	const still = Array.from({ length: 40 }, (_, at) => 24 + Math.round(26 * Math.abs(Math.sin(at * 1.7) * Math.cos(at * 0.6))));
	const rates = [1, 1.5, 2];
	let rate = $state(1);
	let playing = $state(false);
	let at = $state(0);
	let player = $state<HTMLAudioElement>();
	let open = $state(false);
	let frame = 0;

	function follow() {
		frame = requestAnimationFrame(() => {
			if (!playing) return;
			at = player?.currentTime ?? 0;
			follow();
		});
	}
	function stop(ended = false) {
		cancelAnimationFrame(frame);
		playing = false;
		player?.pause();
		if (ended) at = 0;
		if (sounding === halt) sounding = undefined;
	}
	const halt = () => stop();
	function play() {
		sounding?.();
		sounding = halt;
		playing = true;
		if (player) player.playbackRate = rate;
		void player?.play().catch(halt);
		follow();
	}
	function seek(to: number) {
		at = Math.min(audio.seconds - 0.05, Math.max(0, to));
		if (player) player.currentTime = at;
	}
	function faster() {
		rate = rates[(rates.indexOf(rate) + 1) % rates.length];
		if (player) player.playbackRate = rate;
	}
	onDestroy(halt);
	const long = $derived((audio.words?.length ?? 0) > 90);
</script>

{#if audio.src}<audio bind:this={player} {src} preload="metadata" onloadedmetadata={(event) => got && !got.seconds && Number.isFinite(event.currentTarget.duration) && (got = { ...got, seconds: event.currentTarget.duration })} onended={() => stop(true)}></audio>{/if}
{#if audio.src}
<div class="voice">
	<button type="button" class="play" aria-label={playing ? 'Pausar la nota de voz' : 'Oír la nota de voz'} onclick={() => (playing ? stop() : play())}>
		{#if playing}<Pause size={20} fill="currentColor" strokeWidth={0} />{:else}<Play size={20} fill="currentColor" strokeWidth={0} />{/if}
	</button>
	<div class="track">
		<div class="bars" style:--share={at / audio.seconds} aria-hidden="true">
			{#each audio.waves as wave, index (index)}<i class:gone={(index + 0.5) / audio.waves.length <= at / audio.seconds} style:height="{Math.max(12, wave * 100)}%"></i>{/each}
		</div>
		<input type="range" min="0" max={audio.seconds} step="0.1" value={at} aria-label="Momento de la nota de voz" aria-valuetext={clock(at)} oninput={(event) => seek(event.currentTarget.valueAsNumber)} />
		<span class="figures long">{clock(playing || at ? at : audio.seconds)}</span>
	</div>
	{#if playing || at}<button type="button" class="rate figures" aria-label="Velocidad: {rate} veces" onclick={faster}>{rate.toLocaleString('es')}×</button>
	{:else}<Face {...face} size={36} />{/if}
</div>
{:else}
	{#if bring}
		<div class="voice">
			<button type="button" class="play" aria-label={coming ? 'Trayendo la nota de voz' : 'Oír la nota de voz'} aria-busy={coming} disabled={coming} onclick={fetchIt}>
				{#if coming}<LoaderCircle size={20} strokeWidth={2} class="turning" />{:else}<Play size={20} fill="currentColor" strokeWidth={0} />{/if}
			</button>
			<div class="track"><div class="bars" style:--share={0} aria-hidden="true">{#each still as wave, index (index)}<i style:height="{wave}%"></i>{/each}</div><span class="long">{coming ? 'Trayéndola…' : 'Nota de voz'}</span></div>
			<Face {...face} size={36} />
		</div>
		{#if wrong}<p class="unheard" role="alert">{wrong}.</p>{/if}
	{:else}<p class="unheard"><Mic size={16} strokeWidth={1.75} />Nota de voz{#if !audio.words}. Óyela en su chat{/if}</p>{/if}
{/if}
{#if audio.words}
	<p class={['said', { clipped: long && !open }]}>{audio.words}</p>
	{#if long}<button type="button" class="unfold" aria-expanded={open} onclick={() => (open = !open)}>{open ? 'Ver menos' : 'Ver la transcripción entera'}</button>{/if}
{/if}

<style>
	.unheard {
		display: flex;
		align-items: center;
		gap: 0.375rem;
		color: var(--color-muted);
		font-size: 0.8125rem;
	}
	.play :global(.turning) {
		animation: turning 0.9s linear infinite;
	}
	@keyframes turning {
		to {
			rotate: 1turn;
		}
	}
	.voice {
		display: flex;
		align-items: center;
		gap: 0.5rem;
		width: min(17.5rem, 68cqi);
		max-width: 100%;
		padding: 0.25rem 0.125rem 0.125rem 0;
	}
	.play {
		display: grid;
		flex: none;
		place-items: center;
		width: 2.5rem;
		height: 2.5rem;
		border-radius: 50%;
		cursor: pointer;

		&:hover {
			background-color: color-mix(in oklab, currentColor 9%, transparent);
		}
	}
	:is(.play, .rate, .unfold):focus-visible {
		outline: 2px solid currentColor;
		outline-offset: 1px;
	}
	.track {
		position: relative;
		flex: 1;
		min-width: 0;
		padding-bottom: 0.9375rem;
	}
	.bars {
		display: flex;
		align-items: center;
		gap: 1.5px;
		height: 1.625rem;

		& i {
			flex: 1;
			min-width: 1px;
			border-radius: 1px;
			background-color: currentColor;
			opacity: 0.32;
		}
		& i.gone {
			opacity: 1;
		}
	}
	/* Lo que se toca es el deslizador, que no se ve: se ven las barras. */
	input {
		position: absolute;
		inset: 0 0 auto;
		height: 1.625rem;
		margin: 0;
		opacity: 0;
		cursor: pointer;
	}
	.bars:has(+ input:focus-visible) {
		outline: 2px solid currentColor;
		outline-offset: 2px;
	}
	.long {
		position: absolute;
		bottom: 0;
		left: 0;
		font-size: 0.6875rem;
		line-height: 0.875rem;
		opacity: 0.75;
	}
	.rate {
		flex: none;
		width: 2.25rem;
		height: 1.5rem;
		border-radius: 999px;
		background-color: color-mix(in oklab, currentColor 14%, transparent);
		font-size: 0.75rem;
		font-weight: 600;
		cursor: pointer;
	}
	/* Lo que dice, debajo y más quieto que lo escrito. */
	.said {
		max-width: min(17.5rem, 68cqi);
		margin-top: 0.25rem;
		padding-top: 0.375rem;
		border-top: 1px solid color-mix(in oklab, currentColor 14%, transparent);
		font-size: 0.875rem;
		line-height: 1.25rem;
		overflow-wrap: anywhere;

		&.clipped {
			display: -webkit-box;
			overflow: hidden;
			line-clamp: 3;
			-webkit-box-orient: vertical;
			-webkit-line-clamp: 3;
		}
	}
	.unfold {
		font-size: 0.8125rem;
		font-weight: 600;
		line-height: 1.5rem;
		cursor: pointer;
	}
</style>
