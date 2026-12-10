<script lang="ts">
	import type { Bot } from '../../kit.ts';
	import RulesEditor from '../settings/RulesEditor.svelte';

	// A bot's own rules: the ones it follows, which the person writes for it (osz's PromptSection).

	type Props = {
		bot: Bot;
		/** Keeps them. Rejects with why, in the person's words, when it could not. */
		onkeep: (bot: string, rules: string) => Promise<void>;
	};

	let { bot, onkeep }: Props = $props();
</script>

<section>
	<p class="settings-description">Las reglas que sigue el bot, una por línea. Se aplican desde el siguiente mensaje.</p>

	<!-- Its rules are one to a line. -->
	<RulesEditor rules={(bot.rules ?? '').split('\n')} save={(rules) => onkeep(bot.id, rules.join('\n'))} />
</section>
