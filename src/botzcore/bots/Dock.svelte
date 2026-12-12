<script lang="ts">
	import { eased } from '@botzcore/ui/look';
	import PanelLeft from '@lucide/svelte/icons/panel-left';
	import { flip } from 'svelte/animate';
	import { MediaQuery } from 'svelte/reactivity';
	import { slide } from 'svelte/transition';
	import Avatar from './Avatar.svelte';
	import Chooser from './Chooser.svelte';
	import DockHead from './DockHead.svelte';
	import { nameLength, named } from './name.ts';

	type Props = {
		/** The bots there are, in the order they are listed. */
		bots: { id: string; name: string; look?: string | null }[];
		/** The one that has the page, by its id: none, where there are no bots. */
		bot: string | undefined;
		/** Hands the page to another one. */
		onswitch: (id: string) => void;
		/** The one in use was pressed: its settings are asked for. */
		onedit: (id: string) => void;
		/** Makes a new one of the name given, and hands it the page. Rejects with the reason, in words for the reader, when it cannot. */
		oncreate: (name: string) => Promise<void>;
		/** Whether they are listed by name, in a panel, and not only one under another as faces. */
		open?: boolean;
		/** What they are called, said over them where they are listed by name. */
		title: string;
		/** What making a new one is called, said by its sign in the panel's head. */
		create: string;
		/** What is said under them where they are listed by name, of why none are there or how to make one: nothing, with nothing to say. */
		none?: string;
	};

	let { bots, bot, onswitch, onedit, oncreate, open = $bindable(false), title, create, none = '' }: Props = $props();

	// Whether the window has room beside the conversation for the bots to stand in while the panel is shut.
	const roomy = new MediaQuery('(width >= 54rem)');
	// Whether only their faces are in sight: the panel shut, where there is that room.
	const railed = $derived(!open && roomy.current);

	let toggle = $state<HTMLButtonElement | null>(null);

	// Whether the panel lies over the conversation instead of beside it: below the width the styles turn on.
	const covering = () => !matchMedia('(width >= 78rem)').matches;

	function pick(id: string) {
		// The one in use leads to its settings, as in osz.
		if (id === bot) return onedit(id);
		onswitch(id);
		// Out of the way of the conversation it was opened to reach.
		if (covering()) open = false;
	}

	function onkeydown(event: KeyboardEvent) {
		if (event.key !== 'Escape' || !open) return;
		open = false;
		toggle?.focus();
	}

	// A new bot being named: the sign it was asked from, which it opens beside (Chooser.svelte);
	// what it would be called; and what stopped it being made, said in it.
	let making = $state<HTMLElement | null>(null);
	let draft = $state('');
	let busy = $state(false);
	let unmade = $state('');

	const name = $derived(named(draft));

	// A name is asked for only where the bots are listed by theirs: it goes when the panel shuts.
	$effect(() => {
		if (!open) rest();
	});

	/** Asks for the name of a new one beside its sign; pressed again, it is called off. */
	function begin(from: HTMLElement) {
		if (making) return rest();
		making = from;
	}

	/** Back to rest: no name asked for, none written, nothing wrong. */
	function rest() {
		making = null;
		draft = '';
		unmade = '';
	}

	/** Makes the bot of the name written. */
	async function make() {
		if (!name || busy) return;

		busy = true;
		unmade = '';
		try {
			await oncreate(name);
			rest();
			// Out of the way of the one that was just handed the page.
			if (covering()) open = false;
		} catch (error) {
			unmade = error instanceof Error ? error.message : 'No se pudo crear el bot.';
		} finally {
			busy = false;
		}
	}

	// What was last said under them, kept while it folds away so its words do not vanish first.
	let word = $state('');
	$effect.pre(() => {
		if (none) word = none;
	});
</script>

