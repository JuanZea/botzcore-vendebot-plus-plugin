// Lo mismo cambiado en dos sitios a la vez (el teléfono y el computador, o una persona y el bot que trabaja en otra pestaña),
// puesto de acuerdo. Se compara con cómo estaba la última vez que coincidieron: lo que solo cambió uno, vale; lo que cambiaron
// los dos, vale lo de aquí. En una lista, cada cosa se reconoce por lo suyo, y nadie pisa lo que añadió el otro.

type Plain = { [key: string]: unknown };
const isPlain = (value: unknown): value is Plain => typeof value === 'object' && value !== null && !Array.isArray(value);
/** Por qué se reconoce algo de una lista. */
const names = ['id', 'contact', 'site', 'channel'] as const;
const nameOf = (one: unknown): string | undefined => {
	if (!isPlain(one)) return;
	for (const name of names) if (typeof one[name] === 'string') return one[name] as string;
};

export function same(a: unknown, b: unknown): boolean {
	if (a === b) return true;
	if (Array.isArray(a)) return Array.isArray(b) && a.length === b.length && a.every((one, at) => same(one, b[at]));
	if (!isPlain(a) || !isPlain(b)) return false;
	const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
	for (const key of keys) if (!same(a[key], b[key])) return false;
	return true;
}

/** `base`, como estaba; `mine`, como está aquí; `theirs`, como está en el otro. */
export function merge<T>(base: T | undefined, mine: T, theirs: T): T {
	if (same(mine, theirs) || same(base, theirs)) return mine;
	if (same(base, mine)) return theirs;
	if (Array.isArray(mine) && Array.isArray(theirs)) {
		const all = [...mine, ...theirs, ...(Array.isArray(base) ? base : [])];
		// De textos sueltos (etiquetas, fotos): lo que quitó el otro se va, y lo que añadió se queda.
		if (all.length && all.every((one) => typeof one === 'string')) {
			const [was, ours, its] = [new Set(Array.isArray(base) ? base : []), new Set(mine), new Set(theirs)];
			return [...mine.filter((one) => its.has(one) || !was.has(one)), ...theirs.filter((one) => !ours.has(one) && !was.has(one))] as T;
		}
		if (!all.every((one) => nameOf(one) !== undefined)) return mine;
		const [was, ours, its] = [Array.isArray(base) ? base : [], mine, theirs].map((list) => new Map(list.map((one: unknown) => [nameOf(one)!, one])));
		const out: unknown[] = [];
		// El orden, el del otro; y lo que solo está aquí, donde estaba aquí.
		const order = [...its.keys()];
		let after = -1;
		for (const name of ours.keys()) {
			const at = order.indexOf(name);
			if (at >= 0) after = at;
			else order.splice(++after, 0, name);
		}
		for (const name of order) {
			const [b, m, t] = [was.get(name), ours.get(name), its.get(name)];
			if (m === undefined && t === undefined) continue;
			// Falta en uno: si el otro no lo tocó, es que se quitó; si lo cambió, se queda.
			if (m === undefined) {
				if (b === undefined || !same(b, t)) out.push(t);
			} else if (t === undefined) {
				if (b === undefined || !same(b, m)) out.push(m);
			} else out.push(merge(b, m, t));
		}
		// Lo que se dice va por su hora, venga de donde venga.
		if (out.every((one) => typeof (one as Plain).at === 'number' && 'by' in (one as Plain))) out.sort((a, b) => ((a as Plain).at as number) - ((b as Plain).at as number));
		return out as T;
	}
	if (isPlain(mine) && isPlain(theirs)) {
		const was: Plain = isPlain(base) ? base : {};
		const out: Plain = {};
		for (const key of new Set([...Object.keys(theirs), ...Object.keys(mine)])) {
			const value = merge(was[key], mine[key], theirs[key]);
			if (value !== undefined) out[key] = value;
		}
		return out as T;
	}
	return mine;
}
