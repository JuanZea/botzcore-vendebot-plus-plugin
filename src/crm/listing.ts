import { plainOf, tight } from './asking';
import { briefIn, clipped, type Brief } from './context';
import { dayNamed } from './said';
import { todayIs } from './dated';

// Todo lo que un bot tiene pendiente de la persona, contado por él mismo. La última pregunta de su Home se lee sola, pero lo que dejó
// preguntado antes, o preguntó junto con otra cosa, solo lo sabe él: se le pide la lista, en una conversación aparte, y cada cosa es una
// tarjeta. De lo que conteste no se da nada por bueno sin mirarlo.

export type Due = { /** De qué va, si se preguntó junto a otras. */ title?: string; ask: string; hint: string; options: string[]; urgent: boolean; /** Hasta cuándo sirve contestarla, si es para un día. */ limit?: number; brief?: Brief };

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

/** Lo que cuenta de cada caso: es lo que se lee al girar la tarjeta. */
const detail = [
	'- «que» y «donde»: qué se agenda, entrega o decide, y para dónde va, en dos a seis palabras cada uno («mesa negra de 1,40», «Laureles, Medellín»). Es lo primero que leo. Vacío lo que no aplique o no sepas.',
	'- «pasa»: el caso en dos o tres frases cortas: quién es, qué pidió, cuánto, para cuándo, y qué falta o por qué no lo resuelves tú.',
	'- «dijo»: lo último que dijo el cliente sobre esto, con sus palabras. Vacío si no lo sabes; no lo inventes.',
	'- «propone»: qué harías tú y por qué, en una frase.',
	'- «si» y «no»: qué harás exactamente si te digo que sí y si te digo que no.'
].join('\n');
const quiet = 'No le escribas a nadie, no uses el escritorio y no cambies nada.';
const calendar = (now: number) => `Hoy es ${todayIs(now).replace(/\.$/, '')}. Escribe las fechas con su día y su número («viernes 3»), nunca «hoy» ni «mañana».`;

/** `had` es lo que ya está en la lista, para que lo ponga al día; `at`, de cuándo es cada cosa. */
export const listingOf = (recent: string, { now = Date.now(), had = [] }: { now?: number; had?: { ask: string; at: number }[] } = {}): string =>
	[
		'[Plus · Pendientes] Haz la lista completa de lo que está pendiente de mí: todo lo que esperas que te conteste, confirme, elija o apruebe, aunque ya me lo hayas preguntado antes.',
		'Para no dejarte nada, repasa lo último de tu Home, que va al final, y busca en tu historial y en tus recuerdos lo que quedó sin respuesta.',
		`Es solo para hacer la lista. ${quiet}`,
		calendar(now),
		had.length > 0 && `Esto ya lo tengo en la lista, con el día en que me lo preguntaste. Ponlo al día: quita lo que ya se resolvió o ya no tiene sentido, y si a algo se le pasó la fecha, pregúntamelo con la que sirva ahora.\n${had.map((one) => `- (${dayNamed(one.at)}) ${one.ask}`).join('\n')}`,
		'- Uno por decisión: si es sobre tres clientes, son tres pendientes.\n- No pongas lo que ya te contesté, lo que puedes resolver tú ni lo que solo me ofreces.\n- Tampoco lo que propones guardar en tu memoria: eso ya lo veo aparte.\n- «pregunta»: como me la harías, corta (menos de 90 letras), que se entienda sola y con el nombre de quien se trate. Que se conteste con Sí o No siempre que se pueda.\n- «contexto»: una frase corta con lo que necesito saber para decidir: qué es, para dónde va, cuánto y cuándo.\n- «opciones»: solo si no es de Sí o No, de dos a cuatro respuestas cortas.\n- «fecha»: hasta cuándo sirve mi respuesta, si es para un día: "AAAA-MM-DD" o "AAAA-MM-DD HH:MM". Vacía si no.\n- «urgente»: true si es para hoy o si hay un cliente esperando.\n- «detalle»: el caso, para que decida sin abrir el chat:',
		detail,
		'Primero, lo más urgente.',
		'Contesta solo con este bloque, y con la lista vacía si no hay nada:\n```crm\n{"pendientes":[{"pregunta":"¿Agendo a Ana para el viernes 3?","contexto":"Mesa negra de 1,40, $180.000, domicilio a Laureles.","opciones":[],"fecha":"","urgente":true,"detalle":{"que":"","donde":"","pasa":"","dijo":"","propone":"","si":"","no":""}}]}\n```',
		recent && `Lo último de tu Home:\n\n${recent}`
	].filter(Boolean).join('\n\n');

/** Que cuente mejor uno solo, cuando con lo que se ve no basta. */
export const explainingOf = (ask: string, recent: string, now = Date.now()): string =>
	[
		`[Plus · Un pendiente] Tengo esto pendiente contigo y me falta contexto para decidir:\n\n«${ask}»`,
		`Cuéntame el caso para que pueda decidir sin abrir el chat. Busca en tu historial, en tus recuerdos y en lo último de tu Home, que va al final. ${quiet}`,
		calendar(now),
		detail,
		'Contesta solo con este bloque:\n```crm\n{"detalle":{"que":"","donde":"","pasa":"","dijo":"","propone":"","si":"","no":""}}\n```',
		recent && `Lo último de tu Home:\n\n${recent}`
	].filter(Boolean).join('\n\n');

