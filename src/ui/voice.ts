import type { Attachment } from 'svelte/attachments';
import { call } from './call.svelte';

/** La voz de la llamada en `--voice`, de 0 a 1, para lo que se mueva con ella: se escribe en cada imagen, sin pasar por la página. */
export const pulse: Attachment<HTMLElement> = (node) => {
	let [frame, now] = [0, 0];
	const beat = () => {
		frame = requestAnimationFrame(beat);
		// La voz del navegador avisa en cada palabra: entre una y otra, baja sola.
		if (call.speaking) call.level *= 0.95;
		const to = call.room && call.phase === 'live' ? call.level : 0;
		if (Math.abs(to - now) < 0.004) return;
		now += (to - now) * 0.22;
		node.style.setProperty('--voice', now.toFixed(3));
	};
	frame = requestAnimationFrame(beat);
	return () => cancelAnimationFrame(frame);
};