<!--
	All the bots, one under another. A click hands the page to any of them. Shut, the panel leaves
	only their faces, where the window has room for them, and each is named under the pointer; open,
	each has its name beside it. Over them, where they are listed by name, is the sign that makes a
	new one: pressed, it asks for a name right there, and the bot of that name is made and handed
	the page.

	It is the dock of osz, with what botzcore has of a bot yet: in osz each is also seen at what it
	is doing, has a way into what it is and knows, and is put in an order and in groups.
-->
<!-- svelte-ignore a11y_no_static_element_interactions -->
<div class="dock" class:open class:railed {onkeydown}>
	<button
		bind:this={toggle}
		type="button"
		class="toggle"
		aria-label={open ? 'Ocultar los nombres de los bots' : 'Mostrar los bots por su nombre'}
		aria-expanded={open}
		aria-controls="bots"
		onclick={() => (open = !open)}
	>
		<PanelLeft size={16} strokeWidth={1.75} />
	</button>

	<!-- A way out for the pointer; the keyboard has Escape. -->
	<!-- svelte-ignore a11y_click_events_have_key_events -->
	<div class="scrim" onclick={() => (open = false)}></div>

	<!-- Their panel, in a column placed against the window. -->
	<div class="side">
		<aside id="bots" class="panel" inert={!open && !railed} aria-label="Bots">
			<!-- It takes no room among the faces: they step down to make room for it as the panel opens, and back up as it shuts. -->
			<div class="head">
				<div class="heading">
					<DockHead {title} {open} add={create} adding={making !== null} onadd={begin} />
				</div>
			</div>

			<nav class="list">
				{#each bots as { id, name, look } (id)}
					{@const current = id === bot}
					<div class="row" animate:flip={eased(280)} transition:slide={eased(220)}>
						<button
							type="button"
							class="bot"
							class:current
							aria-current={current ? 'true' : undefined}
							aria-label={current ? `${name}, el bot en uso: abrir su configuración` : `Cambiar a ${name}`}
							title={railed ? name : undefined}
							onclick={() => pick(id)}
						>
							<span class="face"><Avatar bot={{ id, look }} size={24} /></span>
							<span class="name">{name}</span>
						</button>
					</div>
				{/each}
			</nav>

			<!-- Why none are there, or how to make one: quietly, where they are listed by name. -->
			<div class="fold" inert={!none || !open}>
				<p class="empty">{word}</p>
			</div>
		</aside>
	</div>
</div>

<!-- A new one is named beside its sign: only its name is asked for. -->
<Chooser
	from={making}
	title="Nuevo bot"
	naming="Nombre del bot"
	bind:name={draft}
	length={nameLength}
	action="Crear"
	valid={!!name && !busy}
	problem={unmade || undefined}
	ondo={() => void make()}
	onshut={rest}
/>

<style>
	/* Only a name for what the dock is made of: its parts are placed against the window. */
	.dock {
		display: contents;
		/* In Vendebot it stands in the space of a bot (pages/Bot.svelte), and not against the window: under its toggle. */
		--top: 3rem;
		--left: 0.5rem;
		--tool: 2.25rem;
		/* How far the bots keep from the edge of the panel they stand on. */
		--inset: 0.375rem;
		--panel: min(var(--dock), 100vw - 2 * (var(--left) - var(--inset)));
	}

	/* In the page's bar, at its leading end and in the middle of its height: over it, and over whatever the open panel dims. */
	.toggle {
		--size: 1.75rem;
		position: absolute;
		top: 0.5rem;
		left: var(--left);
		z-index: 23;
		display: grid;
		place-items: center;
		width: var(--size);
		height: var(--size);
		border-radius: max(var(--round-sm), calc(var(--radius) - 0.375rem));
		color: var(--color-muted);
		cursor: pointer;
		outline-offset: 2px;
		transition:
			color 180ms var(--ease-fluid),
			background-color 180ms var(--ease-fluid),
			transform 180ms var(--ease-fluid);
	}

	@media (hover: hover) {
		.toggle:hover {
			background-color: var(--color-line);
			color: var(--color-ink);
		}
	}

	.toggle:active {
		transform: scale(0.94);
	}

	.toggle:focus-visible {
		outline: 2px solid var(--color-ink);
	}

	/*
	 * Laid over the page, which never scrolls, and not fixed to the window: Safari on iOS takes the
	 * color of whatever is fixed against the top of the screen and fills the status bar with it.
	 */
	.scrim {
		position: absolute;
		inset: 0;
		z-index: 21;
		background-color: var(--scrim);
		opacity: 0;
		pointer-events: none;
		transition: opacity 200ms var(--ease-fluid);
	}

	.dock.open .scrim {
		opacity: 0.7;
		pointer-events: auto;
		transition-duration: 280ms;
	}

	/*
	 * The column the bots' panel is in, under the bar the button that opens it is in, and down to a
	 * little short of the window's foot at most.
	 */
	.side {
		position: absolute;
		top: calc(var(--top) - var(--inset));
		left: calc(var(--left) - var(--inset));
		z-index: 22;
		display: flex;
		flex-direction: column;
		gap: var(--inset);
		max-height: calc(100% - var(--top) + var(--inset) - var(--inset));
		/* Whatever of it holds nothing lets the pointer through to the conversation. */
		pointer-events: none;
	}

	/*
	 * Where the bots stand, no taller than what it holds. Shut, and with no room for them, it is out
	 * of sight; with room, it is no wider than their faces and has no ground of its own.
	 */
	.panel {
		/* What its ground is laid against, and kept within. */
		position: relative;
		isolation: isolate;
		display: flex;
		flex-direction: column;
		gap: 0.125rem;
		width: calc(var(--tool) + 2 * var(--inset));
		/* It gives way before the column is taller than it may be. */
		min-height: 0;
		padding: var(--inset);
		opacity: 0;
		/* Whatever of it holds nothing lets the pointer through to the conversation. */
		pointer-events: none;
		transform: translateX(-0.75rem);
		transition:
			opacity 180ms var(--ease-fluid),
			transform 220ms var(--ease-fluid),
			width 320ms var(--ease-fluid);
	}

	.dock.open .panel,
	.dock.railed .panel {
		opacity: 1;
		transform: none;
		transition-duration: 240ms, 320ms, 320ms;
	}

	.dock.open .panel {
		width: var(--panel);
		pointer-events: auto;
	}

	/* The ground the open panel stands on: a layer of its own over the conversation, like a menu. */
	.panel::before {
		content: '';
		position: absolute;
		inset: 0;
		z-index: -1;
		border-radius: var(--radius);
		background-color: var(--color-card);
		box-shadow:
			inset 0 0 0 1px var(--color-line-strong),
			inset 0 1px 0 var(--sheen),
			0 24px 56px -24px rgb(0 0 0 / 0.5);
		opacity: 0;
		transition: opacity 240ms var(--ease-fluid);
	}

	.dock.open .panel::before {
		opacity: 1;
	}

	/* Where the window leaves it room beside the conversation, it rests on the surface like a message, and dims nothing. */
	@media (width >= 78rem) {
		.scrim {
			display: none;
		}

		.panel::before {
			background-color: var(--surface);
			box-shadow:
				inset 0 0 0 1px var(--color-line),
				inset 0 1px 0 var(--sheen),
				0 1px 2px rgb(0 0 0 / 0.04),
				0 8px 24px -16px rgb(0 0 0 / 0.25);
		}
	}

	/*
	 * What they are called, over them. Shut, it is as tall as nothing, and takes back the gap that
	 * would part it from them, so that the faces stand where they do without it; open, it is as tall
	 * as its word, which comes once the bots have begun to step down.
	 */
	.head {
		display: grid;
		flex: none;
		grid-template-rows: 0fr;
		margin-bottom: -0.125rem;
		transition:
			grid-template-rows 320ms var(--ease-fluid),
			margin-bottom 320ms var(--ease-fluid);
	}

	.dock.open .head {
		grid-template-rows: 1fr;
		margin-bottom: 0.125rem;
	}

	/* What the head holds is clipped as it folds (DockHead.svelte). */
	.heading {
		min-height: 0;
		overflow: hidden;
	}

	/* More than fit are a swipe away, and none shows a scrollbar. */
	.list {
		display: flex;
		flex-direction: column;
		gap: 0.125rem;
		min-height: 0;
		overflow-y: auto;
		overscroll-behavior: contain;
		scrollbar-width: none;
	}

	/* A bot: no wider than the panel, whatever it holds. */
	.row {
		display: grid;
		flex: none;
		grid-template-columns: minmax(0, 1fr);
		-webkit-user-select: none;
		user-select: none;
	}

	/* What is said where there are none: quiet, in line with their names. */
	.empty {
		min-height: 0;
		overflow: hidden;
		padding: 0.25rem calc((var(--tool) - 1.5rem) / 2) 0.375rem;
		color: var(--color-muted);
		font-size: 0.75rem;
		line-height: 1.125rem;
		pointer-events: auto;
		transition: padding 280ms var(--ease-fluid);
	}

	/*
	 * Folded, it is to take no room at all: a box is never smaller than its padding, and a row of
	 * the panel has the gap of one on each side of it.
	 */
	.fold[inert] .empty {
		padding-block: 0;
	}

	.panel > .fold {
		transition:
			grid-template-rows 280ms var(--ease-fluid),
			opacity 220ms var(--ease-fluid),
			margin 280ms var(--ease-fluid);
	}

	.panel > .fold[inert] {
		margin-top: -0.125rem;
	}

	.bot {
		display: flex;
		align-items: center;
		width: 100%;
		height: var(--tool);
		/* Concentric with the panel's corner. */
		border-radius: max(var(--round-sm), calc(var(--radius) - var(--inset)));
		color: var(--color-muted);
		font-size: 0.875rem;
		font-weight: 500;
		cursor: pointer;
		outline-offset: -2px;
		pointer-events: auto;
		transition:
			color 180ms var(--ease-fluid),
			background-color 180ms var(--ease-fluid),
			transform 180ms var(--ease-fluid);
	}

	@media (hover: hover) {
		.bot:not(.current):hover {
			background-color: color-mix(in oklab, var(--color-ink) 5%, transparent);
			color: var(--color-ink);
		}
	}

	.bot:active {
		transform: scale(0.96);
	}

	.bot:focus-visible {
		outline: 2px solid var(--color-ink);
	}

	/* The one that has the page stands on a highlight. */
	.current {
		background-color: var(--color-line);
		color: var(--color-ink);
	}

	.face {
		display: grid;
		flex: none;
		place-items: center;
		width: var(--tool);
		height: var(--tool);
	}

	/* The name is there only where there is a panel to hold it. */
	.name {
		flex: 1;
		min-width: 0;
		padding-right: 0.5rem;
		overflow: hidden;
		text-align: left;
		text-overflow: ellipsis;
		white-space: nowrap;
		opacity: 0;
		transition: opacity 200ms var(--ease-fluid);
	}

	.dock.open .name {
		opacity: 1;
		transition-delay: 80ms;
	}

	/*
	 * Where the window has no room for the bots to stand in while the panel is shut, there are no
	 * faces for it to grow out of: shut, it is out of sight, and may as well be as large as when
	 * open. So it is, with its ground and its names already there, and all that opening it does is
	 * bring it into view. Nothing is laid out or painted anew while it comes, least of all a shadow
	 * that wide at every width on the way, which is more than a phone keeps up with.
	 */
	@media (width < 54rem) {
		.dock {
			--top: calc(44px + 1rem);
		}

		.toggle {
			--size: 44px;
			top: 0.875rem;
		}

		.bot,
		.head :global(button) {
			min-height: 44px;
		}

		.panel {
			width: var(--panel);
			transition-property: opacity, transform;
		}

		.panel::before,
		.name {
			opacity: 1;
			transition: none;
		}

		.head {
			grid-template-rows: 1fr;
			margin-bottom: 0.125rem;
			transition: none;
		}
	}
</style>
