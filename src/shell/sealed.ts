// Sobres sellados, como los hace botzcore (app/src/engine/sealed.ts): P-256, HKDF y AES-256-GCM, solo con lo que trae el navegador.
// Lo que dice un aviso va en uno por cada teléfono, y solo ese teléfono puede abrirlo.

export type Envelope = { v: number; from: string; iv: string; box: string };
export type Keys = { pair: CryptoKeyPair; public: string };

const info = new TextEncoder().encode('botzcore envelope v1');
const curve = { name: 'ECDH', namedCurve: 'P-256' } as const;
const lettered = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes));
const bytesOf = (text: string) => Uint8Array.from(atob(text), (one) => one.charCodeAt(0));
function joined(...parts: Uint8Array[]): Uint8Array<ArrayBuffer> {
	const all = new Uint8Array(parts.reduce((sum, one) => sum + one.length, 0));
	let at = 0;
	for (const one of parts) {
		all.set(one, at);
		at += one.length;
	}
	return all;
}

/** Sella un texto para quien tiene la otra mitad de `to`, y para una sola cosa. */
export async function seal(to: string, purpose: string, text: string): Promise<Envelope> {
	const theirs = bytesOf(to);
	const receiver = await crypto.subtle.importKey('raw', theirs, curve, false, []);
	const pair = await crypto.subtle.generateKey(curve, true, ['deriveBits']);
	const from = new Uint8Array(await crypto.subtle.exportKey('raw', pair.publicKey));
	const bits = await crypto.subtle.deriveBits({ name: 'ECDH', public: receiver }, pair.privateKey, 256);
	const drawn = await crypto.subtle.importKey('raw', bits, 'HKDF', false, ['deriveKey']);
	const key = await crypto.subtle.deriveKey({ name: 'HKDF', hash: 'SHA-256', salt: joined(theirs, from), info }, drawn, { name: 'AES-GCM', length: 256 }, false, ['encrypt']);
	const iv = crypto.getRandomValues(new Uint8Array(12));
	const box = await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: joined(new TextEncoder().encode(`${purpose}\n`), theirs) }, key, new TextEncoder().encode(text));
	return { v: 1, from: lettered(from), iv: lettered(iv), box: lettered(new Uint8Array(box)) };
}

/** Un par de este equipo, cuya mitad privada no sale de él. */
export async function pairFor(): Promise<Keys> {
	const pair = await crypto.subtle.generateKey(curve, false, ['deriveBits']);
	return { pair, public: lettered(new Uint8Array(await crypto.subtle.exportKey('raw', pair.publicKey))) };
}
