<script lang="ts">
	import Mark from '#lib/components/Mark.svelte';
	import Link from '#lib/components/Link.svelte';
	import Reach from '#lib/components/Reach.svelte';
	import Talks from '#lib/components/Talks.svelte';
	import { getSeeing } from '#lib/seen.svelte.ts';

	// Desde Pendientes se abre una conversación concreta con conversaciones/<bot>/<sesión>.
	let { path = '' }: { path?: string } = $props();
	const [, bot, session] = $derived(path.replace(/^\/+/, '').split('/'));
	const seeing = getSeeing();
</script>

{#if seeing.seen.standing !== 'open'}
	<div class="mx-auto max-w-6xl p-4 md:p-6"><Reach standing={seeing.seen.standing} /></div>
{:else if !seeing.seen.bots.length}
	<div class="mx-auto max-w-6xl p-4 md:p-6">
		<div class="cutout flex min-h-56 flex-col items-center justify-center gap-3 text-muted">
			<Mark class="pressed-mark size-20" />
			<p class="font-medium text-ink">Para conversar, primero crea un bot</p>
			<Link to="bots" class="btn btn-primary">Ir a Bots</Link>
		</div>
	</div>
{:else}
	<div class="h-full p-2 md:p-3 md:pt-0"><Talks initial={bot && session ? `${bot}/${session}` : undefined} /></div>
{/if}
