<script lang="ts">
	import { Avatar, type Mood } from '@botzcore/ui';
	import { faceOf } from '#lib/seen.svelte.ts';
	import type { Bot } from '../../kit.ts';

	// La cara de un bot, la de botzcore (@botzcore/ui): la misma aquí que allá. Callada donde solo se lista.
	let { bot, size = 28, mood = 'idle', quiet = true, still = false }: { bot: Pick<Bot, 'id' | 'look'>; size?: number; mood?: Mood; quiet?: boolean; still?: boolean } = $props();
	const face = $derived(faceOf(bot));
</script>

<Avatar avatar={face.avatar} seed={face.seed} {size} {mood} {quiet} {still} />
