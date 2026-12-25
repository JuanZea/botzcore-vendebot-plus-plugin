// Cómo se dicen las cantidades y las fechas, igual en todas las pantallas.
const pesos = new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 });
const millions = new Intl.NumberFormat('es-CO', { maximumFractionDigits: 1 });
const weekday = new Intl.DateTimeFormat('es-CO', { weekday: 'long', day: 'numeric', month: 'long' });
const short = new Intl.DateTimeFormat('es-CO', { day: 'numeric', month: 'short' });

export const money = (much: number) => pesos.format(much);
/** Donde falta sitio: `$ 18,4 M`. */
export const brief = (much: number) => (much >= 1_000_000 ? `$\u00a0${millions.format(much / 1_000_000)}\u00a0M` : money(much));
export const today = () => weekday.format(new Date()).replace(/^./, (first) => first.toUpperCase());
export const date = (at: number) => short.format(at);

const midnight = (at: number) => new Date(at).setHours(0, 0, 0, 0);
/** Cuántos días faltan, contados en el calendario: menos de cero, vencido. */
export const daysTo = (at: number) => Math.round((midnight(at) - midnight(Date.now())) / 86_400_000);
export function due(at: number): string {
	const days = daysTo(at);
	if (days < -1) return `Venció hace ${-days} días`;
	return days === -1 ? 'Venció ayer' : days === 0 ? 'Hoy' : days === 1 ? 'Mañana' : date(at);
}
/** Cuánto dura algo, a ojo: «4 min», «3 h», «2 días». */
export function lasting(ms: number): string {
	const minutes = Math.max(1, Math.round(ms / 60_000));
	return minutes < 60 ? `${minutes}\u00a0min` : minutes < 48 * 60 ? `${Math.round(minutes / 60)}\u00a0h` : `${Math.round(minutes / 1440)}\u00a0días`;
}
export const plural = (many: number, one: string, more: string) => `${many} ${many === 1 ? one : more}`;

const clock = new Intl.DateTimeFormat('es-CO', { hour: 'numeric', minute: '2-digit' });
const long = new Intl.DateTimeFormat('es-CO', { day: 'numeric', month: 'long' });
export const hour = (at: number) => clock.format(at);
const week = new Intl.DateTimeFormat('es-CO', { weekday: 'long', day: 'numeric', month: 'short' });
/** Un día con su nombre: «lunes 28 de dic». */
export const dayNamed = (at: number) => week.format(at).replace(',', '');
/** El día y la hora de algo, que pasó o que viene: «Mañana, 9:00 a. m.». */
export function moment(at: number): string {
	const days = daysTo(at);
	const day = days === 0 ? 'Hoy' : days === 1 ? 'Mañana' : days === -1 ? 'Ayer' : dayNamed(at).replace(/^./, (first) => first.toUpperCase());
	return `${day}, ${hour(at)}`;
}
/** El día de algo que ya pasó. */
export function dayOf(at: number): string {
	const days = daysTo(at);
	return days === 0 ? 'Hoy' : days === -1 ? 'Ayer' : long.format(at);
}

/** Cómo se llama a alguien al hablar de él: por su primer nombre o, si solo se sabe su número, por el número entero. */
export const firstOf = (name: string) => (/^[+(]?\d/.test(name.trim()) ? name : name.split(' ')[0]);
