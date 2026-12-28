<script lang="ts">
	import ArrowUp from '@lucide/svelte/icons/arrow-up';
	import X from '@lucide/svelte/icons/x';
	import { untrack } from 'svelte';
	import { crm } from '../crm/crm.svelte';
	import { pending, type Pend } from '../crm/pending.svelte';

	// Lo que cabe contestarle a un bot además de Sí o No: tocar una respuesta o escribir la propia.
	let { one, writing = true, offered = true, onsay, onclose }: { one: Pend; /** Si se ve el campo, o solo las respuestas a mano. */ writing?: boolean; /** Si se ven las respuestas a mano. */ offered?: boolean; onsay: (text: string) => void; /** Para dejar de escribir, donde el campo tapa otra cosa. */ onclose?: () => void } = $props();
	const more = $derived(pending.words(one).more.slice(0, 4));
	// La lista se rehace cada pocos segundos: solo cuenta que sea otro pendiente. Lo escrito se guarda con el suyo, y está ahí al volver a él.
	const id = $derived(one.id);
	let text = $state('');
	let focused = $state(false);
	$effect.pre(() => {
		const its = id;
		text = untrack(() => pending.draft(its));
	});
	$effect(() => {
		const now = text;
		untrack(() => pending.jot(id, now));
	});
	// Mientras se escribe, este no se mueve ni se va.
	$effect(() => {
		const on = writing && (focused || !!text.trim()) && id;
		untrack(() => pending.hold(on ? one : undefined));
	});
	$effect(() => () => pending.hold());
	function send(event: SubmitEvent) {
		event.preventDefault();
		if (text.trim()) onsay(text.trim());
	}
	// Se abre para escribir: el cursor ya está dentro.
	const ready = (node: HTMLInputElement) => node.focus({ preventScroll: true });
</script>

{#if offered && more.length}
	<div class="more" role="group" aria-label="Respuestas">
		{#each more as it (it)}<button type="button" onclick={() => onsay(it)}>{it}</button>{/each}
	</div>
{/if}
{#if writing}
	<form class={{ closes: onclose }} onsubmit={send}>
		{#if onclose}<button type="button" class="close" aria-label="Dejar de escribir" onclick={onclose}><X size={20} strokeWidth={2} /></button>{/if}
		<input {@attach ready} aria-label="Contestarle a {crm.nameOf(one.bot!)}" placeholder="Responder…" autocomplete="off" enterkeyhint="send" maxlength={4000} bind:value={text} onfocus={() => (focused = true)} onblur={() => (focused = false)} />
		<button type="submit" aria-label="Enviar" disabled={!text.trim()}><ArrowUp size={18} strokeWidth={2.25} /></button>
	</form>
{/if}

<style>
	.more {
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		gap: 0.5rem;

		& button {
			min-height: 2.75rem;
			padding: 0.5rem 1.125rem;
			border-radius: 1.375rem;
			background-color: color-mix(in oklab, var(--accent) 16%, var(--color-card));
			font-size: 1rem;
			font-weight: 500;
			line-height: 1.375rem;
			cursor: pointer;
			transition: background-color 160ms;

			&:hover {
				background-color: color-mix(in oklab, var(--accent) 26%, var(--color-card));
			}
			&:focus-visible {
				outline: 2px solid var(--color-ink);
				outline-offset: 2px;
			}
		}
	}
	form {
		position: relative;

		&.closes input {
			padding-left: 2.875rem;
		}

		& input {
			width: 100%;
			height: 3rem;
			padding-inline: 1.25rem 3.25rem;
			border: 1px solid var(--color-line);
			border-radius: 999px;
			background-color: var(--color-card);
			font-size: 1rem;
			caret-color: var(--accent);

			&::placeholder {
				color: var(--color-muted);
			}
			&:focus-visible {
				border-color: var(--accent);
				outline: 2px solid color-mix(in oklab, var(--accent) 35%, transparent);
				outline-offset: 0;
			}
		}
		& button {
			position: absolute;
			inset: 0.375rem 0.375rem auto auto;
			display: grid;
			place-items: center;
			width: 2.25rem;
			height: 2.25rem;
			border-radius: 50%;
			background-color: var(--accent);
			color: light-dark(#fff, var(--color-page));
			cursor: pointer;
			transition: opacity 160ms;

			&.close {
				inset: 0.375rem auto auto 0.375rem;
				background: none;
				color: var(--color-muted);
			}
			&:disabled {
				opacity: 0;
				cursor: default;
			}
		}
	}
</style>
