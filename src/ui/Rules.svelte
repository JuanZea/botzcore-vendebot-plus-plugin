<script lang="ts">
	import { Button } from '@botzcore/ui';
	import Plus from '@lucide/svelte/icons/plus';
	import X from '@lucide/svelte/icons/x';
	import { tick, untrack } from 'svelte';

	// Las reglas de un bot, cada una en su línea: con Intro se pasa a otra, y al borrar una vacía se quita, como en cualquier
	// lista. Se guardan según se escriben.
	let { rules, onkeep }: { rules: string[]; onkeep: (rules: string[]) => void } = $props();

	let made = 0;
	let rows = $state(untrack(() => rules.map((text) => ({ id: made++, text }))));
	let list = $state<HTMLElement>();
	const keep = () => onkeep(rows.map((one) => one.text.trim()).filter(Boolean));

	async function focus(at: number) {
		await tick();
		list?.querySelectorAll('textarea')[at]?.focus();
	}
	function add(at: number, text = '') {
		rows.splice(at, 0, { id: made++, text });
		keep();
		void focus(at);
	}
	function remove(at: number) {
		rows.splice(at, 1);
		keep();
	}
	function onkeydown(event: KeyboardEvent & { currentTarget: HTMLTextAreaElement }, at: number) {
		if (event.key === 'Enter' && !event.isComposing) {
			event.preventDefault();
			const { selectionStart, value } = event.currentTarget;
			if (!value.trim()) return;
			rows[at].text = value.slice(0, selectionStart).trimEnd();
			add(at + 1, value.slice(selectionStart).trimStart());
		}
		if (event.key === 'Backspace' && !rows[at].text) {
			event.preventDefault();
			remove(at);
			void focus(Math.max(at - 1, 0));
		}
	}
</script>

<ol bind:this={list}>
	{#each rows as row, at (row.id)}
		<li>
			<textarea class="settings-input" rows="1" aria-label="Regla {at + 1}" placeholder="Una regla, como «No prometas fechas de entrega»" bind:value={row.text} oninput={keep} onkeydown={(event) => onkeydown(event, at)}></textarea>
			<button type="button" class="tool" aria-label="Quitar la regla {at + 1}" title="Quitar" onclick={() => remove(at)}><X size={15} strokeWidth={1.75} /></button>
		</li>
	{/each}
</ol>
<Button look="dashed" icon={Plus} label="Añadir una regla" onclick={() => add(rows.length)} />

<style>
	ol {
		display: grid;
		gap: 0.375rem;
		margin-bottom: 0.5rem;

		&:empty {
			display: none;
		}
	}
	li {
		display: flex;
		align-items: center;
		gap: 0.25rem;
	}
	textarea {
		flex: 1;
		min-width: 0;
		field-sizing: content;
		resize: none;
	}
</style>
