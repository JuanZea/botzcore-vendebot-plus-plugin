import { SvelteMap } from 'svelte/reactivity';
import { stash, stashed, unstash } from './files';
import type { Kept } from './vault';

// Las fotos de perfil de los clientes, tal como salen en su canal. Van pequeñas y aparte de lo demás, en unas cuantas hojas: son muchas,
// cambian, y perder una no importa, porque se vuelve a sacar. La grande, cuando se puede sacar, se queda en este equipo. De quien no tiene foto no se guarda nada.

const sheets = 12;
const room = 15_800;
/** Cada cuánto se vuelve a mirar si la cambió. */
const fresh = 7 * 86_400_000;
type One = { s: string; at: number; /** Si se sacó con buena calidad: las de antes se vuelven a sacar. */ q?: 2 };
type Sheet = Record<string, One>;
const largeOf = (id: string) => `cara:${id}`;
const nameOf = (nth: number) => `crm-caras-${nth}`;
const sheetOf = (id: string) => [...id].reduce((sum, one) => (sum * 31 + one.charCodeAt(0)) >>> 0, 7) % sheets;

/** Cuadrada, y como mucho de ese lado. */
async function sized(photo: string, most: number): Promise<HTMLCanvasElement> {
	const picture = await createImageBitmap(await (await fetch(photo)).blob());
	const from = Math.min(picture.width, picture.height);
	const side = Math.min(most, from);
	const canvas = Object.assign(document.createElement('canvas'), { width: side, height: side });
	const brush = canvas.getContext('2d')!;
	brush.imageSmoothingQuality = 'high';
	brush.drawImage(picture, (picture.width - from) / 2, (picture.height - from) / 2, from, from, 0, 0, side, side);
	return canvas;
}

class Faces {
	#kept?: Kept;
	readonly #all = new SvelteMap<string, One>();
	/** Las grandes de este equipo, ya leídas. */
	readonly #large = new SvelteMap<string, string>();
	readonly #asked = new Set<string>();
	/** A quién se le miró ya y no se le vio, para no insistir. */
	readonly #tried = new Map<string, number>();

	begin(kept: Kept) {
		this.#kept = kept;
		void this.load();
	}
	/** Trae las guardadas: también las que sacó otro equipo. */
	async load() {
		await Promise.all(
			Array.from({ length: sheets }, async (_, nth) => {
				const raw = await this.#kept?.get(nameOf(nth)).catch(() => undefined);
				for (const [id, one] of Object.entries(JSON.parse(raw || '{}') as Sheet)) if (one.at > (this.#all.get(id)?.at ?? 0)) this.#all.set(id, one);
			})
		).catch(() => undefined);
	}
	/** Su foto. `size`, a qué tamaño se va a ver: la grande solo se busca donde se nota. */
	of(id: string, size = 0): string | undefined {
		const its = this.#all.get(id);
		if (!its || size < 30) return its?.s;
		if (!this.#asked.has(id)) {
			this.#asked.add(id);
			void stashed(largeOf(id)).then((file) => file && !this.#large.has(id) && this.#large.set(id, URL.createObjectURL(file)));
		}
		return this.#large.get(id) ?? its.s;
	}
	/** Si falta la grande en este equipo. */
	readonly #triedLarge = new Map<string, number>();
	async wantsLarge(id: string): Promise<boolean> {
		if (Date.now() - (this.#triedLarge.get(id) ?? 0) < fresh) return false;
		const had = (await stashed(largeOf(id))) as (Blob & { lastModified?: number }) | undefined;
		return !had || Date.now() - (had.lastModified ?? 0) > fresh;
	}
	async keepLarge(id: string, photo?: string) {
		this.#triedLarge.set(id, Date.now());
		if (!photo) return;
		const canvas = await sized(photo, 320).catch(() => undefined);
		const file = canvas && (await new Promise<Blob | null>((done) => canvas.toBlob(done, 'image/webp', 0.9)));
		if (!file) return;
		await stash(largeOf(id), new File([file], 'cara.webp', { type: file.type }));
		const was = this.#large.get(id);
		this.#large.set(id, URL.createObjectURL(file));
		if (was) URL.revokeObjectURL(was);
		// De la grande sale mejor también la pequeña, que es la que ven los demás equipos.
		await this.keep(id, photo);
	}
	/** Si toca mirarle la foto, sabiendo que en la lista se le ve una. */
	wants = (id: string) => Date.now() - Math.max(this.#all.get(id)?.q ? this.#all.get(id)!.at : 0, this.#tried.get(id) ?? 0) > fresh;
	async keep(id: string, photo?: string) {
		this.#tried.set(id, Date.now());
		if (!photo) return;
		const s = await sized(photo, 104).then((it) => it.toDataURL('image/webp', 0.82), () => '');
		if (!s) return;
		this.#all.set(id, { s, at: Date.now(), q: 2 });
		await this.#write(sheetOf(id));
	}
	/** Se quitó la foto, o ya no está ese contacto. */
	async drop(id: string) {
		this.#large.delete(id);
		void unstash(largeOf(id));
		if (this.#all.delete(id)) await this.#write(sheetOf(id));
	}
	async #write(nth: number) {
		// Si no caben todas, se quedan las más nuevas.
		const its = [...this.#all].filter(([id]) => sheetOf(id) === nth).sort(([, a], [, b]) => b.at - a.at);
		while (JSON.stringify(Object.fromEntries(its)).length > room) its.pop();
		await this.#kept?.put(nameOf(nth), JSON.stringify(Object.fromEntries(its))).catch(() => undefined);
	}
}
export const faces = new Faces();
