// What a bot may be called. The engine says the same (engine/src/bots), and has the last word:
// here it is only so that what would be refused is not asked for.

/** How long a name may be, in letters. */
export const nameLength = 32;

/** A name as written, tidied: without the blank around it, and with one space where there were several. Nothing, when it is no name. */
export function named(written: string): string | null {
	const tidy = written.trim().replace(/\s+/g, ' ');
	return tidy && tidy.length <= nameLength ? tidy : null;
}

/** How long a bot's rules may be, in letters: as the engine has it (engine/src/bots). */
export const rulesLength = 20_000;
