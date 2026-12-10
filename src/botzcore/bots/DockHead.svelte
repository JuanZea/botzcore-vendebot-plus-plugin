<script lang="ts">
	import Plus from '@lucide/svelte/icons/plus';

	// The head of a panel in the bots' column (Dock.svelte): what it is called and, at its far end,
	// the sign that makes a new one. What that does is the panel's own to see to.

	type Props = {
		title: string;
		/** Whether the panel is open: until it is, nothing here is in sight or reached. */
		open?: boolean;
		/** What making a new one is called, said by its sign. */
		add: string;
		/** Whether one is being made right now, beside the sign: the sign is turned to what calls it off. */
		adding?: boolean;
		/** The sign was pressed: told which it is, for what opens beside it. */
		onadd: (from: HTMLElement) => void;
	};

	let { title, open = true, add, adding = false, onadd }: Props = $props();
</script>

<div class="dock-head" class:open inert={!open}>
	<h2 class="dock-title"><span class="dock-name">{title}</span></h2>
	<span class="dock-gap"></span>
	<div class="dock-tools">
		<!-- With no name for it, there is no making one here: whoever is on the page is not let. -->
		{#if add}<button type="button" class="dock-tool" aria-label={add} aria-haspopup="dialog" aria-expanded={adding} title={add} onclick={(event) => onadd(event.currentTarget)}>
			<span class="dock-sign" class:turned={adding}><Plus size={15} strokeWidth={1.75} /></span>
		</button>{/if}
	</div>
</div>

<style>
	.dock-head {
		display: flex;
		flex: none;
		align-items: center;
		height: 2rem;
	}

	/* Its name, near the panel's edge. */
	.dock-title {
		display: flex;
		min-width: 0;
		margin: 0;
	}

	.dock-name {
		min-width: 0;
		padding-inline: 0.375rem;
		overflow: hidden;
		color: var(--color-ink);
		font-size: 0.8125rem;
		font-weight: 600;
		letter-spacing: -0.01em;
		line-height: 2rem;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	/* What is at its far end is kept there, whatever the name takes. */
	.dock-gap {
		flex: 1;
	}

	.dock-tools {
		display: flex;
		flex: none;
		gap: 0.125rem;
		/* Its sign ends as far from the panel's edge as its name starts from the other: where the faces under it do. */
		margin-right: -0.0625rem;
	}

	/* The sign of a new one: quiet, with no frame until pointed at, and as concentric with the panel as the rows are. */
	.dock-tool {
		display: grid;
		flex: none;
		place-items: center;
		width: 1.75rem;
		height: 1.75rem;
		border-radius: max(var(--round-sm), calc(var(--radius) - var(--inset, 0.375rem) - 0.25rem));
		color: var(--color-muted);
		cursor: pointer;
		outline-offset: -2px;
		transition:
			color 180ms var(--ease-fluid),
			background-color 180ms var(--ease-fluid),
			transform 160ms var(--ease-fluid);
	}

	@media (hover: hover) {
		.dock-tool:hover {
			background-color: color-mix(in oklab, var(--color-ink) 7%, transparent);
			color: var(--color-ink);
		}
	}

	/* What it opens is open: it stays as if pointed at while it is. */
	.dock-tool[aria-expanded='true'] {
		background-color: color-mix(in oklab, var(--color-ink) 7%, transparent);
		color: var(--color-ink);
	}

	.dock-tool:active {
		transform: scale(0.92);
	}

	.dock-tool:focus-visible {
		outline: 2px solid var(--color-ink);
	}

	.dock-sign {
		display: grid;
		transition: transform 260ms var(--ease-fluid);
	}

	/* While one is being made beside it, it is what calls that off. */
	.dock-sign.turned {
		transform: rotate(45deg);
	}

	/* Nothing of it is in sight until the panel is open: it comes once it has begun to. */
	.dock-title,
	.dock-tools {
		opacity: 0;
		transition: opacity 200ms var(--ease-fluid);
	}

	.dock-head.open :is(.dock-title, .dock-tools) {
		opacity: 1;
		transition-delay: 80ms;
	}
</style>
