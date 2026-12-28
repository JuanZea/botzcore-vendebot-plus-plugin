import { plainOf } from './asking';
import { things, topics } from './context';

// Qué es y para dónde va, en pocas palabras, para la cara de la tarjeta. «¿Qué día la agendo?» no se puede contestar sin eso, y el bot casi
// siempre ya lo contó al lado: «pidió una mesa negra por $255.000, con domicilio a Laureles». Se copia tal como lo dijo. Si no está claro, no se
// adivina: poner el pedido o el barrio de otro sería peor que no poner nada.

export type Gist = { what?: string; where?: string };

const flat = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
const upper = (text: string) => text.replace(/^\p{Ll}/u, (letter) => letter.toUpperCase());
/** Un nombre propio, con lo que lleve detrás: «Santa Fe de Antioquia», «Niquía (Bello)». */
const proper = String.raw`\p{Lu}[\p{L}'’]+(?:\s+(?:(?:de|del|la|las|los|el)\s+){0,2}\p{Lu}[\p{L}'’]+){0,4}(?:\s*\(\p{Lu}[^)\n]{2,28}\))?`;
const address = String.raw`(?:calle|cll|cl|carrera|cra|kra|kr|diagonal|dg|transversal|tv|avenida|av)\.?\s*\d+\s*[a-z]{0,3}\s*(?:#|n[°o.]+)\s*\d+[a-z]{0,2}(?:\s*-\s*\d+)?`;

