<script lang="ts">
	import { tick, type Snippet } from 'svelte';

	type Props = {
		/** What is asked before going ahead. */
		question: string;
		/** What the button that goes ahead says. */
		action: string;
		/** Whether the question is on show. */
		asking?: boolean;
		/** Whether what was confirmed is under way. */
		busy?: boolean;
		onconfirm: () => void;
		/** The actions at rest. They are handed `ask`, to call from the one that needs a yes. */
		children: Snippet<[ask: () => void]>;
	};

	let { question, action, asking = $bindable(false), busy = false, onconfirm, children }: Props = $props();

	let cancel = $state<HTMLButtonElement | null>(null);
	// Whoever asked, to hand the focus back to if the answer is no.
	let asker: Element | null = null;

	async function ask() {
		asker = document.activeElement;
		asking = true;
		await tick();
		// The safe answer is the one at hand.
		cancel?.focus();
	}

	async function back() {
		asking = false;
		await tick();
		if (asker instanceof HTMLElement) asker.focus();
	}
</script>

<!-- The actions and the question share one place and trade it with a crossfade. -->
<div class="sets">
	<div class="settings-actions set" inert={asking}>
		{@render children(ask)}
	</div>

	<div class="settings-actions set asking" inert={!asking}>
		<p class="question">{question}</p>
		<button bind:this={cancel} type="button" class="settings-button" disabled={busy} onclick={back}>
			Cancelar
		</button>
		<button type="button" class="settings-button danger" disabled={busy} onclick={onconfirm}>{action}</button>
	</div>
</div>

<style>
	.sets {
		display: grid;
	}

	.set {
		grid-area: 1 / 1;
		transition:
			opacity 200ms var(--ease-fluid),
			transform 320ms var(--ease-fluid);
	}

	/* One leaves upward as the other comes in from below. */
	.set[inert] {
		opacity: 0;
		transform: translateY(-0.375rem);
	}

	.set.asking[inert] {
		transform: translateY(0.375rem);
	}

	.question {
		margin-right: auto;
		font-size: 0.875rem;
	}
</style>
