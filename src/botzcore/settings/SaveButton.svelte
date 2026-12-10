<script lang="ts">
	import Check from '@lucide/svelte/icons/check';
	import LoaderCircle from '@lucide/svelte/icons/loader-circle';

	type Props = {
		/** Resting, at work, or just done. */
		phase: 'idle' | 'busy' | 'done';
		disabled?: boolean;
		/** What it says at rest, where saving goes by another name. */
		label?: string;
		/** Whether it is the one thing its form is for, and stands out as that; one of several at the end of a row does not. */
		primary?: boolean;
		/** What it does when pressed, where it does not send a form. */
		onclick?: () => void;
	};

	let { phase, disabled = false, label = 'Guardar', primary = true, onclick }: Props = $props();
</script>

<!-- Its three faces share the button, which keeps its width as one gives way to another. -->
<button
	type={onclick ? 'button' : 'submit'}
	class="settings-button"
	class:primary
	data-phase={phase}
	disabled={disabled || phase !== 'idle'}
	aria-busy={phase === 'busy'}
	{onclick}
>
	<span class="face label">{label}</span>
	<span class="face spinner"><LoaderCircle size={16} strokeWidth={2} /></span>
	<span class="face check"><Check size={16} strokeWidth={2.25} /></span>
</button>

<style>
	.face {
		grid-area: 1 / 1;
		transition:
			opacity 180ms var(--ease-fluid),
			transform 280ms var(--ease-fluid);
	}

	.spinner,
	.check,
	[data-phase='busy'] > .label,
	[data-phase='done'] > .label {
		opacity: 0;
		transform: scale(0.6);
	}

	[data-phase='busy'] > .spinner,
	[data-phase='done'] > .check {
		opacity: 1;
		transform: none;
	}

	[data-phase='busy'] > .spinner :global(svg) {
		animation: spin 700ms linear infinite;
	}

	@keyframes spin {
		to {
			transform: rotate(360deg);
		}
	}
</style>
