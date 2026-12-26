<script lang="ts">
	import { Button, TextInput } from '@botzcore/ui';
	import Plus from '@lucide/svelte/icons/plus';

	let { onadd }: { onadd: (text: string, due: number) => void } = $props();
	const iso = (at: Date) => `${at.getFullYear()}-${String(at.getMonth() + 1).padStart(2, '0')}-${String(at.getDate()).padStart(2, '0')}`;
	let text = $state('');
	let day = $state(iso(new Date()));

	function add(event: SubmitEvent) {
		event.preventDefault();
		if (!text.trim() || !day) return;
		onadd(text.trim(), new Date(`${day}T17:00`).getTime());
		text = '';
	}
</script>

<form onsubmit={add}>
	<TextInput label="Tarea nueva" inline size="small" placeholder="Añadir una tarea…" maxlength={140} bind:value={text} />
	{#if text.trim()}
		<input class="settings-input small when" type="date" aria-label="Para cuándo" bind:value={day} />
		<Button type="submit" size="small" look="bordered" icon={Plus} aria-label="Añadir la tarea" />
	{/if}
</form>

<style>
	form {
		display: flex;
		gap: 0.375rem;
		margin-top: 0.375rem;
	}
	form > :global(input:first-child) {
		flex: 1;
	}
	.when {
		width: 8.5rem;
	}
</style>
