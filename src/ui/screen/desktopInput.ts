// De botzcore (app/src/ui/chat/desktopInput.ts). Cambia una cosa: en una pantalla táctil sale el teclado, para poder entrar con una cuenta.
import type { Channel as DesktopChannel } from '../../shell/heart.svelte.ts';
import type { desktopClipboard } from './desktopClipboard.ts';
import { counter, desktopKeys, isMac, mods } from './desktopKeys.ts';

// Install only while this viewer holds the lease. No global keyboard capture.
export function desktopInput(node: HTMLElement, { socket, width, height, release, clipboard, pasteOnly, fine, keys }: {
	socket: DesktopChannel; width: number; height: number; release: () => void;
	clipboard?: ReturnType<typeof desktopClipboard>; pasteOnly?: boolean;
	/** Whether the page takes the distance of the wheel, and not only its direction. */
	fine?: boolean;
	/** Whether it takes each key as it goes down and up, and clicks with their count and modifiers. */
	keys?: boolean;
}) {
	const events = new AbortController();
	const { signal } = events;
	let pointer: number | undefined;
	let button = 0;
	let clicks = 1;
	const count = counter();
	const mac = isMac();
	const board = keys ? desktopKeys(send, mac) : undefined;
	// Accents and the keyboards of other languages only compose in a field.
	const field = keys ? node.appendChild(document.createElement('textarea')) : undefined;
	if (field) {
		field.setAttribute('aria-hidden', 'true');
		field.tabIndex = -1;
		field.autocapitalize = 'off';
		field.spellcheck = false;
		field.style.cssText = 'position:absolute;left:0;top:0;width:1px;height:1px;padding:0;border:0;opacity:0;resize:none;pointer-events:none';
	}
	const focused = field ?? node;
	let move = 0;
	let wheel = 0;
	let turned = { x: 0, y: 0, dx: 0, dy: 0 };

	function send(event: object) {
		socket.send(JSON.stringify(event));
	}
	function point(event: MouseEvent) {
		const box = node.getBoundingClientRect();
		const pixel = (v: number, size: number) => Math.max(0, Math.min(size - 1, Math.floor(v * size)));
		return {
			x: pixel((event.clientX - box.left) / box.width, width),
			y: pixel((event.clientY - box.top) / box.height, height)
		};
	}
	function position(event: PointerEvent) {
		cancelAnimationFrame(move);
		send({ op: 'pointer', ...point(event), button, ...keys && { mods: mods(event), mac, clicks } });
	}
	node.addEventListener('pointerdown', event => {
		if (keys && (event.button === 3 || event.button === 4)) {
			event.preventDefault();
			return send({ op: event.button === 3 ? 'back' : 'forward' });
		}
		if (pointer !== undefined || event.button < 0 || event.button > 2) return;
		event.preventDefault();
		clipboard?.retry();
		focused.focus({ preventScroll: true });
		clicks = count(event.clientX, event.clientY, event.button);
		pointer = event.pointerId;
		node.setPointerCapture(pointer);
		button = event.button + 1;
		position(event);
	}, { signal });
	node.addEventListener('pointermove', event => {
		if (pointer !== undefined && pointer !== event.pointerId) return;
		cancelAnimationFrame(move);
		move = requestAnimationFrame(() => position(event));
	}, { signal });
	node.addEventListener('pointerup', event => {
		if (pointer !== event.pointerId) return;
		pointer = undefined;
		button = 0;
		position(event);
	}, { signal });
	node.addEventListener('lostpointercapture', event => {
		if (pointer === event.pointerId) release();
	}, { signal });
	node.addEventListener('contextmenu', event => event.preventDefault(), { signal });
	node.addEventListener('wheel', event => {
		event.preventDefault();
		// A touchpad or a smooth wheel sends many short movements. Join those of
		// one frame, and count whole notches where only the direction is told.
		const unit = event.deltaMode === 1 ? 33 : event.deltaMode === 2 ? height : 1;
		turned = { ...point(event), dx: turned.dx + event.deltaX * unit, dy: turned.dy + event.deltaY * unit };
		wheel ||= requestAnimationFrame(() => {
			wheel = 0;
			const { x, y, dx, dy } = turned;
			if (fine) {
				if (dx || dy) send({ op: 'wheel', x, y, dx, dy, up: dy < 0 });
				turned = { x, y, dx: 0, dy: 0 };
			} else {
				const notches = Math.trunc(dy / 100);
				if (notches) send({ op: 'wheel', x, y, up: notches < 0 });
				turned = { x, y, dx: 0, dy: dy % 100 };
			}
		});
	}, { signal, passive: false });
	// The browser only reveals the clipboard in the paste event that Ctrl+V sets off.
	// Without one, the desktop pastes what it already had.
	let paste: ReturnType<typeof setTimeout> | undefined;
	function pasted(text = '') {
		clearTimeout(paste);
		paste = undefined;
		if (pasteOnly) {
			if (text && new TextEncoder().encode(text).length < 64000) send({ op:'paste', text });
			return;
		}
		const fresh = clipboard?.fresh(text);
		if (fresh === null) return;
		send(fresh ? { op: 'paste', text: fresh } : { op: 'key', key: 'v', ctrl: true, alt: false, shift: false });
	}
	// It may land on the page's last selection instead of this element.
	document.addEventListener('paste', event => {
		if (document.activeElement !== focused) return;
		event.preventDefault();
		event.stopPropagation();
		if (paste !== undefined) pasted(event.clipboardData?.getData('text/plain'));
	}, { signal, capture: true });
	node.addEventListener('keydown', event => {
		event.stopPropagation();
		if ((clipboard || pasteOnly) && (event.ctrlKey || event.metaKey) && !event.altKey && event.key.toLowerCase() === 'v') {
			clearTimeout(paste);
			paste = setTimeout(pasted, 150);
			return;
		}
		if (event.key === 'Escape' && !event.shiftKey) {
			event.preventDefault();
			return release();
		}
		if (board) {
			clipboard?.retry();
			if (board.down(event)) event.preventDefault();
			return;
		}
		event.preventDefault();
		clipboard?.retry();
		if (['Control', 'Alt', 'Meta', 'Shift'].includes(event.key)) return;
		const shortcut = !event.getModifierState('AltGraph');
		send({ op: 'key', key: event.key, ctrl: shortcut && (event.ctrlKey || event.metaKey),
			alt: shortcut && event.altKey, shift: event.shiftKey && event.key !== 'Escape' });
	}, { signal });
	node.addEventListener('keyup', event => {
		event.stopPropagation();
		board?.up(event);
	}, { signal });
	if (field) {
		const composed = () => {
			board?.text(field.value);
			field.value = '';
		};
		field.addEventListener('compositionend', composed, { signal });
		field.addEventListener('input', event => { if (!(event as InputEvent).isComposing) composed(); }, { signal });
		field.addEventListener('blur', () => board?.lift(), { signal });
	}
	focused.focus({ preventScroll: true });
	const heartbeat = window.setInterval(() => socket.send('alive'), 3000);
	return {
		update(size: { width: number; height: number }) {
			width = size.width;
			height = size.height;
		},
		destroy() {
			board?.lift();
			events.abort();
			field?.remove();
			cancelAnimationFrame(move);
			cancelAnimationFrame(wheel);
			clearInterval(heartbeat);
			clearTimeout(paste);
		}
	};
}
