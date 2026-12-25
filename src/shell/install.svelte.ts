import art from '../../icon.svg?raw';
import { theme } from '@botzcore/ui/look';
import { paperNow } from '../ui/looks.svelte.ts';
import { route } from './route.svelte.ts';

// Plus como aplicación propia, con su icono y su ventana, que se abre directo en él. Quien lo muestra ya se deja instalar, pero
// entera: su ficha (el manifiesto) abre su inicio. Mientras Plus tiene la página pone la suya, y al irse devuelve la que había.

type Prompt = Event & { prompt(): Promise<{ outcome: 'accepted' | 'dismissed' }> };
const alone = matchMedia('(display-mode: standalone), (display-mode: window-controls-overlay)');
const inApp = () => alone.matches || (navigator as { standalone?: boolean }).standalone === true;

/** El icono en PNG, que es lo que piden los sistemas: `room` es cuánto ocupa el dibujo, y con fondo si lo van a recortar. */
async function icon(size: number, room: number, ground?: string): Promise<string> {
	const image = new Image();
	// Con medida: sin ella hay navegadores que no lo dibujan.
	image.src = `data:image/svg+xml,${encodeURIComponent(art.replace('<svg ', '<svg width="512" height="512" '))}`;
	await image.decode();
	const canvas = Object.assign(document.createElement('canvas'), { width: size, height: size });
	const pen = canvas.getContext('2d')!;
	if (ground) {
		pen.fillStyle = ground;
		pen.fillRect(0, 0, size, size);
	}
	const wide = size * room;
	pen.drawImage(image, (size - wide) / 2, (size - wide) / 2, wide, wide);
	return canvas.toDataURL('image/png');
}

class Install {
	#prompt = $state.raw<Prompt>();
	/** Si ya se está en una ventana de aplicación. */
	inside = $state(inApp());
	/** Si se instaló ahora, desde aquí. */
	done = $state(false);

	/** Si el navegador deja instalarlo con un botón. Si no, se hace desde su menú. */
	get ready(): boolean {
		return !!this.#prompt;
	}

	/** Cómo se hace a mano en este navegador. */
	get how(): string {
		const ua = navigator.userAgent;
		if (/iPhone|iPad|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)) return 'En Safari, toca Compartir y elige «Agregar a Inicio».';
		if (/Android/.test(ua)) return 'En Chrome, abre el menú ⋮ y elige «Agregar a la pantalla principal».';
		if (/Macintosh/.test(ua) && /Version\/.+Safari\//.test(ua)) return 'En Safari, abre Archivo y elige «Agregar al Dock».';
		if (/Firefox\//.test(ua)) return 'Firefox no instala aplicaciones: abre esta página en Chrome o Edge.';
		return 'En Chrome o Edge, usa el icono de instalar de la barra de direcciones, o búscalo en el menú.';
	}

	async ask(): Promise<void> {
		const prompt = this.#prompt;
		// Cada aviso del navegador vale una vez.
		this.#prompt = undefined;
		try {
			await prompt?.prompt();
		} catch {
			// Caducó: queda hacerlo a mano.
		}
	}

	/** Pone la ficha de Plus en la página. Deja la que había con lo que devuelve. */
	offer(name: string): () => void {
		let gone = false;
		let sheet = '';
		const links = new Map<HTMLLinkElement | HTMLMetaElement, string>();
		const put = (query: string, value: string) => {
			const one = document.querySelector<HTMLLinkElement | HTMLMetaElement>(query);
			if (!one) return;
			const key = one instanceof HTMLLinkElement ? 'href' : 'content';
			links.set(one, one.getAttribute(key) ?? '');
			one.setAttribute(key, value);
		};
		const asked = (event: Event) => {
			event.preventDefault();
			this.#prompt = event as Prompt;
		};
		const landed = () => ([this.done, this.#prompt] = [true, undefined]);
		const turned = () => (this.inside = inApp());
		void Promise.all([icon(192, 1), icon(512, 1), icon(512, 0.62, '#f2efe2'), icon(180, 0.72, '#f2efe2')])
			.then(([small, large, cut, apple]) => {
				if (gone) return;
				// Lo de antes de cambiar la ficha era para instalar a quien lo muestra.
				addEventListener('beforeinstallprompt', asked);
				const at = `${location.origin}${route.base}/`;
				// El teléfono pinta con él lo que rodea a la página, también la franja de los gestos: el papel, para que no se note.
				const paper = paperNow((theme.chosen() ?? (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light')) === 'dark');
				const said = {
					id: at,
					name,
					short_name: name,
					description: 'Tus ventas y tus clientes, con tus bots trabajando en ello.',
					lang: 'es',
					start_url: at,
					// Entrar en la cuenta queda fuera de su dirección, y ha de caber en la misma ventana.
					scope: `${location.origin}/`,
					display: 'standalone',
					launch_handler: { client_mode: 'focus-existing' },
					background_color: paper,
					theme_color: paper,
					icons: [
						{ src: small, sizes: '192x192', type: 'image/png' },
						{ src: large, sizes: '512x512', type: 'image/png' },
						{ src: cut, sizes: '512x512', type: 'image/png', purpose: 'maskable' }
					]
				};
				sheet = URL.createObjectURL(new Blob([JSON.stringify(said)], { type: 'application/manifest+json' }));
				put('link[rel="manifest"]', sheet);
				put('link[rel="apple-touch-icon"]', apple);
				put('meta[name="apple-mobile-web-app-title"]', name);
			})
			.catch(() => {});
		addEventListener('appinstalled', landed);
		alone.addEventListener('change', turned);
		return () => {
			gone = true;
			removeEventListener('beforeinstallprompt', asked);
			removeEventListener('appinstalled', landed);
			alone.removeEventListener('change', turned);
			for (const [one, was] of links) one.setAttribute(one instanceof HTMLLinkElement ? 'href' : 'content', was);
			if (sheet) URL.revokeObjectURL(sheet);
			this.#prompt = undefined;
		};
	}
}

export const install = new Install();
