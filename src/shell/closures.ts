import type { BotzcoreKit } from './plugin.ts';
import { defaults, validRules, type PendingRules } from '../lib/pending.ts';

type Page = Record<string, number>;
const name = (index: number) => `pendientes-cerrados-${index}`;
const settings = 'pendientes-ajustes';

// Solo los identificadores y fechas. Cada nombre de «kept» admite 16.000 caracteres.
// Las páginas son contiguas, incluso cuando la última reapertura deja una vacía.
export function closures(kept: BotzcoreKit['kept']) {
	async function read() {
		const pages: Page[] = [];
		for (;;) {
			const raw = await kept.get(name(pages.length));
			if (raw === undefined) return pages;
			const page = JSON.parse(raw);
			if (!page || typeof page !== 'object' || Array.isArray(page) || Object.values(page).some((at) => typeof at !== 'number')) {
				throw new Error('No se pudieron leer los cierres de pendientes.');
			}
			pages.push(page);
		}
	}
	const merged = (pages: Page[]): Page => Object.assign({}, ...pages);
	return {
		async rules(): Promise<PendingRules> {
			const raw = await kept.get(settings);
			if (raw === undefined) return { ...defaults };
			const rules = JSON.parse(raw);
			if (!validRules(rules)) throw new Error('No se pudieron leer los ajustes de pendientes.');
			return rules;
		},
		async configure(rules: PendingRules) {
			if (!validRules(rules)) throw new Error('Revisa los límites de prioridad y cantidad.');
			const value = JSON.stringify(rules);
			await kept.put(settings, value);
			if (await kept.get(settings) !== value) throw new Error('No se pudieron guardar los ajustes de pendientes.');
		},
		async list() {
			return merged(await read());
		},
		async mark(id: string, done: boolean) {
			// Vuelve a leer antes de guardar para conservar los cierres de otros supervisores.
			const pages = await read();
			let index = pages.findIndex((page) => Object.hasOwn(page, id));
			if (done && index < 0) {
				index = pages.findIndex((page) => JSON.stringify(page).length + id.length + 24 <= 16_000);
				if (index < 0) index = pages.push({}) - 1;
				pages[index][id] = Date.now();
			} else if (!done && index >= 0) delete pages[index][id];
			else return merged(pages);
			const value = JSON.stringify(pages[index]);
			await kept.put(name(index), value);
			// Algunas versiones del kit solo informan el rechazo en consola.
			if (await kept.get(name(index)) !== value) throw new Error('No se pudo guardar el cambio. Actualiza los pendientes e inténtalo de nuevo.');
			return merged(pages);
		}
	};
}
