import type { Attachment } from 'svelte/attachments';

/**
 * Hace que lo que lleva un recuadro quepa en él. Se mide, y mientras no quepa sube de nivel (`data-fit`): cada uno aprieta un poco más, y sus
 * estilos dicen cómo. Si ni así, se puede subir con el dedo (`long`), y se nota que sigue mientras quede algo debajo (`more`).
 */
export const fit =
	(levels = 0): Attachment<HTMLElement> =>
	(box) => {
		const over = () => box.scrollHeight > box.clientHeight + 1;
		const below = () => box.classList.toggle('more', box.scrollHeight - box.clientHeight - box.scrollTop > 6);
		const look = () => {
			if (!box.clientHeight) return;
			let level = 0;
			box.dataset.fit = '0';
			while (over() && level < levels) box.dataset.fit = String(++level);
			box.classList.toggle('long', over());
			below();
		};
		const seen = new ResizeObserver(look);
		seen.observe(box);
		for (const one of box.children) seen.observe(one);
		box.addEventListener('scroll', below, { passive: true });
		// Con la letra de verdad las palabras miden otra cosa.
		void document.fonts?.ready.then(() => box.isConnected && look());
		return () => (seen.disconnect(), box.removeEventListener('scroll', below));
	};
