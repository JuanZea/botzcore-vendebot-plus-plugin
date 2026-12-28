import { choicesIn } from '../shell/asked';

// Lo que un bot deja preguntado al final de un mensaje, y si basta un Sí o un No para que siga. Se lee del texto tal como está en
// botzcore: si trae sus opciones marcadas, esas mandan; si no, vale la última pregunta. Ante la duda, no es de Sí o No: contestar mal
// a un bot que habla con clientes cuesta más que escribir dos palabras.

export type Question = {
	/** La pregunta, sin adornos. */
	ask: string;
	/** Lo que dijo justo antes, para entenderla sin abrir el chat. */
	lead: string;
	kind: 'sino' | 'elegir' | 'abierta';
	/** Lo que se le dice con cada gesto. */
	yes: string;
	no: string;
	/** Entre qué da a elegir, si lo dice. */
	options: string[];
	/** Es un ofrecimiento: si no se quiere, no hace falta contestarle. */
	offer: boolean;
};

/** Sin acentos ni mayúsculas, para comparar. */
const fold = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim();

/** De qué lado cae una respuesta. Lo que no lo dice claro no cae de ninguno. */
export function sideOf(label: string): 'yes' | 'no' | undefined {
	const text = fold(label).replace(/^[¡¿"«]+|[.!?…"»]+$/g, '');
	if (/^(si|claro|dale|adelante|ok|vale|yes|hazlo|confirmo|confirmar|aprobar|apruebo|aceptar|acepto|permitir|de acuerdo)(?:$|[\s,;:.!])/.test(text)) return 'yes';
	if (/^(no|todavia no|aun no|ahora no|mejor no|cancelar|rechazar|rechazo|descartar|denegar)(?:$|[\s,;:.!])/.test(text)) return 'no';
}