const labelled = (words: string) => new RegExp(String.raw`(?:^|[.;,|·]\s+)(?:${words})\s*:\s*([^\n;|·]+)`, 'iu');
const itsLabel = labelled('pedido|producto|productos|art[ií]culo|servicio|compra|pidi[oó]|quiere|qu[eé]');
const placeLabel = labelled('barrio|direcci[oó]n|ciudad|municipio|zona|sector|lugar|destino|sede|domicilio|entrega|env[ií]o|d[oó]nde|para d[oó]nde');
const verb = /(?<![\p{L}])(?:pidió|pide|quiere|compró|encargó|necesita|busca|lleva|reservó|separó|apartó|eligió|escogió|ordenó|interesad[oa] en)\s+(?!que\b|si\b|saber\b)([^\n]+)/giu;
/** Dónde acaba lo que pidió: en el precio, en el envío, en la fecha o en la siguiente cosa. */
const stops = [
	/[,;](?!\d)/u,
	/\.(?!\d)/u,
	/[:?!|·(]/u,
	/\s+[—–-]\s/u,
	/\s+(?:por|a|en|de|vale|valor|total)?\s*\$/iu,
	/\s+(?:con|sin|más|incluido|incluye)\s+(?:el\s+|la\s+)?(?:domicilio|env[ií]o|entrega|flete|instalaci[oó]n|transporte)(?![\p{L}])/iu,
	/\s+a\s+domicilio(?![\p{L}])/iu,
	/\s+(?:para|a|hasta|desde)\s+(?:el|la|los|las|hoy|mañana|pasado|su|este|esta|entregar|que)(?![\p{L}])/iu,
	/\s+(?:para|a|en|de)\s+(?=\p{Lu})/u,
	/\s+y\s+(?:paga|pagó|pidió|pregunta|preguntó|ya|falta|está|dijo|espera|no|la|lo|le|se|quiere|acepta|aceptó)(?![\p{L}])/iu,
	/\s+(?:que|pero|porque|desde|hace|cuando|aunque|pues)(?![\p{L}])/iu
];
/** Lo que se pide sin ser lo que se vende. */
const other = /^(?:descuento|rebaja|fotos?|informaci[oó]n|info|cotizaci[oó]n|precios?|ayuda|cambio|tiempo|plazo|fecha|d[ií]a|hora|hablar|respuesta|confirmaci[oó]n|domicilio|entrega|env[ií]o|pago|pedido|compra)(?![\p{L}])/iu;
const acts = /^\p{Ll}+(?:ar|er|ir)(?:l[aeo]s?|se|me)?(?![\p{L}])/u;

/** Lo que se pide, hasta donde acaba, sin pasarse de lo que se lee de un vistazo. */
function thing(text: string, most = 48): string {
	let its = text.trim();
	const end = Math.min(...stops.map((one) => one.exec(its)?.index ?? Infinity));
	its = its.slice(0, end).replace(/^(?:una?|el|la|los|las|su|sus)\s+/iu, '').trim();
	if (its.length > most) {
		const cut = its.slice(0, most);
		const at = Math.max(cut.lastIndexOf(' con '), cut.lastIndexOf(' y '), cut.lastIndexOf(' de '), cut.lastIndexOf(' en '));
		its = at > most * 0.4 ? cut.slice(0, at) : `${cut.replace(/\s+\S*$/, '')}…`;
	}
	return its.length < 3 || !/\p{L}{3}/u.test(its) || other.test(its) || acts.test(its) ? '' : upper(its);
}

const sentences = (text: string) => plainOf(text).split(/\n+|(?<=[^\s.\d]{2}[.!?])\s+(?=[\p{Lu}¿¡])/u).map((one) => one.trim()).filter(Boolean);
const partsOf = (text: string) => text.replace(/[.!?]+$/, '').split(/\s*[,;|·](?!\d)\s*|\s+[—–]\s+/).map((one) => one.trim()).filter(Boolean);

function whatIn(all: string[], names: string[]): string | undefined {
	for (const one of all) {
		const got = thing(itsLabel.exec(one)?.[1] ?? '');
		if (got) return got;
	}
	for (const one of all)
		for (const [, rest] of one.matchAll(verb)) {
			const got = thing(rest!);
			if (got) return got;
		}
	for (const one of all) {
		// «Ana: mesa negra, $255.000» y «Mesa negra, $255.000, Laureles»: lo primero que se dice, si detrás viene el precio.
		const [, who, rest] = /^(\p{Lu}\p{L}+(?:\s+\p{Lu}\p{L}+){0,3})\s*(?::|,|—|–|-\s)\s*(.+)$/su.exec(one) ?? [];
		const its = who && names.includes(flat(who.split(' ')[0]!)) ? rest! : one;
		const parts = partsOf(its);
		if (!/^\$/.test(parts[1] ?? '') && !/^[^$]{4,60}\s\$\s?\d/.test(parts[0] ?? '')) continue;
		const got = /^(?:paga|debe|falta|total|valor|precio|cuesta|vale|son|abon[oó]|pag[oó]|espera|qued[oó]?a?)(?![\p{L}])/iu.test(parts[0]!) ? '' : thing(parts[0]!);
		if (got) return got;
	}
}

function whereIn(all: string[], names: string[]): string | undefined {
	const good = (text?: string) => {
		const its = text?.trim().replace(/[.,;:]+$/, '');
		const first = its && flat(its.split(/\s+/)[0]!);
		return its && first && its.length <= 48 && !things.has(first) && !names.includes(first) ? its : undefined;
	};
	const find = (look: RegExp) => {
		for (const one of all) for (const got of one.matchAll(look)) if (good(got[1])) return good(got[1]);
	};
	for (const one of all) {
		const rest = placeLabel.exec(one)?.[1] ?? '';
		const got = good(new RegExp(`^(?:el |la )?(${proper}|${address})`, 'u').exec(rest)?.[1] ?? new RegExp(`^${address}`, 'iu').exec(rest)?.[0]);
		if (got) return got;
	}
	return (
		find(new RegExp(String.raw`(?<![\p{L}])(?:[Bb]arrio|[Ss]ector|[Vv]ereda|[Mm]unicipio de|[Cc]iudad de|[Uu]rbanización|[Cc]onjunto)\s+(${proper})`, 'gu')) ??
		find(new RegExp(String.raw`(?<![\p{L}])(?:[Dd]omicilio|[Ee]nvío|[Dd]espacho|[Ff]lete)[^.\n;,]{0,20}?\s(?:a|en|hasta|para|hacia)\s+(${proper})`, 'gu')) ??
		find(new RegExp(String.raw`(?<![\p{L}])(?:[Ee]ntreg\p{L}+|[Ee]nvi\p{L}+|[Mm]and\p{L}+|[Ll]lev\p{L}+|[Ii]nstal\p{L}+)[^.\n;,]{0,20}?\s(?:a|en|hasta|hacia)\s+(${proper})`, 'gu')) ??
		find(new RegExp(String.raw`(?<![\p{L}])en\s+(${proper})`, 'gu')) ??
		// «Mesa negra, $255.000, Laureles»: un nombre propio suelto entre los demás datos.
		all.flatMap((one) => { const parts = partsOf(one); return parts.length > 2 || /\$/.test(parts[0] ?? '') ? parts.slice(1) : []; }).map((one) => (new RegExp(`^${proper}$`, 'u').test(one) ? good(one) : undefined)).find(Boolean) ??
		find(new RegExp(`(${address})`, 'giu'))
	);
}

/** De qué se habla y para dónde va, según lo que se contó. `names`, de quién: su nombre no es un sitio. */
export function gistIn(text: string, names: string[] = []): Gist {
	const all = sentences(text);
	const [what, where] = [whatIn(all, names), whereIn(all, names)];
	return { ...(what && { what }), ...(where && { where }) };
}

/** Si habla de más de una persona: lo que pidió una no vale por las demás. Un sitio no cuenta. */
export function isShared({ ask, title = '' }: { ask: string; title?: string }): boolean {
	const its = `x ${title} — ${ask}`.replace(new RegExp(String.raw`(?<![\p{L}])(?:en|hasta|hacia|para|barrio|sector)\s+${proper}`, 'gu'), ' ');
	const all = (its.match(/(?<=[\p{L}\p{N},;—] )\p{Lu}\p{L}{2,}(?:\s+\p{Lu}\p{L}+)*/gu) ?? []).map((one) => flat(one.split(/\s/)[0]!)).filter((one) => !things.has(one) && !topics.has(one));
	return new Set(all).size > 1;
}

const wordsOf = (text: string) => (flat(text).match(/\d+(?:[.,]\d+)*|\p{L}{3,}/gu) ?? []).filter((one) => !/^(?:con|para|por|del|las|los|una|uno)$/.test(one));
/** Si ya se lee en lo demás: casi todas sus palabras están. */
export function told(says: string, text: string): boolean {
	const [has, its] = [new Set(wordsOf(says)), wordsOf(text)];
	return its.length > 0 && its.filter((one) => has.has(one)).length / its.length >= 0.6;
}

/** Si la pregunta va de llevar o reservar algo: ahí hace falta saber qué, y para dónde. «El envío gratis» no es enviar. */
const moves = /(?<!\p{L})(?:(?:agend|despach|mand|program|reserv|instal|llev|entreg)\p{L}*|(?<!(?:el|los|un|del|al|de|por) )envi(?:o|ar\p{L}*|amos)(?!\p{L}))/u;
/** Lo que se manda por el chat no va a ningún sitio. */
const sent = /(?<!\p{L})(?:foto|video|catalogo|precio|mensaje|informacion|dato|link|enlace|cuenta|numero|direccion|ubicacion|cotizacion|factura|recibo|resumen|publicacion|correo|respuesta|recordatorio)/u;
/** Nombra lo que se decide: «agendo la mesa», y no «la agendo» ni «agendo la entrega». */
const named = /(?:agend|entreg|envi|despach|mand|llev|program|reserv|confirm|separ|apart|vend|fabri|instal)\p{L}*\s+(?:una?|el|la|los|las|su|sus|dos|tres|\d+)\s+(?!entrega|pedido|cita|visita|compra|orden|domicilio|envio|fecha|venta|instalacion)\p{Ll}{3,}/u;
/** «¿Le confirmo?», «¿La dejo?»: habla de algo que no nombra. «¿Qué color quiere para la silla?» sí lo nombra. */
const points = /(?<![\p{L}])(?:la|lo|le|los|las|les)\s+\p{L}+(?:o|mos)(?![\p{L}])/u;
/** Si por delante falta algo para decidir: qué es, o para dónde va si hay que llevarlo. */
export function isVague({ ask, title = '', hint = '' }: { ask: string; title?: string; hint?: string }, { what, where }: Gist): boolean {
	const its = flat(ask);
	const knows = !!what || named.test(its);
	if (moves.test(its) && !sent.test(its)) return !knows || !where;
	return !knows && ask.length <= 48 && (!hint || hint === title) && (points.test(its) || its.split(/\s+/).length < 3);
}
