// Copiado de botzcore/app/src/engine/sealed.ts (app 0.76.1) para que el motor abra exactamente el mismo sobre.
import type { Envelope } from '../shell/botzcore';

export const kept = 'botzcore vault kept';

const info = new TextEncoder().encode('botzcore envelope v1');
const curve = { name: 'ECDH', namedCurve: 'P-256' } as const;

/** Bytes, as text that travels in JSON. */
export function toBase64(bytes: Uint8Array): string {
	let text = '';
	for (const byte of bytes) text += String.fromCharCode(byte);
	return btoa(text);
}

/** Text that travels in JSON, as the bytes it is. Throws on what is not base64. */
export function fromBase64(text: string): Uint8Array<ArrayBuffer> {
	const decoded = atob(text);
	const bytes = new Uint8Array(decoded.length);
	for (let at = 0; at < decoded.length; at++) bytes[at] = decoded.charCodeAt(at);
	return bytes;
}

function joined(...parts: Uint8Array[]): Uint8Array<ArrayBuffer> {
	const all = new Uint8Array(parts.reduce((sum, part) => sum + part.length, 0));
	let at = 0;
	for (const part of parts) {
		all.set(part, at);
		at += part.length;
	}
	return all;
}

/** What AES-GCM vouches for: what it is for, and whom. */
const vouched = (purpose: string, to: Uint8Array) => joined(new TextEncoder().encode(`${purpose}\n`), to);

/** The key of AES-GCM that one's private half and the other's public one share, salted with both public halves, the receiver's first. */
async function sharedKey(own: CryptoKey, theirs: CryptoKey, salt: Uint8Array<ArrayBuffer>, use: 'encrypt' | 'decrypt'): Promise<CryptoKey> {
	const bits = await crypto.subtle.deriveBits({ name: 'ECDH', public: theirs }, own, 256);
	const drawn = await crypto.subtle.importKey('raw', bits, 'HKDF', false, ['deriveKey']);
	return crypto.subtle.deriveKey({ name: 'HKDF', hash: 'SHA-256', salt, info }, drawn, { name: 'AES-GCM', length: 256 }, false, [use]);
}

/** Seals a text for whoever has the other half of `to` (uncompressed, in base64), for one purpose. */
export async function seal(to: string, purpose: string, text: string): Promise<Envelope> {
	const theirs = fromBase64(to);
	const receiver = await crypto.subtle.importKey('raw', theirs, curve, false, []);
	const pair = (await crypto.subtle.generateKey(curve, true, ['deriveBits'])) as CryptoKeyPair;
	const from = new Uint8Array(await crypto.subtle.exportKey('raw', pair.publicKey));
	const key = await sharedKey(pair.privateKey, receiver, joined(theirs, from), 'encrypt');
	const iv = crypto.getRandomValues(new Uint8Array(12));
	const box = await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: vouched(purpose, theirs) }, key, new TextEncoder().encode(text));
	return { v: 1, from: toBase64(from), iv: toBase64(iv), box: toBase64(new Uint8Array(box)) };
}