/** Sin las marcas con que se escribe: se lee en una tarjeta, no en el chat. */
export const plainOf = (text: string) =>
	text
		.replace(/```[\s\S]*?```/g, ' ')
		.replace(/<!--[\s\S]*?-->/g, ' ')
		.replace(/<\/?br\s*\/?>/gi, '\n')
		.replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1')
		.replace(/^\s{0,3}(?:#{1,6}|>|[-*+]|\d+[.)])\s+/gm, '')
		.replace(/(\*\*|__|~~|`)/g, '')
		.replace(/(^|[\s(])[*_](\S(?:.*?\S)?)[*_](?=$|[\s).,;:!?])/gm, '$1$2')
		.replace(/[ \t]+/g, ' ')
		.replace(/ *\n */g, '\n')
		.replace(/\n{3,}/g, '\n\n')
		.trim();

/** Empieza pidiendo un dato, no permiso. */
const wants = /^(?:(?:y|pero|entonces|ahora|bien|vale|ok)[,\s]+)*(?:(?:a|de|en|con|para|por|desde|hasta|sobre|entre)\s+)?(?:que|cual|cuales|cuando|cuanto|cuanta|cuantos|cuantas|como|donde|adonde|quien|quienes)\b/;
/** «Quieres que…» y «si quieres» también empiezan así, y ahí el «que» no pregunta. */
const offers = /^(?:(?:y|pero|entonces|ahora|bien|tambien|si quieres)[,\s]+)*(?:quieres|quiere|querrias|quisieras|deseas|te gustaria|te parece|te ayudo|te lo|te la|necesitas|prefieres que)\b/;
/** Da a elegir entre dos cosas: con un Sí no se sabe cuál. */
const either = /\s(?:o|u)\s+(?!no\b|todavia no\b|aun no\b)/;

/** La última pregunta de un texto, si con ella acaba: lo que venga detrás ha de ser poco. */
function lastAsk(text: string): { ask: string; before: string } | undefined {
	const found = [...text.matchAll(/¿[^¿?]{2,400}\?/g)].at(-1) ?? [...text.matchAll(/(?:^|[.!:\n])\s*([^.!?\n¿]{4,300}\?)/g)].at(-1);
	if (!found) return;
	const ask = (found[1] ?? found[0]).trim();
	const at = found.index + found[0].lastIndexOf(ask);
	return text.length - at - ask.length > 220 ? undefined : { ask, before: text.slice(0, at).trim() };
}

/** Las últimas palabras antes de la pregunta, por párrafos enteros y sin pasarse. */
function leadOf(before: string, most = 900): string {
	const parts = before.split(/\n{2,}/).filter((one) => one.trim());
	const out: string[] = [];
	for (let left = most; parts.length && left > 0; ) {
		const one = parts.pop()!.trim();
		if (out.length && one.length > left) break;
		out.unshift(one.length > most ? `…${one.slice(-most).replace(/^\S*\s/, '')}` : one);
		left -= one.length;
	}
	return out.join('\n\n');
}

export function questionIn(text: string): Question | undefined {
	const { text: words, choices } = choicesIn(text);
	const plain = plainOf(words);
	const found = lastAsk(plain);
	if (choices) {
		const labels = choices.options.map((one) => one.label);
		const [yes, no] = [labels.filter((one) => sideOf(one) === 'yes'), labels.filter((one) => sideOf(one) === 'no')];
		const both = !choices.multiple && labels.length === 2 && yes.length === 1 && no.length === 1;
		return { ask: found?.ask ?? plain.split('\n').at(-1) ?? '', lead: found ? leadOf(found.before) : leadOf(plain.split('\n').slice(0, -1).join('\n')), kind: both ? 'sino' : 'elegir', yes: yes[0] ?? '', no: no[0] ?? '', options: labels, offer: false };
	}
	if (!found) return;
	const bare = fold(found.ask).replace(/^¿\s*/, '');
	const offer = offers.test(bare);
	const open = (!offer && wants.test(bare)) || either.test(bare);
	return { ask: found.ask, lead: leadOf(found.before), kind: open ? 'abierta' : 'sino', yes: 'Sí, adelante.', no: 'No, por ahora no.', options: [], offer: offer && !open };
}

/** Un dato suelto que hace falta para decidir: qué es, para dónde va, cuándo, a qué hora o cuánto. */
export type Fact = { kind: 'cosa' | 'lugar' | 'dia' | 'hora' | 'dinero'; text: string };

const days = '(?:lunes|martes|miércoles|jueves|viernes|sábado|domingo)';
const months = '(?:enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|octubre|noviembre|diciembre)';
const looks: [Fact['kind'], RegExp][] = [
	['dia', new RegExp(`${days}(?:\\s+\\d{1,2}(?!\\s*[:.]\\d|\\d))?(?:\\s+de\\s+${months})?|\\d{1,2}\\s+de\\s+${months}|pasado mañana|(?<!\\b(?:la|esta|por la)\\s)\\b(?:hoy|mañana)\\b`, 'giu')],
	['hora', /\b\d{1,2}(?::\d{2})?\s*(?:a|p)\.?\s?m\b\.?|\b\d{1,2}:\d{2}\b/giu],
	['dinero', /\$\s?\d[\d.,]*\d(?:\s?mil(?:lones)?)?|\$\s?\d+(?:\s?mil(?:lones)?)?/gu]
];

/**
 * Lo que hay que saber además de la pregunta, en dos o tres datos. Solo de lo que se dijo en su mismo párrafo: el precio de otro cliente,
 * dos párrafos más arriba, confundiría más que ayudar. Lo que ya dice la pregunta no se repite.
 */
export function factsIn(lead: string, ask: string): Fact[] {
	const near = lead.split(/\n+/).at(-1) ?? '';
	const has = fold(ask);
	const out: Fact[] = [];
	for (const [kind, look] of looks) {
		const found = [...near.matchAll(look)].map((one) => one[0].trim());
		// «mañana, lunes 28» es un solo día: vale el que más dice.
		const best = kind === 'dia' ? found.sort((a, b) => b.length - a.length)[0] : found.length === 1 ? found[0] : undefined;
		if (best && !has.includes(fold(best))) out.push({ kind, text: best.charAt(0).toUpperCase() + best.slice(1) });
	}
	return out;
}

/** La pregunta sin las muletillas con que se entra en ella. */
export const tight = (ask: string): string => {
	const text = ask.replace(/^¿\s*(?:(?:y|pero|entonces|bueno|bien|ahora|por cierto|en ese caso)\s*,?\s+)+/i, '¿');
	return text.replace(/^(¿?)(\p{Ll})/u, (_, mark: string, letter: string) => mark + letter.toUpperCase());
};

/** La frase de antes, si la pregunta sola no se entiende: «¿Le confirmo?» no dice qué ni a quién. */
export function hintOf(lead: string, ask: string): string {
	if (ask.length > 48) return '';
	const near = (lead.split(/\n+/).at(-1) ?? '').trim();
	const its = near.split(/(?<=[^\s.]{2}[.!?…])\s+(?=[\p{Lu}¿¡"«])/u).at(-1)!;
	// «Falta el barrio» no dice de quién: si su párrafo empieza por un nombre y es corto, va entero.
	const last = (near.length <= 110 && /^\p{Lu}\p{Ll}+ \p{Lu}\p{Ll}+ /u.test(near) && !/\p{Lu}/u.test(`${its.slice(1)} ${ask.slice(2)}`) ? near : its).replace(/[.:;,\s]+$/, '');
	return last.length > 110 ? '' : last;
}
