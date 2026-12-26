import { pause } from './pace';

// Dónde se guarda lo del CRM: en el motor de la persona, con lo que botzcore le da a cada plugin (`kept`), así que está en todos
// sus equipos y no en un navegador. Cada cosa guardada tiene un tope de 16.000 letras y hay hasta cien, de modo que va
// comprimido y en trozos. Se escribe siempre en el juego de trozos que no está en uso y al final se dice cuál vale: si algo se
// corta a la mitad, sigue valiendo lo anterior.

export type Kept = { get(name: string): Promise<string | undefined>; put(name: string, value: string): Promise<void>; drop(name: string): Promise<void> };
/** `at`, de qué negocio es: el que lo guardó primero. */
type Index = { v: 1; rev: number; set: 'a' | 'b'; n: number; size: number; at?: string };

const index = 'crm';
const proof = 'crm-eco';
/**
 * Lo mismo, sin confundir «no hay nada» con «no contestó»: botzcore da nada en los dos casos, y recién actualizado puede tardar en
 * contestar. Tomar lo segundo por un negocio nuevo acabaría guardando un CRM vacío encima del de verdad.
 */
export function sure(kept: Kept, wait = 700, tries = 12): Kept {
	/** Guarda algo y lo lee: solo así se sabe que hay línea. */
	const answers = async () => {
		if ((await kept.get(proof)) === 'eco') return true;
		await kept.put(proof, 'eco');
		return (await kept.get(proof)) === 'eco';
	};
	return {
		...kept,
		async get(name) {
			for (let nth = 0; ; nth++) {
				const value = await kept.get(name);
				if (value !== undefined) return value;
				// Contesta: entonces no hay nada. Se vuelve a leer, por si la línea llegó entre lo uno y lo otro.
				if (await answers()) return kept.get(name);
				if (nth + 1 >= tries) throw new Error('botzcore no contestó. Lo tuyo sigue guardado.');
				await pause(wait);
			}
		},
		put: (name, value) => kept.put(name, value),
		drop: (name) => kept.drop(name)
	};
}
export const piece = 15_900;
/** Trozos de cada juego. Con dos juegos, las fotos y lo demás, no se llega a cien. */
export const most = 18;
export const room = piece * most;

const pieceOf = (set: 'a' | 'b', at: number) => `crm-${set}-${at}`;

async function through(bytes: Uint8Array<ArrayBuffer>, by: GenericTransformStream): Promise<Uint8Array<ArrayBuffer>> {
	return new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(by as ReadableWritablePair<Uint8Array, Uint8Array>)).arrayBuffer());
}
export async function pack(text: string): Promise<string> {
	const bytes = await through(new TextEncoder().encode(text), new CompressionStream('gzip'));
	let out = '';
	for (let at = 0; at < bytes.length; at += 0x6000) out += btoa(String.fromCharCode(...bytes.subarray(at, at + 0x6000)));
	return out;
}
export async function unpack(packed: string): Promise<string> {
	const raw = atob(packed);
	return new TextDecoder().decode(await through(Uint8Array.from(raw, (one) => one.charCodeAt(0)), new DecompressionStream('gzip')));
}

export class TooMuch extends Error {}
/** Lo que hay guardado ahora es de otro negocio: el navegador pasó a él desde otra pestaña. */
export class Elsewhere extends Error {}

