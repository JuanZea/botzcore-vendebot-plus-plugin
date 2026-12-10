import type { Body, Logged, Login } from '../../kit.ts';

// How the bodies of the person's machine are said to stand, as botzcore's own app has it (ui/providers/provided.ts
// there): only what the pieces brought here ask for.

/** The bodies of a machine, as the page knows them: as its engine said; `unasked`, where that engine could not be asked; nothing, while it is. */
export type Found = Body[] | 'unasked' | undefined;

/** What a harness is called. */
export const harnessName = { claude: 'Claude Code', codex: 'Codex', copilot: 'Copilot' } as const;

/** What a plan is called here, from what Claude Code calls it: «Max 20x», for `max_20x`. */
export const planName = (plan: string): string => plan.replace(/[_-]+/g, ' ').replace(/^./, (first) => first.toUpperCase());

/**
 * What the bodies' section asks of the machine on show, as botzcore's asks its engine (`Engine`, in its client): here
 * it is asked through Vendebot, by its kit. What is refused comes in words for the person already.
 */
export type Asked = {
	/** Starts the login of a body there, which its engine runs: where to sign in, and the code to type there where there is one. */
	login(body: string, keyed: boolean): Promise<{ given: Login } | { refused: string }>;
	/** Gives the login of a body under way the code its page showed: why not, where it was not taken. */
	paste(body: string, code: string): Promise<string | undefined>;
	/** Stops the login of a body under way: it ends not logged in. */
	unlogin(body: string): Promise<void>;
	/** Logs a body in with a key of its program's API, which that program keeps. */
	key(body: string, key: string): Promise<{ given: Body[] } | { refused: string }>;
	/** Logs a body out there. */
	logout(body: string): Promise<{ given: Body[] } | { refused: string }>;
	/** The last login of a body there to end, logged in or not: heard again as it changes. */
	readonly logged?: Logged;
};
