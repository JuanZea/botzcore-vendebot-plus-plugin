import type { Attachment } from 'svelte/attachments';

/**
 * Deslizar algo con el dedo hacia la derecha para hacer lo suyo, como se responde a un mensaje en WhatsApp: acompaña al dedo, se
 * resiste al pasar del punto en que ya cuenta, y vuelve a su sitio al soltarlo. En vertical manda la página.
 */
export function swipe(done: (() => void) | undefined): Attachment<HTMLElement> {
	return (node) => {
		if (!done) return;
		const far = 56;
		let from: { x: number; y: number } | undefined;
		let gone = 0;
		const rest = () => {
			from = undefined;
			gone = 0;
			node.style.transition = 'transform 220ms var(--ease-fluid)';
			node.style.transform = '';
			node.style.removeProperty('--swiped');
		};
		const down = (event: PointerEvent) => {
			if (event.pointerType === 'mouse' || !event.isPrimary) return;
			from = { x: event.clientX, y: event.clientY };
			node.style.transition = '';
		};
		const move = (event: PointerEvent) => {
			if (!from) return;
			const x = event.clientX - from.x;
			if (!gone && Math.abs(event.clientY - from.y) > Math.max(8, x)) return rest();
			if (x < 8) return;
			gone = x;
			node.style.transform = `translateX(${x < far ? x : far + (x - far) * 0.15}px)`;
			node.style.setProperty('--swiped', String(Math.min(1, x / far)));
		};
		const up = () => {
			const enough = gone >= far;
			if (from) rest();
			if (enough) done();
		};
		node.style.touchAction = 'pan-y';
		node.addEventListener('pointerdown', down);
		node.addEventListener('pointermove', move);
		node.addEventListener('pointerup', up);
		node.addEventListener('pointercancel', rest);
		return () => {
			node.removeEventListener('pointerdown', down);
			node.removeEventListener('pointermove', move);
			node.removeEventListener('pointerup', up);
			node.removeEventListener('pointercancel', rest);
		};
	};
}
