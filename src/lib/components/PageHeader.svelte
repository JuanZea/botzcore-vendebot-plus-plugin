<script lang="ts">
	import type { Snippet } from 'svelte';

	let { title, description, actions }: { title: string; description?: string; actions?: Snippet } = $props();
</script>

<div class="flex flex-wrap items-end justify-between gap-3">
	<div class="min-w-0 wrap-anywhere">
		<h2 class="text-xl font-semibold tracking-tight">{title}</h2>
		{#if description}<p class="mt-0.5 text-muted">{description}</p>{/if}
	</div>
	{#if actions}<div class="flex min-w-0 flex-wrap items-center gap-2">{@render actions()}</div>{/if}
</div>
