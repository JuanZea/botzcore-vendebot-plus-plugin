<script lang="ts">
	import { Tabs } from '@ark-ui/svelte/tabs';
	import IdCard from '@lucide/svelte/icons/id-card';
	import Smile from '@lucide/svelte/icons/smile';
	import ScrollText from '@lucide/svelte/icons/scroll-text';
	import MessagesSquare from '@lucide/svelte/icons/messages-square';
	import KeyRound from '@lucide/svelte/icons/key-round';
	import type { Bot } from '../../kit.ts';
	import { SettingsDialog as Shell } from '@botzcore/ui';
	import Avatar from './Avatar.svelte';
	import ConversationSection from './ConversationSection.svelte';
	import type { Bots } from './bots.ts';
	import LookSection from './LookSection.svelte';
	import ProfileSection from './ProfileSection.svelte';
	import RulesSection from './RulesSection.svelte';
	import SecretsSection from '../vault/SecretsSection.svelte';

	// What one bot is and knows, apart from the settings of botzcore: it is the bot's own, reached from the bot, and
	// shaped like them (osz's BotSettings). Of its sections there, those are here that there is something behind:
	// the rest come as what they show does.

	type Props = {
		/** The bot on show, whose these are. */
		bot: Bot;
		/** What is done with a bot. */
		bots: Bots;
		open?: boolean;
		/** Whether whoever is on the page may change it, and remove it (engine/able.ts): what they may not is shown and not offered. */
		edits?: boolean;
		removes?: boolean;
	};

	let { bot, bots, open = $bindable(false), edits = true, removes = true }: Props = $props();

	type Part = 'bot' | 'look' | 'prompt' | 'secrets' | 'talk';
	const first = 'bot' as Part;

	const sections = {
		bot: { name: 'Perfil', icon: IdCard },
		look: { name: 'Aspecto', icon: Smile },
		prompt: { name: 'Reglas', icon: ScrollText },
		secrets: { name: 'Secretos', icon: KeyRound },
		talk: { name: 'Papelera', icon: MessagesSquare }
	} satisfies Record<Part, unknown>;
</script>

<Shell {open} {first} {sections} onclose={() => (open = false)}>
	<!-- Whose it is: its face, and its name. -->
	{#snippet title()}
		<Avatar {bot} size={22} /><span class="bot-settings-name">{bot.name}</span>
	{/snippet}

	{#snippet list(tab)}
		{@render tab('bot')}
		{@render tab('look')}
		{@render tab('prompt')}
		{@render tab('secrets')}
		{@render tab('talk')}
	{/snippet}

	{#snippet panes()}
		{#if !edits}<p class="bot-settings-kept">En este entorno puedes ver este bot, pero no cambiarlo.</p>{/if}
		<!-- Made anew for each bot: each keeps what it was opened with as its own. -->
		<Tabs.Content value="bot" class="settings-pane">
			{#key bot.id}
				<ProfileSection {bot} {edits} {removes} onrename={bots.rename} onremove={bots.remove} onremoved={() => (open = false)} />
			{/key}
		</Tabs.Content>
		<Tabs.Content value="look" class="settings-pane">
			{#key bot.id}
				<div inert={!edits}><LookSection {bot} onkeep={bots.look} /></div>
			{/key}
		</Tabs.Content>
		<Tabs.Content value="prompt" class="settings-pane">
			{#key bot.id}
				<div inert={!edits}><RulesSection {bot} onkeep={bots.rule} /></div>
			{/key}
		</Tabs.Content>
		<Tabs.Content value="secrets" class="settings-pane">
			{#if open}{#key bot.id}<SecretsSection {bot} {edits} />{/key}{/if}
		</Tabs.Content>
		<Tabs.Content value="talk" class="settings-pane">
			{#key bot.id}
				<ConversationSection {bot} binned={bots.binned(bot.id)} onlook={bots.bin} onrestore={bots.restore} onpurge={bots.purge} />
			{/key}
		</Tabs.Content>
	{/snippet}
</Shell>

<style>
	:global {
		.bot-settings-kept {
			padding: 0.75rem 1.25rem 0;
			color: var(--color-muted);
			font-size: 0.8125rem;
		}

		.bot-settings-name {
			min-width: 0;
			overflow: hidden;
			text-overflow: ellipsis;
			white-space: nowrap;
		}

		/* What is done with what a section holds, at its end (osz's Shell). */
		.settings-actions {
			display: flex;
			align-items: center;
			justify-content: flex-end;
			gap: 0.5rem;
			margin-top: 0.75rem;
		}
	}
</style>
