<script lang="ts">
	import { at } from '../shell/route.svelte';
	import { Button } from '@botzcore/ui';
	import { eased } from '@botzcore/ui/look';
	import { fly } from 'svelte/transition';
	import { page } from '$app/state';
	import { shell } from './shell.svelte';
	import { crm } from '../crm/crm.svelte';
	import { grace, pending } from '../crm/pending.svelte';
	import Face from './Face.svelte';

	// Lo último que se hizo, un momento, con cómo deshacerlo. No se va mientras se apunta o se llega a ello.
	let held = $state(false);
	$effect(() => {
		if (!crm.last || held) return;
		const gone = setTimeout(() => (crm.last = undefined), 7000);
		return () => clearTimeout(gone);
	});
</script>

<div class={['place', { above: ['/conversaciones', '/equipo'].includes(page.url.pathname), low: page.url.pathname === '/pendientes' }]} role="status">
	{#if pending.going}
		{#key pending.going}
			<div class="floating undo going" style:--grace="{grace}ms" in:fly={{ y: 12, ...eased(220) }}>
				{#if pending.going.pend.bot}<Face who={pending.going.pend.bot} size={24} />{/if}<span class="cut">{pending.going.said}</span>
				<Button size="small" label="Deshacer" onclick={() => pending.undo()} />
			</div>
		{/key}
	{:else if shell.told && !crm.last}
		<div class={['floating undo', { only: !shell.telling }]} transition:fly={{ y: 12, ...eased(220) }}><span>{shell.told}</span>{#if shell.telling}<Button size="small" label={shell.telling.label} href={at(shell.telling.href)} onclick={() => (shell.told = '')} />{/if}</div>
	{/if}
	{#if crm.last && !pending.going}
		<!-- svelte-ignore a11y_no_static_element_interactions -->
		<div class="floating undo" transition:fly={{ y: 12, ...eased(220) }} onpointerenter={() => (held = true)} onpointerleave={() => (held = false)} onfocusin={() => (held = true)} onfocusout={() => (held = false)}>
			<span>{crm.last.said}</span>
			<Button size="small" label="Deshacer" onclick={() => ((held = false), crm.undo())} />
		</div>
	{/if}
</div>

<style>
	/* Lo que queda para que el bot se entere. */
	.going {
		position: relative;
		overflow: hidden;

		&::after {
			content: '';
			position: absolute;
			inset: auto 0 0;
			height: 0.1875rem;
			background-color: var(--accent);
			transform-origin: left;
			animation: spent var(--grace) linear forwards;
		}
	}
	@keyframes spent {
		to {
			transform: scaleX(0);
		}
	}
	.place {
		position: fixed;
		inset: auto 0 max(1rem, env(safe-area-inset-bottom));
		z-index: 45;
		display: grid;
		place-items: center;
		padding-inline: 1rem;
		pointer-events: none;
	}
	/* En un chat, arriba, bajo su cabecera: abajo están lo último que se dijo y donde se escribe. */
	.above {
		inset: calc(env(safe-area-inset-top) + 7rem) 0 auto;
	}
	@media (width < 48rem) {
		.place {
			bottom: var(--plus-foot);
		}
		.above {
			inset: var(--plus-top) 0 auto;
		}
	}
	/* En un celular muy bajo no queda hueco bajo los botones de la tarjeta: sale arriba, sobre el título. */
	@media (width < 48rem) and (height < 44rem) {
		.low {
			inset: calc(env(safe-area-inset-top) + 0.375rem) 0 auto;
		}
	}
	.undo {
		display: flex;
		align-items: center;
		gap: 0.75rem;
		max-width: 100%;
		padding: 0.25rem 0.25rem 0.25rem 0.875rem;
		border-radius: var(--radius);
		font-size: 0.875rem;
		pointer-events: auto;

		&.only {
			padding: 0.5rem 0.875rem;
		}
	}
</style>
