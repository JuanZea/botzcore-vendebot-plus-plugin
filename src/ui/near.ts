import type { Attachment } from 'svelte/attachments';

/**
 * Avisa cuando esto está a punto de verse, con más de una pantalla de margen. Es como crecen las listas largas: se pinta lo que se
 * ve y poco más, y lo siguiente antes de llegar a ello, así que mil chats cuestan al abrir lo mismo que cuarenta.
 */
export const near =
	(callback: () => void): Attachment<HTMLElement> =>
	(node) => {
		let watching: IntersectionObserver | undefined;
		// Preguntar por el estilo a mitad de dibujar obliga a recolocar la página entera: se espera a que esté.
		const soon = requestAnimationFrame(() => {
			let root = node.parentElement;
			while (root && !/auto|scroll/.test(getComputedStyle(root).overflowY)) root = root.parentElement;
			watching = new IntersectionObserver(([it]) => it.isIntersecting && callback(), { root, rootMargin: '1200px 0px' });
			watching.observe(node);
		});
		return () => (cancelAnimationFrame(soon), watching?.disconnect());
	};
