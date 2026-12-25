// CRM: lo que se lee de la página mientras un bot vuela. Leer después de haber escrito obliga al navegador a volver a calcularla
// entera en mitad de una imagen, y en un teléfono lento eso es media imagen: aquí se lee una vez y se recuerda.

/** El tamaño de la ventana, sin preguntárselo a la página. */
export const view = { wide: innerWidth, tall: innerHeight, /** La parte que se ve: con el teclado abierto, menos. */ seen: seen() };
function seen() {
	const it = window.visualViewport;
	return { left: it?.offsetLeft ?? 0, top: it?.offsetTop ?? 0, width: it?.width ?? innerWidth, height: it?.height ?? innerHeight };
}
const look = () => Object.assign(view, { wide: innerWidth, tall: innerHeight, seen: seen() });
addEventListener('resize', look);
window.visualViewport?.addEventListener('resize', look);
window.visualViewport?.addEventListener('scroll', look);

/** Dónde está algo que mientras tanto casi no se mueve: se vuelve a mirar cada pocas imágenes. */
export function glance(node: Element, every = 120) {
	let box: DOMRect | undefined;
	let at = -Infinity;
	return {
		get() {
			const now = performance.now();
			if (!box || now - at > every) [box, at] = [node.getBoundingClientRect(), now];
			return box;
		},
		drop: () => void (box = undefined)
	};
}

/**
 * Las caras las anima GSAP, que para girar o estirar cada pieza le pregunta cuánto mide, en cada gesto y varias veces. Su contorno
 * apenas cambia: durante el vuelo contesta lo que ya se midió. Devuelve cómo dejarlo como estaba.
 */
export function steady(figure: Element) {
	const parts = [...figure.querySelectorAll<SVGGraphicsElement>('svg, svg *')].filter((one) => 'getBBox' in one);
	for (const one of parts) {
		let box: DOMRect | undefined;
		one.getBBox = () => (box ??= SVGGraphicsElement.prototype.getBBox.call(one));
	}
	return () => {
		for (const one of parts) delete (one as Partial<SVGGraphicsElement>).getBBox;
	};
}
