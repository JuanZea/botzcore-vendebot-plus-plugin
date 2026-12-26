import { SvelteMap } from 'svelte/reactivity';

// Las fotos, los audios y los documentos: pesan, así que no van con los demás datos sino en el almacén de archivos del
// navegador, y en ellos solo queda por qué nombre se piden (`guardado:…`). Un bot que tenga que enviarlos los recibe de ahí.

const mark = 'guardado:';
let opening: Promise<IDBDatabase> | undefined;
const store = () =>
	(opening ??= new Promise((done, fail) => {
		const asked = indexedDB.open('vendebot-plus', 1);
		asked.onupgradeneeded = () => asked.result.createObjectStore('archivos');
		asked.onsuccess = () => done(asked.result);
		asked.onerror = () => fail(asked.error);
	}));
async function use<Out>(mode: IDBTransactionMode, work: (all: IDBObjectStore) => IDBRequest<Out>): Promise<Out> {
	const db = await store();
	return new Promise((done, fail) => {
		const asked = work(db.transaction('archivos', mode).objectStore('archivos'));
		asked.onsuccess = () => done(asked.result);
		asked.onerror = () => fail(asked.error);
	});
}

const urls = new SvelteMap<string, string>();
const asking = new Set<string>();

/** Guarda un archivo. El nombre por el que pedirlo. */
export async function keep(file: Blob): Promise<string> {
	const name = `${mark}${Date.now()}-${crypto.randomUUID()}`;
	urls.set(name, URL.createObjectURL(file));
	// Sin sitio donde guardarlo, dura lo que dure la página.
	await use('readwrite', (all) => all.put(file, name)).catch(() => undefined);
	return name;
}
/** Guarda una imagen que llega escrita, una sola vez. El nombre por el que pedirla. */
export async function pictured(id: string, url: string): Promise<string> {
	const name = `${mark}${id}`;
	if (!(await stashed(name))) await stash(name, await (await fetch(url)).blob());
	return name;
}
/** Cómo se guarda en este equipo el sonido de una nota de voz, por la seña de su mensaje. */
export const voiceOf = (wa: string) => `${mark}voz-${wa}`;
/** Guarda algo con un nombre que ya se sabe, o lo lee: solo en este equipo. */
export const stash = (name: string, file: Blob) => use('readwrite', (all) => all.put(file, name)).catch(() => undefined);
export const stashed = (name: string): Promise<Blob | undefined> => use('readonly', (all) => all.get(name) as IDBRequest<Blob | undefined>).catch(() => undefined);
export const unstash = (name: string) => use('readwrite', (all) => all.delete(name)).catch(() => undefined);
/** De dónde se saca lo que se pide: tal cual o, si está guardado, en cuanto se lea. */
export function urlOf(src: string | undefined): string | undefined {
	if (!src?.startsWith(mark) && !src?.startsWith(ours)) return src;
	const had = urls.get(src);
	if (!had && !asking.has(src)) {
		asking.add(src);
		void read(src).then((file) => file && urls.set(src, URL.createObjectURL(file)), () => asking.delete(src));
	}
	return had;
}
// Las fotos del catálogo y de las publicaciones son del negocio: tienen que verse en todos sus equipos, así que una copia pequeña va
// con lo demás a botzcore, donde cada cosa tiene un tope. La grande se queda en el navegador que la puso, que es la que se envía.

type Kept = { get(name: string): Promise<string | undefined>; put(name: string, value: string): Promise<void>; drop(name: string): Promise<void> };
const ours = 'negocio:';
const list = 'crm-fotos';
export const mostPhotos = 40;
let kept: Kept | undefined;
export const holdWith = (store: Kept) => void (kept = store);
const listed = async (): Promise<Record<string, number>> => JSON.parse((await kept?.get(list)) || '{}') as Record<string, number>;

