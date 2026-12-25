// De botzcore, tal cual (app/src/ui/chat/desktopClipboard.ts).
// As much text as the desktop takes at once (engine/computer/src/manual.rs).
const limit = 128 * 1024;

/**
 * One clipboard for this machine and the desktop, for as long as the person controls it. The desktop keeps what
 * was copied there with its format, so it is only handed a text that did not come from it.
 */
export function desktopClipboard(tell: (said: string) => void, write = (text: string) => navigator.clipboard.writeText(text)) {
	// The last text both sides had, and whether something else was copied on the desktop since.
	let shared: string | undefined;
	let newer = false;
	let waiting: string | undefined;

	let latest = 0;
	async function deliver(text: string) {
		const turn = ++latest;
		waiting = undefined;
		const written = await write(text).then(() => true, () => false);
		// Another copy or paste came first.
		if (turn !== latest) return;
		if (!written) {
			// Some browsers only allow it right after a click or a key.
			waiting = text;
			return;
		}
		shared = text;
		newer = false;
		tell('Copiado');
	}
	return {
		/** What was copied on the desktop, empty if it was not text. */
		copied(text: string) {
			newer = true;
			waiting = undefined;
			latest++;
			tell('');
			if (text) void deliver(text);
		},
		/** To be called on a click or a key, when the browser refused before. */
		retry() {
			if (waiting !== undefined) void deliver(waiting);
		},
		/** The text to hand to the desktop before it pastes. None if it already has it, null if it cannot take it. */
		fresh(pasted: string): string | undefined | null {
			// Windows line endings would paste twice as many lines. No app expects the other controls.
			const text = pasted.replace(/\r\n?/g, '\n').replace(/[\x00-\x08\x0b-\x1f\x7f]/g, '');
			const known = text === shared || newer && shared === undefined;
			shared = text;
			if (!text || known) return;
			if (new TextEncoder().encode(text).length > limit) {
				shared = undefined;
				tell('Texto demasiado largo');
				return null;
			}
			newer = false;
			waiting = undefined;
			latest++;
			tell('');
			return text;
		}
	};
}
