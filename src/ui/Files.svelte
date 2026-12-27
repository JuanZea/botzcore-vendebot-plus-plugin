<script lang="ts">
	import { weighed, Whole } from '@botzcore/ui';
	import Download from '@lucide/svelte/icons/download';
	import FileText from '@lucide/svelte/icons/file-text';
	import ImageIcon from '@lucide/svelte/icons/image';
	import Play from '@lucide/svelte/icons/play';
	import { heard } from '../crm/files';
	import { heart, type Attached } from '../shell/heart.svelte';
	import { near } from './near';
	import { shell } from './shell.svelte';
	import Voice from './Voice.svelte';

	// Los archivos que van con un mensaje del equipo: las fotos y los videos juntos, y enteros al tocarlos; los audios, que se oyen ahí mismo; y
	// lo demás, para bajarlo. Los guarda botzcore: se ve su imagen pequeña hasta que llega el de verdad.
	let { files, bot, who }: { files: Attached[]; /** De la conversación de qué bot son. */ bot: string; /** De quién es la voz. */ who: string } = $props();
	const kindOf = (file: Attached) => file.kind.split('/')[0];
	const seen = $derived(files.filter((it) => ['image', 'video'].includes(kindOf(it))));
	const rest = $derived(files.filter((it) => !['image', 'video'].includes(kindOf(it))));
	/** Con más de cuatro, la cuarta dice cuántas faltan. */
	const shown = $derived(seen.length > 4 ? seen.slice(0, 4) : seen);
	let whole = $state<{ it: Attached; origin: HTMLElement }>();
	let sounds = $state<Record<string, { seconds: number; waves: number[] }>>({});
	let gone = $state<Record<string, boolean>>({});

	async function bring(file: Attached) {
		try {
			await heart.fetch(bot, file);
			const src = heart.whole(file.id);
			if (src && kindOf(file) === 'audio') sounds[file.id] = await heard(await (await fetch(src)).blob());
		} catch {
			gone[file.id] = true;
		}
	}
	const all = () => void Promise.all([...seen, ...rest.filter((it) => kindOf(it) === 'audio')].map(bring));
	async function download(file: Attached) {
		if (!heart.whole(file.id)) await bring(file);
		const href = heart.whole(file.id);
		if (!href) return shell.tell('Ese archivo ya no está en botzcore');
		Object.assign(document.createElement('a'), { href, download: file.name }).click();
	}
</script>

<div {@attach near(all)}></div>
{#if seen.length}
	<div class={['seen', `of-${shown.length}`]}>
		{#each shown as it, index (index)}
			{@const src = heart.whole(it.id)}
			<button type="button" disabled={!src} aria-label="{kindOf(it) === 'image' ? 'Ver la foto' : 'Ver el video'}{seen.length > 1 ? ` ${index + 1} de ${seen.length}` : ''}" onclick={(event) => (whole = { it, origin: event.currentTarget })}>
				{#if kindOf(it) === 'image' && (src ?? it.preview)}<img src={src ?? it.preview} alt="" decoding="async" draggable="false" />
				{:else if kindOf(it) === 'video' && src}<video {src} preload="metadata" muted playsinline></video><span class="start"><Play size={26} fill="currentColor" strokeWidth={0} /></span>
				{:else}<span class="coming" title={gone[it.id] ? 'Ya no está en botzcore' : undefined}><ImageIcon size={24} strokeWidth={1.5} /></span>{/if}
				{#if index === 3 && seen.length > 4}<span class="more-of figures">+{seen.length - 3}</span>{/if}
			</button>
		{/each}
	</div>
{/if}
{#each rest as it, index (index)}
	{@const src = heart.whole(it.id)}
	{#if kindOf(it) === 'audio' && src && sounds[it.id]}
		<Voice audio={{ kind: 'audio', src, ...sounds[it.id]! }} face={{ who }} />
	{:else}
		<button type="button" class="card" onclick={() => void download(it)}>
			<span class="paper"><FileText size={20} strokeWidth={1.75} /></span>
			<span class="what"><strong class="cut">{it.name}</strong><span class="aside">{gone[it.id] ? 'Ya no está en botzcore' : weighed(it.size)}</span></span>
			<Download size={18} strokeWidth={1.75} />
		</button>
	{/if}
{/each}

{#if whole}
	<Whole src={heart.whole(whole.it.id) ?? ''} name={whole.it.name} preview={whole.it.preview} kind={kindOf(whole.it) === 'image' ? 'picture' : 'film'} origin={whole.origin} onclose={() => (whole = undefined)} />
{/if}

<style>
	.seen {
		display: grid;
		gap: 0.1875rem;
		width: min(20rem, 72cqi);
		max-width: 100%;
		overflow: hidden;
		border-radius: calc(var(--bubble) - 0.1875rem);

		&:not(.of-1) {
			grid-template-columns: 1fr 1fr;
		}
		& button {
			position: relative;
			min-width: 0;
			aspect-ratio: 1;
			overflow: hidden;
			background-color: color-mix(in oklab, currentColor 8%, transparent);
			cursor: pointer;
			outline-offset: -3px;

			&:focus-visible {
				outline: 2px solid #fff;
			}
			&:disabled {
				cursor: default;
			}
		}
		&.of-1 button {
			aspect-ratio: 4 / 3;
		}
		/* Con tres, la primera a lo ancho. */
		&.of-3 button:first-child {
			grid-column: 1 / -1;
			aspect-ratio: 2;
		}
		& :is(img, video) {
			display: block;
			width: 100%;
			height: 100%;
			object-fit: cover;
		}
	}
	.start,
	.more-of {
		position: absolute;
		inset: 0;
		display: grid;
		place-items: center;
		color: #fff;
	}
	.start :global(svg) {
		width: 3.25rem;
		height: 3.25rem;
		padding: 0.8125rem;
		border-radius: 50%;
		background-color: rgb(0 0 0 / 0.5);
	}
	.more-of {
		background-color: rgb(0 0 0 / 0.5);
		font-size: 1.375rem;
		font-weight: 600;
	}
	.what {
		display: grid;
		flex: 1;
		min-width: 0;
		line-height: 1.25rem;
		text-align: left;
	}
	.what strong {
		font-size: 0.9375rem;
		font-weight: 600;
	}
	.aside {
		font-size: 0.8125rem;
		opacity: 0.75;
	}
	.card {
		display: flex;
		align-items: center;
		gap: 0.625rem;
		width: min(17.5rem, 68cqi);
		max-width: 100%;
		margin: 0.0625rem 0 0.25rem -0.125rem;
		padding: 0.5rem 0.625rem;
		border-radius: calc(var(--bubble) * 0.7);
		background-color: color-mix(in oklab, currentColor 7%, transparent);
	}
	.paper {
		display: grid;
		flex: none;
		place-items: center;
		width: 2.25rem;
		height: 2.5rem;
		border-radius: 0.375rem;
		background-color: color-mix(in oklab, currentColor 12%, transparent);
	}
	button.card {
		cursor: pointer;

		&:focus-visible {
			outline: 2px solid currentColor;
			outline-offset: 1px;
		}
	}
	.coming {
		display: grid;
		place-items: center;
		width: 100%;
		height: 100%;
		color: var(--color-muted);
	}
</style>
