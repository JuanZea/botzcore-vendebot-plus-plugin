import type { Attachment } from 'svelte/attachments';

// Los dibujitos del fondo son miles de trazos. Como dibujo vectorial, el navegador los volvía a pintar enteros cada vez que el chat cambiaba de
// tamaño o de capa (un cuarto de segundo parado en un equipo bueno), y como máscara costaban además en cada imagen mientras algo se movía encima.
// Aquí se dibujan una vez, ya de su color, y desde entonces son una imagen que se repite.
const side = 560;
const ready = new Map<string, string>();
const making = new Map<string, Promise<string>>();

async function draw(svg: string, color: string, dpi: number) {
	const image = new Image();
	image.src = svg;
	await image.decode();
	const canvas = document.createElement('canvas');
	canvas.width = canvas.height = Math.round(side * dpi);
	const ctx = canvas.getContext('2d')!;
	ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
	ctx.globalCompositeOperation = 'source-in';
	ctx.fillStyle = color;
	ctx.fillRect(0, 0, canvas.width, canvas.height);
	const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done));
	canvas.width = canvas.height = 0;
	if (!blob) throw new Error('No se pudo dibujar el fondo');
	return URL.createObjectURL(blob);
}

/** El fondo de un chat. Qué dibujitos lleva y de qué color lo dicen los estilos (`--drawing` y `--doodle`): si cambia la temática, se rehace. */
export const paper: Attachment<HTMLElement> = (wall) => {
	let turn = 0;
	const look = () => {
		const mine = ++turn;
		const svg = getComputedStyle(wall).getPropertyValue('--drawing').trim().replace(/^url\(\s*["']?|["']?\s*\)$/g, '');
		const { color } = getComputedStyle(wall, '::before');
		if (!svg) return;
		const dpi = Math.min(2, Math.max(1, devicePixelRatio || 1));
		const key = `${dpi} ${color} ${svg}`;
		const put = (url: string) => mine === turn && wall.style.setProperty('--paper', `url("${url}")`);
		const had = ready.get(key);
		if (had) return void put(had);
		let its = making.get(key);
		if (!its) making.set(key, (its = draw(svg, color, dpi)));
		// Sin fondo se lee igual: si no se puede dibujar, se queda el color liso.
		its.then((url) => (ready.set(key, url), put(url))).catch(() => making.delete(key));
	};
	look();
	const themed = new MutationObserver(look);
	themed.observe(document.documentElement, { attributes: true, attributeFilter: ['data-look', 'data-theme', 'class', 'style'] });
	const dark = matchMedia('(prefers-color-scheme: dark)');
	dark.addEventListener('change', look);
	return () => {
		turn++;
		themed.disconnect();
		dark.removeEventListener('change', look);
	};
};
