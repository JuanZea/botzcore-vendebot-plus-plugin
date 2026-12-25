<script lang="ts">
	import { botMention } from '@botzcore/ui';
	import type { Bot } from '../crm/types';
	import Face from './Face.svelte';
	import { plain } from './plain';

	// A quién nombrar: sale al escribir una @, con los bots que coinciden con lo que se lleva escrito, y pone al elegido.
	type Props = { bots: Bot[]; text: string; caret: number | null; put: (from: number, to: number, written: string, caret: number) => void };
	let { bots, text, caret, put }: Props = $props();

	const at = $derived(caret ?? text.length);
	const called = $derived(/(?:^|\s)@([\p{L}\d]{0,32})$/u.exec(text.slice(0, at)));
	const from = $derived(called ? at - called[1].length - 1 : -1);
	let shut = $state(-1);
	const found = $derived(called && shut !== from ? bots.filter((one) => plain(one.name).startsWith(plain(called[1]))) : []);
	let step = $state(0);
	const now = $derived(found[Math.min(step, found.length - 1)]);
	$effect(() => {
		void called?.[1];
		step = 0;
	});
	$effect(() => {
		if (!called) shut = -1;
	});

	function pick(bot: Bot) {
		const written = `${botMention(bot)} `;
		put(from, at, written, from + written.length);
	}
	/** Se queda con la tecla si la usa. */
	export function key(event: KeyboardEvent): boolean {
		if (!found.length || event.isComposing) return false;
		if (event.key === 'ArrowDown' || event.key === 'ArrowUp') step = (found.indexOf(now) + (event.key === 'ArrowDown' ? 1 : -1) + found.length) % found.length;
		else if ((event.key === 'Enter' && !event.shiftKey) || event.key === 'Tab') pick(now);
		else if (event.key === 'Escape') shut = from;
		else return false;
		event.preventDefault();
		event.stopPropagation();
		return true;
	}
</script>

{#if found.length}
	<ul class="floating menu-list" role="listbox" aria-label="Mencionar a">
		{#each found as bot (bot.id)}
			<!-- svelte-ignore a11y_click_events_have_key_events -->
			<li role="option" aria-selected={bot === now} class="menu-item" data-highlighted={bot === now ? '' : undefined} onpointerdown={(event) => event.preventDefault()} onclick={() => pick(bot)}>
				<Face who={bot.id} size={24} /><span class="cut"><strong>{bot.name}</strong> <span class="quiet">{bot.does}</span></span>
			</li>
		{/each}
	</ul>
{/if}

<style>
	ul {
		position: absolute;
		bottom: calc(100% - 0.25rem);
		left: 0.75rem;
		z-index: 3;
		width: min(20rem, calc(100% - 1.5rem));
		max-height: 14rem;
		overflow-y: auto;
	}
	li {
		display: flex;
		align-items: center;
		gap: 0.625rem;
		min-height: 2.5rem;
		cursor: pointer;

		&:hover {
			background-color: color-mix(in oklab, var(--color-ink) 5%, transparent);
		}
	}
	strong {
		font-weight: 600;
	}
</style>
