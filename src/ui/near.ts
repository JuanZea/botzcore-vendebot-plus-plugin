import type { Attachment } from 'svelte/attachments';

/** Una pantalla y un poco más. En los chats, las siguientes tandas son cortas para que quepan entre dos gestos. */
export const firstPage = (rowHeight: number) => Math.ceil((window.innerHeight + 400) / rowHeight);

/**
 * Avisa cuando esto está a punto de verse, con más de una pantalla de margen si no se dice otro. Es como crecen las listas largas: se pinta lo que se
 * ve y poco más, y lo siguiente antes de llegar a ello, así que mil chats cuestan al abrir lo mismo que cuarenta.
 */
export const near =
	(callback: () => void, margin = 1200): Attachment<HTMLElement> =>
	(node) => {
		let watching: IntersectionObserver | undefined;
		// Preguntar por el estilo a mitad de dibujar obliga a recolocar la página entera: se espera a que esté.
		const soon = requestAnimationFrame(() => {
			let root = node.parentElement;
			while (root && !/auto|scroll/.test(getComputedStyle(root).overflowY)) root = root.parentElement;
			watching = new IntersectionObserver(([it]) => it.isIntersecting && callback(), { root, rootMargin: `${margin}px 0px` });
			watching.observe(node);
		});
		return () => (cancelAnimationFrame(soon), watching?.disconnect());
	};