export class Vault {
	#kept: Kept;
	/** De qué negocio es lo que se guarda: lo que diga la primera vez, que una copia puede traer el de donde se hizo. */
	#at: string;
	#seen = false;
	/** `place`, el negocio con que se abrió la página. */
	constructor(kept: Kept, place = '') {
		this.#kept = kept;
		this.#at = place;
	}
	/**
	 * Lo guardado es del negocio en que esté ahora el navegador, no del de esta página. Si alguien pasó a otro desde otra pestaña, ni se lee
	 * ni se escribe: se juntarían los clientes de los dos.
	 */
	async #index(): Promise<Index | undefined> {
		const raw = await this.#kept.get(index);
		const now = raw === undefined ? undefined : (JSON.parse(raw) as Index);
		if (!this.#seen) {
			this.#seen = true;
			this.#at = now?.at ?? this.#at;
		} else if (now?.at && this.#at && now.at !== this.#at) throw new Elsewhere('Pasaste a otro negocio desde otra pestaña.');
		return now;
	}
	/** Por cuál versión va lo guardado: cero, si aún no hay nada. */
	rev = async (): Promise<number> => (await this.#index())?.rev ?? 0;

	async read(): Promise<{ rev: number; text: string } | undefined> {
		for (let tries = 0; ; tries++) {
			const at = await this.#index();
			if (!at) return;
			const pieces = await Promise.all(Array.from({ length: at.n }, (_, nth) => this.#kept.get(pieceOf(at.set, nth))));
			const packed = pieces.join('');
			// Mientras se leía, otro pudo escribir encima dos veces: se vuelve a mirar.
			if (packed.length === at.size) return { rev: at.rev, text: await unpack(packed) };
			if (tries === 3) throw new Error('Lo guardado en botzcore no está completo.');
			await pause(400);
		}
	}
	/** Lo escribe, y comprueba que quedó: quien lo guarda no dice si no pudo. La versión que queda. */
	async write(text: string, over: number): Promise<number> {
		const packed = await pack(text);
		if (packed.length > room) throw new TooMuch('No cabe');
		const now = await this.#index();
		if (!now && over) throw new Error('Lo guardado en botzcore no aparece.');
		const set = now?.set === 'a' ? 'b' : 'a';
		const n = Math.ceil(packed.length / piece);
		await Promise.all(Array.from({ length: n }, (_, nth) => this.#kept.put(pieceOf(set, nth), packed.slice(nth * piece, (nth + 1) * piece))));
		const last = await this.#kept.get(pieceOf(set, n - 1));
		if (last !== packed.slice((n - 1) * piece)) throw new Error('botzcore no guardó el cambio.');
		const next: Index = { v: 1, rev: Math.max(over, now?.rev ?? 0) + 1, set, n, size: packed.length, ...(this.#at && { at: this.#at }) };
		await this.#kept.put(index, JSON.stringify(next));
		if ((await this.#index())?.rev !== next.rev) throw new Error('botzcore no guardó el cambio.');
		return next.rev;
	}
}

/**
 * Quién trabaja. Con el CRM abierto en dos sitios, solo uno les pide cosas a los bots: si no, un cliente recibiría dos veces lo
 * mismo. Se apunta en lo guardado hasta cuándo, y lo renueva mientras siga abierto.
 */
export class Shift {
	readonly #kept: Kept;
	readonly #who: string;
	static readonly long = 90_000;
	/** `who`, quién es: el mismo cada vez que se abre en este navegador, para no esperarse a sí mismo al recargar. */
	constructor(kept: Kept, who: string = crypto.randomUUID()) {
		this.#kept = kept;
		this.#who = who;
	}
	async #now(): Promise<{ who: string; until: number } | undefined> {
		return JSON.parse((await this.#kept.get('crm-turno')) || 'null') ?? undefined;
	}
	/** Lo toma, o lo renueva. Si es de aquí. */
	async hold(wait = 1500): Promise<boolean> {
		const had = await this.#now();
		if (had && had.who !== this.#who && had.until > Date.now()) return false;
		await this.#kept.put('crm-turno', JSON.stringify({ who: this.#who, until: Date.now() + Shift.long }));
		// Dos que lo toman a la vez: vale el último que lo escribió, y se ve al rato.
		if (had?.who !== this.#who) await pause(wait);
		return (await this.#now())?.who === this.#who;
	}
	async leave(): Promise<void> {
		if ((await this.#now())?.who === this.#who) await this.#kept.put('crm-turno', JSON.stringify({ who: '', until: 0 }));
	}
}
