<script lang="ts">
	import { Popover, Portal } from '@ark-ui/svelte';

	type Props = {
		/** What it was asked from, which it opens beside: none, while it is shut. */
		from: HTMLElement | null;
		/** What is being made: «Nuevo bot». */
		title: string;
		/** What the name is of: «Nombre del bot». */
		naming: string;
		/** The name, as it is written. */
		name: string;
		/** How long a name can be. */
		length: number;
		/** What doing it is called: «Crear». */
		action: string;
		/** Whether it can be done as it is. */
		valid: boolean;
		/** What stands in its way, in words for the reader. */
		problem?: string;
		/** It was asked to be done. */
		ondo: () => void;
		/** It shut. */
		onshut: () => void;
	};

	let { from, title, naming, name = $bindable(), length, action, valid, problem, ondo, onshut }: Props = $props();
	const id = $props.id();

	// What it was last asked from, kept as it shuts, so that it shuts where it was.
	let was = $state<HTMLElement | null>(null);
	let field = $state<HTMLInputElement | null>(null);

	$effect.pre(() => {
		if (from) was = from;
	});

	function submit(event: SubmitEvent) {
		event.preventDefault();
		if (valid) ondo();
	}
</script>

<!--
	Something made in one go, beside what it was asked from: its name, with what does it beside it.
	Nothing is done until it is asked for (Enter, or the button); Escape, or anywhere else, leaves
	it as it was. While it is open the rest of the page waits, so that the keyboard goes only among
	what it has. Only a name is asked for yet: in osz it also lists what can be chosen (the bots of
	a group or a room), which comes with those.
-->
<Popover.Root
	open={from !== null}
	onOpenChange={(details) => {
		if (!details.open) onshut();
	}}
	modal
	lazyMount
	unmountOnExit
	initialFocusEl={() => field}
	finalFocusEl={() => (was?.isConnected ? was : null)}
	persistentElements={[() => from]}
	positioning={{ placement: 'bottom-start', gutter: 8, getAnchorRect: () => (was?.isConnected ? was.getBoundingClientRect() : null) }}
>
	<Portal>
		<Popover.Positioner>
			<Popover.Content class="chooser">
				<Popover.Arrow class="tip-arrow"><Popover.ArrowTip class="tip-arrow-tip" /></Popover.Arrow>
				<form class="chooser-form" onsubmit={submit}>
					<div class="chooser-head">
						<Popover.Title class="chooser-title">{title}</Popover.Title>
					</div>

					<div class="chooser-naming">
						<input
							bind:this={field}
							bind:value={name}
							class="chooser-field"
							aria-label={naming}
							aria-invalid={problem ? 'true' : undefined}
							aria-describedby="{id}-problem"
							placeholder={naming}
							maxlength={length}
							autocomplete="off"
						/>
						<button type="submit" class="chooser-make" disabled={!valid}>{action}</button>
					</div>
					<div class="fold" inert={!problem}>
						<p id="{id}-problem" class="chooser-problem" aria-live="polite">{problem ?? ''}</p>
					</div>
				</form>
			</Popover.Content>
		</Popover.Positioner>
	</Portal>
</Popover.Root>

<style>
	/* It is rendered at the end of the body, out of this component's reach: its styles are global. */
	:global {
		/*
		 * A card that grows out of what it was asked from. Only its opacity and transform move, so
		 * that opening and shutting stay on the compositor.
		 */
		.chooser {
			z-index: 40;
			width: 21rem;
			max-width: calc(100vw - 1.5rem);
			display: flex;
			flex-direction: column;
			padding: 0.75rem;
			border-radius: var(--radius);
			background-color: var(--color-card);
			box-shadow:
				inset 0 0 0 1px var(--color-line-strong),
				inset 0 1px 0 var(--sheen),
				0 28px 64px -24px rgb(0 0 0 / 0.55);
			outline: none;
			transform-origin: var(--transform-origin);
			/* Its arrow, to what it was asked from, of its own stuff (ui/look/tip.css). */
			--arrow-size: 0.5625rem;
			--arrow-background: var(--color-card);
			--tip-edge: var(--color-line-strong);
			animation: chooser-open 260ms var(--ease-fluid) both;

			&[data-state='closed'] {
				animation: chooser-shut 160ms cubic-bezier(0.4, 0, 1, 1) both;
				pointer-events: none;
			}
		}

		@keyframes chooser-open {
			from {
				opacity: 0;
				transform: translateY(-4px) scale(0.95);
			}
		}

		@keyframes chooser-shut {
			to {
				opacity: 0;
				transform: translateY(-2px) scale(0.97);
			}
		}

		@media (prefers-reduced-motion: reduce) {
			.chooser,
			.chooser[data-state='closed'] {
				animation-name: none;
			}
		}

		.chooser-form {
			display: flex;
			flex: 1;
			flex-direction: column;
			min-height: 0;
		}

		.chooser-head {
			display: flex;
			flex: none;
			padding: 0 0.125rem 0.5rem;
		}

		.chooser-title {
			min-width: 0;
			overflow: hidden;
			color: var(--color-muted);
			font-size: 0.6875rem;
			font-weight: 600;
			line-height: 1.25rem;
			text-overflow: ellipsis;
			white-space: nowrap;
		}

		/* The name, and beside it what makes it: one line, not one each. */
		.chooser-naming {
			display: flex;
			flex: none;
			gap: 0.375rem;
		}

		.chooser-field {
			flex: 1;
			min-width: 0;
			height: 2.25rem;
			padding-inline: 0.625rem;
			border-radius: max(var(--round-sm), calc(var(--radius) - 0.25rem));
			background-color: color-mix(in oklab, var(--color-ink) 5%, transparent);
			box-shadow: inset 0 0 0 1px var(--color-line);
			color: var(--color-ink);
			font: inherit;
			font-size: 0.875rem;
			font-weight: 500;
			outline: none;
			transition:
				box-shadow 200ms var(--ease-fluid),
				background-color 200ms var(--ease-fluid);

			&:focus {
				background-color: color-mix(in oklab, var(--color-ink) 7%, transparent);
				box-shadow: inset 0 0 0 1px var(--color-line-strong);
			}

			&[aria-invalid='true'] {
				box-shadow: inset 0 0 0 1px color-mix(in oklab, var(--color-problem) 60%, transparent);
			}

			&::placeholder {
				color: var(--color-muted);
				font-weight: 400;
			}
		}

		.chooser-make {
			flex: none;
			height: 2.25rem;
			padding-inline: 0.875rem;
			border-radius: max(var(--round-sm), calc(var(--radius) - 0.25rem));
			background-color: var(--color-ink);
			color: var(--color-page);
			font-size: 0.8125rem;
			font-weight: 600;
			cursor: pointer;
			outline-offset: 2px;
			transition:
				opacity 200ms var(--ease-fluid),
				transform 160ms var(--ease-fluid);

			&:active:not(:disabled) {
				transform: scale(0.96);
			}

			&:disabled {
				opacity: 0.3;
				cursor: default;
			}

			&:focus-visible {
				outline: 2px solid var(--color-ink);
			}
		}

		.chooser-problem {
			overflow: hidden;
			min-height: 0;
			padding: 0.375rem 0.125rem 0;
			color: var(--color-problem);
			font-size: 0.75rem;
			line-height: 1rem;
		}
	}
</style>
