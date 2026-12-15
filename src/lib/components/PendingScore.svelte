<script lang="ts">
	import type { PendingRules } from '#lib/pending.ts';

	let { score, rules }: { score: number; rules: PendingRules } = $props();
	const mood = $derived(score >= rules.urgent ? 3 : score >= rules.high ? 2 : score >= rules.high / 2 ? 1 : 0);
	const level = $derived(['normal', 'normal', 'alta', 'urgente'][mood]);
	const description = $derived(`Prioridad ${level} · ${score} de 100`);
</script>

<span class="score" data-mood={mood} role="img" aria-label={description} title={description}>
	<svg width="25" height="25" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65"
		stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
		<circle cx="12" cy="12" r="10" fill="currentColor" fill-opacity=".09" />
		<g fill="currentColor" stroke="none">
			<circle cx="8.5" cy="10.5" r="1.15" />
			<circle cx="15.5" cy="10.5" r="1.15" />
		</g>
		{#if mood === 0}
			<path d="M8 14q4 4.8 8 0" />
		{:else if mood === 1}
			<path d="M8.8 15h6.4" />
		{:else if mood === 2}
			<path d="M7 8l2.5-1M17 8l-2.5-1M8.5 16q3.5-3.2 7 0" />
		{:else}
			<path d="M6.5 8Q9 8 10 6M17.5 8Q15 8 14 6M8 17q4-6 8 0Z" fill="currentColor" />
		{/if}
	</svg>
	{score}
</span>

<style>
	.score {
		display: inline-flex;
		align-items: center;
		flex: none;
		gap: 6px;
		color: var(--color-muted);
		font-weight: 600;
		font-variant-numeric: tabular-nums;
	}
	.score[data-mood="0"] { color: light-dark(#247356, #80d3ac); }
	.score[data-mood="2"] { color: light-dark(#915800, #efbc65); }
	.score[data-mood="3"] { color: light-dark(#ba3746, #ff929b); }
</style>
