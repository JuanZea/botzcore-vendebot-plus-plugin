import type { Binned } from '../../kit.ts';

// What is done with a bot, as botzcore's own app has it (ui/bots/bots.svelte.ts there), from what Vendebot gives
// Plus (kit.ts): for the pieces of botzcore brought here (its dock and the window of a bot's settings), which ask
// for it in these words. Each rejects with why, in the person's words, where it was not done.
export type Bots = {
	rename: (bot: string, name: string) => Promise<void>;
	remove: (bot: string) => Promise<void>;
	look: (bot: string, look: string) => Promise<void>;
	rule: (bot: string, rules: string) => Promise<void>;
	/** What a bot has in the bin, as last told: none until that is known. */
	binned: (bot: string) => Binned[] | undefined;
	/** Asks what it has in the bin. */
	bin: (bot: string) => Promise<void>;
	restore: (bot: string, session: string) => Promise<void>;
	purge: (bot: string, session: string) => Promise<void>;
};
