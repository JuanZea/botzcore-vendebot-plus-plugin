<script lang="ts">
	// Cuántas tareas van de las que hay.
	let { done, all }: { done: number; all: number } = $props();
</script>

<span class="progress"><span class="bar" aria-hidden="true"><i style:width="{(done / Math.max(1, all)) * 100}%"></i></span><span class="figures">{done} de {all}</span></span>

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
		height: 0.375rem;
		overflow: hidden;
		border-radius: 999px;
		background-color: color-mix(in oklab, var(--color-ink) 10%, transparent);
	}
	i {
		display: block;
		height: 100%;
		border-radius: inherit;
		background-color: var(--accent);
		transition: width 420ms var(--ease-fluid);
	}
</style>
