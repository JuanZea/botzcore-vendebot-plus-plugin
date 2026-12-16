import { getContext, setContext } from 'svelte';
import type { Go } from '#lib/go.ts';
import type { Placing } from '#lib/places.svelte.ts';

// El logo del negocio en que se está. botzcore solo sabe de un negocio su nombre, así que el logo lo guarda Plus entre
// lo suyo de la persona (lo que botzcore le guarda a cada plugin), uno por negocio: una imagen pequeña que la persona
// elige. Mientras no haya una, se ve la marca de Vendebot. Lo que cabe allí es poco: se guarda reducida.
const side = 96;
const most = 15_000;

export class Logo {
	/** La imagen, como dirección de datos, si hay una. */
	src = $state<string>();
	#go: Go;
	#placing: Placing;

	constructor(go: Go, placing: Placing) {
		this.#go = go;
		this.#placing = placing;
		$effect(() => {
			const place = this.#place;
			void go.logo
				.get(place)
				.then((kept) => place === this.#place && (this.src = kept?.startsWith('data:image/') ? kept : undefined))
				.catch(() => undefined);
		});
	}

	get #place(): string {
		return this.#placing.known?.here ?? 'personal';
	}

	/** Pone la que la persona eligió, reducida a lo que se ve. Rechaza con por qué, si no se pudo. */
	async set(file: File): Promise<void> {
		if (!file.type.startsWith('image/')) throw new Error('Eso no es una imagen.');
		const picture = await createImageBitmap(file).catch(() => {
			throw new Error('No se pudo leer esa imagen.');
		});
		const canvas = document.createElement('canvas');
		canvas.width = canvas.height = side;
		// Entera dentro del cuadro, sin recortarla ni deformarla.
		const scale = Math.min(side / picture.width, side / picture.height);
		const [wide, tall] = [picture.width * scale, picture.height * scale];
		canvas.getContext('2d')?.drawImage(picture, (side - wide) / 2, (side - tall) / 2, wide, tall);
		let kept = '';
		for (const quality of [0.9, 0.75, 0.6, 0.45]) {
			kept = canvas.toDataURL('image/webp', quality);
			if (kept.length <= most) break;
		}
		if (kept.length > most) throw new Error('Esa imagen no cabe ni reducida: prueba con una más sencilla.');
		await this.#go.logo.put(this.#place, kept);
		this.src = kept;
	}

	/** La quita: vuelve la marca de Vendebot. */
	async clear(): Promise<void> {
		await this.#go.logo.drop(this.#place);
		this.src = undefined;
	}
}

const key = Symbol('logo');
export const setLogo = (logo: Logo) => setContext(key, logo);
export const getLogo = () => getContext<Logo>(key);
