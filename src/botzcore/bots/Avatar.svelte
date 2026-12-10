<script lang="ts">
	import { Avatar, seedOf, type Mood } from '@botzcore/ui';
	import { lookOf } from './look.ts';

	// A bot's face: the avatar of botzcore's interface (@botzcore/ui), with the look its person gave it.

	type Props = {
		/** Whose face it is. */
		bot: { id: string; look?: string | null };
		/** Its side, in pixels. */
		size?: number;
		mood?: Mood;
		/** Whether it holds still: a picture of the bot, not the bot. */
		still?: boolean;
	};

	let { bot, size = 24, mood = 'idle', still = false }: Props = $props();
</script>

<!-- Quiet: where it is only listed, it is not the one heard. -->
<Avatar avatar={lookOf(bot)} seed={seedOf(bot.id)} {size} {mood} {still} quiet />
