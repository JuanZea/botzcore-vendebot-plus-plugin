import { SvelteMap } from 'svelte/reactivity';
import type { Kept } from './vault';

// Las fotos de perfil de los clientes, tal como salen en su canal. Van pequeñas y aparte de lo demás, en unas cuantas hojas: son muchas,
// cambian, y perder una no importa, porque se vuelve a sacar. De quien no tiene foto no se guarda nada.

const sheets = 12;
const room = 15_800;
/** Cada cuánto se vuelve a mirar si la cambió. */
const fresh = 7 * 86_400_000;
type Sheet = Record<string, { s: string; at: number }>;
const nameOf = (nth: number) => `crm-caras-${nth}`;
const sheetOf = (id: string) => [...id].reduce((sum, one) => (sum * 31 + one.charCodeAt(0)) >>> 0, 7) % sheets;

async function small(photo: string): Promise<string> {
	const picture = await createImageBitmap(await (await fetch(photo)).blob());
	const side = Math.min(80, picture.width, picture.height);
	const canvas = Object.assign(document.createElement('canvas'), { width: side, height: side });
	const from = Math.min(picture.width, picture.height);
	canvas.getContext('2d')!.drawImage(picture, (picture.width - from) / 2, (picture.height - from) / 2, from, from, 0, 0, side, side);
	return canvas.toDataURL('image/webp', 0.6);
}

class Faces {
	#kept?: Kept;
	readonly #all = new SvelteMap<string, { s: string; at: number }>();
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
	of = (id: string): string | undefined => this.#all.get(id)?.s;
	/** Si toca mirarle la foto, sabiendo que en la lista se le ve una. */
	wants = (id: string) => Date.now() - Math.max(this.#all.get(id)?.at ?? 0, this.#tried.get(id) ?? 0) > fresh;
	async keep(id: string, photo?: string) {
		this.#tried.set(id, Date.now());
		if (!photo) return;
		const s = await small(photo).catch(() => '');
		if (!s) return;
		this.#all.set(id, { s, at: Date.now() });
		await this.#write(sheetOf(id));
	}
	/** Se quitó la foto, o ya no está ese contacto. */
	async drop(id: string) {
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
