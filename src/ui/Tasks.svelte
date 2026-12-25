<script lang="ts">
	import { eased } from '@botzcore/ui/look';
	import { flip } from 'svelte/animate';
	import { slide } from 'svelte/transition';
	import { crm } from '../crm/crm.svelte';
	import { daysTo, due } from '../crm/said';
	import type { Task } from '../crm/types';
	import Tick from './Tick.svelte';

	// Las tareas de una venta, en su ficha: las hechas se quedan, al final. Las de la persona, todas juntas, están en Agenda.svelte.
	let { tasks }: { tasks: Task[] } = $props();
</script>

<ul>
	{#each tasks as task (task.id)}
		<li transition:slide={eased(220)} animate:flip={{ duration: 280, delay: 200 }}>
			<Tick checked={task.done} onchange={(done) => crm.finish(task.id, done)}>{task.text}</Tick>
			<span class={['when', { late: !task.done && daysTo(task.due) < 0 }]}>{task.done ? 'Hecha' : due(task.due)}</span>
		</li>
	{/each}
</ul>

<style>
	li {
		display: flex;
		align-items: flex-start;
		justify-content: space-between;
		gap: 0.75rem;
		padding-block: 0.5rem;
	}
	li + li {
		border-top: 1px solid var(--color-line);
	}
	.when {
		flex: none;
		padding-top: 0.1875rem;
		color: var(--color-muted);
		font-size: 0.8125rem;
	}
	.late {
		color: var(--color-problem);
	}
</style>