/** La copia que cabe: tan grande como deje el tope. */
async function tiny(file: Blob): Promise<string> {
	const picture = await createImageBitmap(file);
	for (const [most, quality] of [[640, 0.6], [520, 0.5], [420, 0.45], [320, 0.4], [220, 0.35]] as const) {
		const scale = Math.min(1, most / Math.max(picture.width, picture.height));
		const canvas = Object.assign(document.createElement('canvas'), { width: Math.round(picture.width * scale), height: Math.round(picture.height * scale) });
		canvas.getContext('2d')!.drawImage(picture, 0, 0, canvas.width, canvas.height);
		const url = canvas.toDataURL('image/webp', quality);
		if (url.length < 15_900) return url;
	}
	throw new Error('Esa foto no se puede guardar.');
}
/** Guarda una foto del negocio. El nombre por el que pedirla. */
export async function share(file: Blob): Promise<string> {
	if (!kept) return keep(file);
	const all = await listed();
	if (Object.keys(all).length >= mostPhotos) throw new Error(`botzcore guarda hasta ${mostPhotos} fotos del negocio: quita alguna.`);
	const id = crypto.randomUUID();
	const small = await tiny(file);
	await kept.put(`crm-f-${id}`, small);
	if ((await kept.get(`crm-f-${id}`)) !== small) throw new Error('botzcore no guardó la foto.');
	await kept.put(list, JSON.stringify({ ...all, [id]: Date.now() }));
	const name = `${ours}${id}`;
	urls.set(name, URL.createObjectURL(file));
	await use('readwrite', (all) => all.put(file, name)).catch(() => undefined);
	return name;
}
async function read(src: string): Promise<Blob | undefined> {
	const here = await use<Blob | undefined>('readonly', (all) => all.get(src)).catch(() => undefined);
	if (here || !src.startsWith(ours)) return here;
	const small = await kept?.get(`crm-f-${src.slice(ours.length)}`);
	return small ? (await fetch(small)).blob() : undefined;
}
/** El archivo de verdad, para dárselo a un bot. Nada, si está en otro equipo. */
export async function fileOf(src: string | undefined, name: string): Promise<File | undefined> {
	if (!src) return;
	const blob = src.startsWith(mark) || src.startsWith(ours) ? await read(src) : await fetch(src).then((got) => got.blob()).catch(() => undefined);
	// Un audio en MP4 con ese final parecería un video.
	const ending = blob?.type.startsWith('audio/mp4') ? 'm4a' : (blob?.type.split('/')[1]?.split(/[+;]/)[0] ?? 'bin');
	return blob && new File([blob], name.includes('.') ? name : `${name}.${ending}`, { type: blob.type });
}

/** Quita los que ya no nombra nada de lo guardado. Solo los de hace más de un día: algo que se acaba de deshacer puede volver. */
export async function sweep(said: string) {
	const old = Date.now() - 86_400_000;
	const all = await listed();
	const gone = Object.keys(all).filter((id) => all[id] < old && !said.includes(id));
	for (const id of gone) {
		await kept?.drop(`crm-f-${id}`);
		delete all[id];
		await use('readwrite', (files) => files.delete(`${ours}${id}`)).catch(() => undefined);
	}
	if (gone.length) await kept?.put(list, JSON.stringify(all));
}

/** Una foto, a un tamaño de verse en pantalla: las del teléfono pesan veinte veces más de lo que aquí hace falta. */
export async function shrink(file: File, most = 1440): Promise<{ file: Blob; width: number; height: number }> {
	const picture = await createImageBitmap(file);
	const scale = Math.min(1, most / Math.max(picture.width, picture.height));
	const [width, height] = [Math.round(picture.width * scale), Math.round(picture.height * scale)];
	if (scale === 1 && file.size < 400_000) return { file, width, height };
	const canvas = Object.assign(document.createElement('canvas'), { width, height });
	canvas.getContext('2d')!.drawImage(picture, 0, 0, width, height);
	const small = await new Promise<Blob | null>((done) => canvas.toBlob(done, 'image/webp', 0.82));
	return { file: small ?? file, width, height };
}

/** Cómo suena un audio, en unas cuantas barras de 0 a 1, y cuánto dura. */
export async function heard(file: Blob, bars = 40): Promise<{ seconds: number; waves: number[] }> {
	const context = new OfflineAudioContext(1, 1, 16_000);
	const sound = await context.decodeAudioData(await file.arrayBuffer());
	const samples = sound.getChannelData(0);
	const each = Math.max(1, Math.floor(samples.length / bars));
	const levels = Array.from({ length: bars }, (_, at) => {
		let sum = 0;
		for (let i = at * each; i < (at + 1) * each; i += 8) sum += Math.abs(samples[i] ?? 0);
		return sum / (each / 8);
	});
	const most = Math.max(...levels, 0.001);
	return { seconds: sound.duration, waves: levels.map((one) => Math.round((one / most) * 100) / 100) };
}
