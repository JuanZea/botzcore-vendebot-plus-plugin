import { plainOf, tight } from './asking';

// Todo lo que un bot tiene pendiente de la persona, contado por él mismo. La última pregunta de su Home se lee sola, pero lo que dejó
// preguntado antes, o preguntó junto con otra cosa, solo lo sabe él: se le pide la lista, en una conversación aparte, y cada cosa es una
// tarjeta. De lo que conteste no se da nada por bueno sin mirarlo.

export type Due = { /** De qué va, si se preguntó junto a otras. */ title?: string; ask: string; hint: string; options: string[]; urgent: boolean };

/** Lo último del Home, para que no tenga que buscarlo: lo más nuevo entero, y lo de antes hasta donde quepa. */
export function recentOf(said: { by: 'person' | 'bot'; text: string }[], most = 14_000): string {
	const out: string[] = [];
	let left = most;
	for (const one of said.toReversed()) {
		const text = plainOf(one.text).slice(0, 1600);
		if (!text) continue;
		if ((left -= text.length + 8) < 0) break;
		out.unshift(`${one.by === 'bot' ? 'Tú' : 'Yo'}: ${text}`);
	}
	return out.join('\n\n');
}

export const listingOf = (recent: string): string =>
	[
		'[Plus · Pendientes] Haz la lista completa de lo que está pendiente de mí: todo lo que esperas que te conteste, confirme, elija o apruebe, aunque ya me lo hayas preguntado antes.',
		'Para no dejarte nada, repasa lo último de tu Home, que va al final, y busca en tu historial y en tus recuerdos lo que quedó sin respuesta.',
		'Es solo para hacer la lista. No le escribas a nadie, no uses el escritorio y no cambies nada.',
		'- Uno por decisión: si es sobre tres clientes, son tres pendientes.\n- No pongas lo que ya te contesté, lo que puedes resolver tú ni lo que solo me ofreces.\n- Tampoco lo que propones guardar en tu memoria: eso ya lo veo aparte.\n- «pregunta»: como me la harías, corta (menos de 90 letras), que se entienda sola y con el nombre de quien se trate. Que se conteste con Sí o No siempre que se pueda.\n- «contexto»: una frase corta con lo que necesito saber para decidir: qué, cuánto, cuándo.\n- «opciones»: solo si no es de Sí o No, de dos a cuatro respuestas cortas.\n- «urgente»: true si es para hoy o si hay un cliente esperando.\n- Primero, lo más urgente.',
		'Contesta solo con este bloque, y con la lista vacía si no hay nada:\n```crm\n{"pendientes":[{"pregunta":"¿Agendo a Ana para el lunes?","contexto":"Base 1,40, $180.000 con domicilio.","opciones":[],"urgente":true}]}\n```',
		recent && `Lo último de tu Home:\n\n${recent}`
	].filter(Boolean).join('\n\n');

/** Si pide permiso para recordar algo. Sus propuestas de memoria ya son tarjetas, y se aprueban de verdad en ellas. */
export const remembers = (ask: string): boolean => /^¿\s*(?:me\s+)?(?:apruebas|autorizas|confirmas|dejas|puedo)\b.{0,24}\b(?:guarde|guardar|recuerde|recordar)\b/i.test(ask);

const words = (value: unknown, most: number) => (typeof value === 'string' ? plainOf(value).replace(/\s+/g, ' ').slice(0, most).trim() : '');

/** Lo que contestó. Nada, si no hay una lista que se entienda: no es lo mismo que no tener pendientes. */
export function listed(text: string): Due[] | undefined {
	const raw = [...text.matchAll(/```(?:crm|json)?\s*\n?([\s\S]*?)(?:```|$)/g)].map((one) => one[1]!).findLast((one) => one.includes('pendientes')) ?? text.match(/\{[\s\S]*"pendientes"[\s\S]*\}/)?.[0];
	if (!raw) return;
	let data: unknown;
	try {
		data = JSON.parse(raw.trim());
	} catch {
		return;
	}
	const all = (data as { pendientes?: unknown }).pendientes;
	if (!Array.isArray(all)) return;
	const out: Due[] = [];
	for (const one of all.slice(0, 40) as Record<string, unknown>[]) {
		if (typeof one !== 'object' || !one) continue;
		const ask = tight(words(one.pregunta, 240));
		if (!ask || out.some((other) => other.ask === ask)) continue;
		const options = Array.isArray(one.opciones) ? [...new Set(one.opciones.map((it) => words(it, 80)).filter(Boolean))].slice(0, 6) : [];
		// Con «Sí» y «No» por opciones, es de Sí o No.
		const plain = options.every((it) => /^(s[ií]|no)$/i.test(it));
		out.push({ ask, hint: words(one.contexto, 200).replace(/[.;,\s]+$/, ''), options: plain ? [] : options, urgent: one.urgente === true });
	}
	return out;
}

/** Lo contestado, dicho de una vez: que sepa a qué va cada respuesta aunque haya pasado un rato. */
export const answersOf = (all: { ask: string; text: string }[]): string => (all.length === 1 ? `Sobre «${all[0]!.ask}»: ${all[0]!.text}` : `Sobre lo que tenías pendiente:\n${all.map((one) => `- ${one.ask} ${one.text}`).join('\n')}`);

/** Un nombre que no cambia mientras no cambie la pregunta: si se vuelve a pedir la lista, lo que se dejó para luego sigue así. */
export function nameOf(bot: string, ask: string): string {
	let hash = 0;
	for (const letter of ask.normalize('NFD').replace(/[^\p{L}\p{N}]/gu, '').toLowerCase()) hash = (hash * 31 + letter.codePointAt(0)!) | 0;
	return `${bot}:${(hash >>> 0).toString(36)}`;
}