/** Que cuente de una vez varios que por delante no se entienden: no dicen qué es, o para dónde va. */
export const clearingOf = (asks: string[], recent: string, now = Date.now()): string =>
	[
		`[Plus · Varios pendientes] Tengo esto pendiente contigo y no se entiende bien qué se decide:\n\n${asks.map((one, nth) => `${nth + 1}. ${one.replace(/\s+/g, ' ')}`).join('\n')}`,
		`Dime de cada uno qué es, para dónde va y cómo está el caso. Busca en tu historial, en tus recuerdos y en lo último de tu Home, que va al final. No los contestes ni preguntes nada más. ${quiet}`,
		calendar(now),
		detail,
		'Contesta solo con este bloque, con un caso por cada número:\n```crm\n{"casos":[{"n":1,"detalle":{"que":"","donde":"","pasa":"","dijo":"","propone":"","si":"","no":""}}]}\n```',
		recent && `Lo último de tu Home:\n\n${recent}`
	].filter(Boolean).join('\n\n');

/** Si pide permiso para recordar algo. Sus propuestas de memoria ya son tarjetas, y se aprueban de verdad en ellas. */
export const remembers = (ask: string): boolean => /^¿\s*(?:me\s+)?(?:apruebas|autorizas|confirmas|dejas|puedo)\b.{0,24}\b(?:guarde|guardar|recuerde|recordar)\b/i.test(ask);

const words = (value: unknown, most: number) => (typeof value === 'string' ? clipped(plainOf(value).replace(/\s+/g, ' ').trim(), most) : '');

/** El bloque de datos que lleva una respuesta, si trae lo que se busca y se entiende. */
function dataIn(text: string, key: string): Record<string, unknown> | undefined {
	const raw = [...text.matchAll(/```(?:crm|json)?\s*\n?([\s\S]*?)(?:```|$)/g)].map((one) => one[1]!).findLast((one) => one.includes(key)) ?? text.match(new RegExp(`\\{[\\s\\S]*"${key}"[\\s\\S]*\\}`))?.[0];
	try {
		const data: unknown = raw && JSON.parse(raw.trim());
		return typeof data === 'object' && data ? (data as Record<string, unknown>) : undefined;
	} catch {
		return;
	}
}
/** El caso, contado. */
export const explained = (text: string): Brief | undefined => briefIn(dataIn(text, 'detalle')?.detalle);
/** Los casos, contados de una vez, cada uno con el número con que se le pidió. */
export function cleared(text: string): Map<number, Brief> | undefined {
	const all = dataIn(text, 'casos')?.casos;
	if (!Array.isArray(all)) return;
	const out = new Map<number, Brief>();
	for (const one of all as Record<string, unknown>[]) {
		const brief = typeof one === 'object' && one ? briefIn(one.detalle) : undefined;
		if (brief && Number.isInteger(Number(one.n))) out.set(Number(one.n), brief);
	}
	return out;
}
/** El último instante en que sirve: el día entero, o hasta su hora. */
function limitIn(value: unknown): number | undefined {
	const got = typeof value === 'string' ? /^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{1,2}):(\d{2}))?/.exec(value.trim()) : null;
	if (!got) return;
	const [year, month, day, hour, minute] = got.slice(1).map((one) => (one === undefined ? undefined : Number(one)));
	const at = hour === undefined ? new Date(year!, month! - 1, day!, 23, 59, 59, 999) : new Date(year!, month! - 1, day!, hour, minute);
	return Number.isNaN(Number(at)) ? undefined : Number(at);
}

/** Lo que contestó. Nada, si no hay una lista que se entienda: no es lo mismo que no tener pendientes. */
export function listed(text: string): Due[] | undefined {
	const all = dataIn(text, 'pendientes')?.pendientes;
	if (!Array.isArray(all)) return;
	const out: Due[] = [];
	for (const one of all.slice(0, 40) as Record<string, unknown>[]) {
		if (typeof one !== 'object' || !one) continue;
		const ask = tight(words(one.pregunta, 500));
		if (!ask || out.some((other) => other.ask === ask)) continue;
		const options = Array.isArray(one.opciones) ? [...new Set(one.opciones.map((it) => words(it, 240)).filter(Boolean))].slice(0, 6) : [];
		// Con «Sí» y «No» por opciones, es de Sí o No.
		const plain = options.every((it) => /^(s[ií]|no)$/i.test(it));
		const [limit, brief] = [limitIn(one.fecha), briefIn(one.detalle)];
		out.push({ ask, hint: words(one.contexto, 600).replace(/[.;,\s]+$/, ''), options: plain ? [] : options, urgent: one.urgente === true, ...(limit && { limit }), ...(brief && { brief }) });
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
