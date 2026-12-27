import type { Attachment } from 'svelte/attachments';

// El cristal líquido de lo que flota en el teléfono. El tinte, el desenfoque y el brillo del canto son de routes/phone.css y se
// ven en todas partes; esto añade que el borde doble lo que pasa por debajo, como una lente. Solo Chromium sabe hacerlo con lo de
// detrás de un elemento: en los demás (Safari y todo el iPhone) queda el cristal sin la lente.
const bends = /Chrom(e|ium)\//.test(navigator.userAgent) && CSS.supports('backdrop-filter', 'url(#a) blur(1px)');
/** Cuánto entra el borde que dobla, y cuánto desplaza como mucho, en píxeles. */
const depth = 15;
const shift = 22;
let made = 0;

/** Los ya calculados, por su medida: casi todos los botones miden lo mismo, y calcularlo es recorrerlo punto por punto. */
const maps = new Map<string, string>();
function mapOf(width: number, height: number, round: number): string {
	const key = `${width}x${height}x${round}`;
	const had = maps.get(key);
	if (had) return had;
	if (maps.size > 60) maps.clear();
	const now = drawn(width, height, round);
	maps.set(key, now);
	return now;
}

/** Hacia dónde desplaza cada punto: nada en el centro, y cada vez más hacia dentro cuanto más cerca del canto. */
function drawn(width: number, height: number, round: number): string {
	const canvas = document.createElement('canvas');
	canvas.width = width;
	canvas.height = height;
	const context = canvas.getContext('2d')!;
	const map = context.createImageData(width, height);
	const [halfX, halfY] = [width / 2, height / 2];
	for (let y = 0; y < height; y++)
		for (let x = 0; x < width; x++) {
			const [fromX, fromY] = [x + 0.5 - halfX, y + 0.5 - halfY];
			const [cornerX, cornerY] = [Math.abs(fromX) - (halfX - round), Math.abs(fromY) - (halfY - round)];
			const corner = cornerX > 0 && cornerY > 0;
			const away = corner ? Math.hypot(cornerX, cornerY) : Math.max(cornerX, cornerY);
			const near = Math.min(1, Math.max(0, 1 - (round - away) / depth));
			const much = 1 - Math.sqrt(1 - near * near);
			const outX = corner ? cornerX / away : cornerX > cornerY ? 1 : 0;
			const outY = corner ? cornerY / away : cornerX > cornerY ? 0 : 1;
			const at = (y * width + x) * 4;
			map.data[at] = 128 - Math.sign(fromX) * outX * much * 127;
			map.data[at + 1] = 128 - Math.sign(fromY) * outY * much * 127;
			map.data[at + 2] = 128;
			map.data[at + 3] = 255;
		}
	context.putImageData(map, 0, 0);
	return canvas.toDataURL();
}

export const lens: Attachment<HTMLElement> = (node) => {
	if (!bends) return;
	const id = `lente-${++made}`;
	const holder = document.createElement('div');
	holder.setAttribute('aria-hidden', 'true');
	holder.style.cssText = 'position:absolute;width:0;height:0;overflow:hidden';
	document.body.append(holder);
	let was = '';
	// Lo que flota se ve ya con su cristal; la lente se le pone cuando la página ha acabado de abrirse.
	let waiting = 0;
	const later = 'requestIdleCallback' in window ? (then: () => void) => requestIdleCallback(then, { timeout: 500 }) : (then: () => void) => window.setTimeout(then, 60);
	const stop = 'cancelIdleCallback' in window ? cancelIdleCallback : clearTimeout;
	const fit = new ResizeObserver(() => {
		stop(waiting);
		waiting = later(bend);
	});
	const bend = () => {
		const [width, height] = [node.offsetWidth, node.offsetHeight];
		if (!width || !height || was === `${width}x${height}`) return;
		was = `${width}x${height}`;
		// Otro nombre cada vez: el navegador recuerda el filtro por el suyo.
		const name = `${id}-${was}`;
		holder.innerHTML = `<svg width="0" height="0"><filter id="${name}" filterUnits="userSpaceOnUse" x="0" y="0" width="${width}" height="${height}" color-interpolation-filters="sRGB"><feImage href="${mapOf(width, height, Math.min(width, height) / 2)}" x="0" y="0" width="${width}" height="${height}" preserveAspectRatio="none" result="canto" /><feDisplacementMap in="SourceGraphic" in2="canto" scale="${shift * 2}" xChannelSelector="R" yChannelSelector="G" /></filter></svg>`;
		node.style.setProperty('--lens', `url(#${name})`);
	};
	fit.observe(node);
	return () => {
		stop(waiting);
		fit.disconnect();
		holder.remove();
	};
};
