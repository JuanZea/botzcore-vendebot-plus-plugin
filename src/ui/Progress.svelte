<script lang="ts">
	import { Meter } from '@botzcore/ui';

	// Cuántas tareas van de las que hay.
	let { done, all }: { done: number; all: number } = $props();
</script>

<span class="progress"><span class="bar"><Meter value={done / Math.max(1, all)} label="Tareas hechas" toned={false} /></span><span class="figures">{done} de {all}</span></span>

<style>
	.progress {
		display: inline-flex;
		align-items: center;
		gap: 0.5rem;
		color: var(--color-muted);
		font-size: 0.8125rem;
		font-weight: 400;
		white-space: nowrap;
	}
	.bar {
		width: 4.5rem;
	}
</style>
