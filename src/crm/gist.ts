import { crm } from './crm.svelte';
import type { Media, Said } from './types';

// Un mensaje en una línea: sus palabras o, si no las tiene, qué es.

/** Un momento de un audio: «0:12». */
export const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;

export function named(one: Media): string {
	if (one.kind === 'foto') return 'Foto';
	if (one.kind === 'video') return 'Video';
	if (one.kind === 'audio') return `Nota de voz${one.seconds ? ` (${clock(one.seconds)})` : ''}`;
	if (one.kind === 'sticker') return 'Sticker';
	if (one.kind === 'archivo') return one.name;
	if (one.kind === 'contacto') return `Contacto: ${one.name}`;
	if (one.kind === 'lugar') return `Ubicación: ${one.name}`;
	return crm.product(one.id)?.name ?? 'Producto';
}
export function gistOf(one: Pick<Said, 'text' | 'media'>): string {
	const [first] = one.media ?? [];
	if (one.text || !first) return one.text;
	if (first.kind === 'audio' && first.words) return first.words;
	const alike = one.media!.filter((other) => other.kind === first.kind).length;
	return alike > 1 && first.kind === 'foto' ? `${alike} fotos` : named(first);
}
/** Todo lo que se dice en él, también de viva voz: lo que se busca y lo que leen los bots. */
export const wordsOf = (one: Pick<Said, 'text' | 'media'>): string => [one.text, ...(one.media ?? []).map((it) => (it.kind === 'audio' ? (it.words ?? '') : it.kind === 'foto' || it.kind === 'sticker' ? '' : named(it)))].filter(Boolean).join(' ');

/**
 * Lo que dice un bot, listo para darle formato. Puede repetir lo que le escribió un cliente: ninguna imagen se carga sola (iría a pedirla
 * a donde dijera ese cliente) y ninguna etiqueta cuenta como tal.
 */
export const tame = (text: string): string => text.replace(/<!--.*?-->/gs, '').replace(/<\/?br\s*\/?>/gi, '\n').replace(/!(?=\[)/g, '').replace(/<(?=[a-z/!?])(?!https?:)/gi, '<\u200b').trim();
/** Lo mismo, sin sus señas de formato: para una línea, o para copiarlo. */
export const bare = (text: string): string => text.replace(/<!--.*?-->/gs, '').replace(/\*\*|__|`/g, '').replace(/^#{1,6} /gm, '').trim();
