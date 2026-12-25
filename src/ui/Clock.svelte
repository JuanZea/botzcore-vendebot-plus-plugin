<script lang="ts">
	import { clock } from '../crm/gist';

	// Lo que lleva pasado desde un momento, a cada segundo.
	let { since }: { since: number } = $props();
	let now = $state(Date.now());
	$effect(() => {
		const beat = setInterval(() => (now = Date.now()), 1000);
		return () => clearInterval(beat);
	});
</script>

<span class="figures">{clock(Math.max(0, (now - since) / 1000))}</span>
