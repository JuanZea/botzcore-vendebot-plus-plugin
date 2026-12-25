// De botzcore, tal cual (app/src/ui/chat/desktopKeys.ts).
// A person's keyboard, for a page that is on another computer. Each press and
// each release is told, and what the keyboard composes goes as the text it is.
type Press = { op: 'key'; type: 'down' | 'up'; key: string; code: string; mods: number; mac: boolean; repeat?: boolean };
export type Typed = Press | { op: 'text'; text: string } | { op: 'reload' | 'back' | 'forward' };
type Key = Pick<KeyboardEvent, 'key' | 'code' | 'altKey' | 'ctrlKey' | 'metaKey' | 'shiftKey' | 'repeat' | 'isComposing'> & { getModifierState(name: string): boolean };

export const isMac = (nav: { userAgentData?: { platform?: string }; platform?: string } = navigator) => /^mac|^ip/i.test(nav.userAgentData?.platform || nav.platform || '');
export const mods = (event: Pick<MouseEvent, 'altKey' | 'ctrlKey' | 'metaKey' | 'shiftKey'>) =>
	(event.altKey ? 1 : 0) | (event.ctrlKey ? 2 : 0) | (event.metaKey ? 4 : 0) | (event.shiftKey ? 8 : 0);

export function desktopKeys(send: (typed: Typed) => void, mac = isMac()) {
	const held = new Map<string, Press>();
	let dead = false;
	return {
		/** False when the keyboard is still composing: the text comes after it. */
		down(event: Key): boolean {
			const { key, code } = event;
			// The key after an accent alone gives its text, not another press.
			if (event.isComposing || dead || ['Dead', 'Process', 'Unidentified'].includes(key) || !code) {
				if (key === 'Dead') dead = true;
				else if (!/^(Shift|Alt|Control|Meta)/.test(key)) dead = false;
				return false;
			}
			let modifiers = mods(event);
			// AltGr, and Option on a Mac, only choose which character it is.
			const character = [...key].length === 1;
			if (event.getModifierState('AltGraph') && character) modifiers &= ~3;
			else if (mac && character && event.altKey && !event.ctrlKey && !event.metaKey) modifiers &= ~1;
			const main = modifiers & (mac ? 4 : 2);
			if (!event.repeat) {
				if (code === 'F5' || main && !(modifiers & 9) && key.toLowerCase() === 'r') return send({ op: 'reload' }), true;
				const way = mac ? main && !(modifiers & 9) && { BracketLeft: 'back', BracketRight: 'forward' }[code]
					: modifiers === 1 && { ArrowLeft: 'back', ArrowRight: 'forward' }[code];
				if (way) return send({ op: way as 'back' | 'forward' }), true;
			}
			const press: Press = { op: 'key', type: 'down', key, code, mods: modifiers, mac };
			held.set(code, press);
			send(event.repeat ? { ...press, repeat: true } : press);
			return true;
		},
		up(event: Key) {
			const press = held.get(event.code);
			if (press) {
				held.delete(event.code);
				send({ ...press, type: 'up', mods: mods(event) });
			}
			// A Mac tells no release of the keys that were held with Command.
			if (mac && event.key === 'Meta') this.lift();
		},
		text(text: string) { if (text) send({ op: 'text', text }); },
		lift() {
			for (const press of held.values()) send({ ...press, type: 'up', mods: 0 });
			held.clear();
			dead = false;
		}
	};
}

/** How many presses in a row this one makes, as a double click does. */
export function counter() {
	let last = { x: 0, y: 0, button: -1, at: -Infinity, n: 0 };
	return (x: number, y: number, button: number, at = performance.now()) => {
		const n = last.button === button && at - last.at < 500 && Math.hypot(x - last.x, y - last.y) < 6 ? last.n % 3 + 1 : 1;
		last = { x, y, button, at, n };
		return n;
	};
}
