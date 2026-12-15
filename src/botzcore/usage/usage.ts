import type { Filled, Limit, Spent, Usage } from '../../shell/botzcore.d.ts';

const numbers = new Intl.NumberFormat('es', { maximumFractionDigits: 2 });
const dollars = new Intl.NumberFormat('es', { style: 'currency', currency: 'USD', currencyDisplay: 'code', maximumFractionDigits: 4 });
const percent = new Intl.NumberFormat('es', { style: 'percent', maximumFractionDigits: 1 });
const date = new Intl.DateTimeFormat('es', { dateStyle: 'medium', timeStyle: 'short' });

export const count = (value: number) => numbers.format(value);
export const cost = (value: number) => value > 0 && value < 0.0001 ? 'menos de 0,0001 USD' : dollars.format(value);
export const share = (value: number) => value > 0 && value < 0.001 ? 'menos del 0,1 %' : percent.format(value);
export const valid = (value?: number | null): value is number => value != null && Number.isFinite(value) && value >= 0;
export const tokens = ({ input, cacheRead, cacheWrite, output }: Spent) => input + cacheRead + cacheWrite + output;
export const replies = (value: number) => `${count(value)} ${value === 1 ? 'respuesta' : 'respuestas'}`;

export function daily(usage: Usage, measure: (spent: Spent) => number) {
	const totals = new Map<number, number>();
	// El motor manda el comienzo de cada hora. Se agrupa por la fecha que tiene esa hora en este equipo.
	for (const hour of usage.hours) {
		const day = new Date(hour.at).setHours(0, 0, 0, 0);
		totals.set(day, (totals.get(day) ?? 0) + measure(hour));
	}
	const short = new Intl.DateTimeFormat('es', { day: 'numeric', month: 'short' });
	const full = new Intl.DateTimeFormat('es', { dateStyle: 'long' });
	return [...totals].sort(([a], [b]) => a - b).map(([at, value]) => ({
		key: String(at), label: short.format(at), title: full.format(at), values: { total: value }
	}));
}

export function limitName(name: string) {
	if (name === 'premium_interactions') return 'Créditos del mes';
	const [, span, model] = /^Current (week|session)(?: \((.+)\))?$/.exec(name) ?? [];
	if (!span) return name;
	const title = span === 'week' ? 'Semanal' : 'Sesión actual';
	return model ? `${title} · ${model === 'all models' ? 'todos los modelos' : model}` : title;
}

export function resetOf({ resets }: Limit) {
	if (!resets) return undefined;
	// Codex da segundos y Copilot una fecha ISO. Claude Code ya dice la hora con la zona del equipo que responde.
	const when = /^\d{9,}$/.test(resets) ? Number(resets) * 1_000 : /^\d{4}-\d{2}-\d{2}T/.test(resets) ? Date.parse(resets) : NaN;
	return Number.isFinite(new Date(when).getTime()) ? date.format(when) : resets;
}

/** El resumen de Claude Code viene de /context; Codex y Copilot envían los dos números por separado. */
export function contextOf(filled: Filled) {
	if (filled.busy) return undefined;
	const read = (said: string) => {
		const [, number, unit] = /^~?\s*(\d[\d,]*(?:\.\d+)?)\s*([km])?$/i.exec(said.trim()) ?? [];
		return number ? Math.round(Number(number.replaceAll(',', '')) * (unit?.toLowerCase() === 'm' ? 1_000_000 : unit ? 1_000 : 1)) : undefined;
	};
	const found = filled.said && /\*\*Tokens:\*\*\s*([^/\n]+?)\s*\/\s*([^\s(]+)/.exec(filled.said);
	const used = filled.used ?? (found ? read(found[1]) : undefined);
	const window = filled.window ?? (found ? read(found[2]) : undefined);
	if (!valid(used) && !(valid(window) && window > 0)) return undefined;
	return { used: valid(used) ? used : undefined, window: valid(window) && window > 0 ? window : undefined, fresh: filled.fresh || filled.lost };
}
