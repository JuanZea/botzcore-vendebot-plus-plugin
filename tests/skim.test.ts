import { expect, test } from 'bun:test';
import { untold } from '../src/crm/protocol.ts';
import { asRead, clock, dayOf, heardIn, isNumber, keyOf, same, seenIn, sorting, type Row } from '../src/crm/skim.ts';

const now = new Date(2026, 11, 25, 16, 30).getTime();
const since = new Date(2026, 11, 25, 16, 0).getTime();
const row = (name: string, unread: number, time: string, muted = false): Row => ({ name, unread, time, muted });
const nuevos = { what: 'nuevos' as const, chats: [], since };
const none = () => false;

test('la hora de cada mensaje se entiende en 24 y en 12 horas', () => {
	expect(clock('16:20, 25/12/2026')).toBe(new Date(2026, 11, 25, 16, 20).getTime());
	expect(clock('4:20 p. m., 25/12/2026')).toBe(new Date(2026, 11, 25, 16, 20).getTime());
	expect(clock('12:05 a. m., 3/1/2026')).toBe(new Date(2026, 0, 3, 0, 5).getTime());
	expect(clock('')).toBeUndefined();
});
test('un número sin guardar se distingue de un nombre', () => {
	expect(isNumber('+57 323 555 0148')).toBe(true);
	expect(isNumber('Ana 2')).toBe(false);
	expect(isNumber('2026')).toBe(false);
	expect(same('+57 323 555 0148', { name: 'Ana', phone: '323 555 0148' })).toBe(true);
	expect(same('Ana Paz', { name: 'Ana Ruiz', phone: '323 555 0148' })).toBe(false);
});
test('desde ahora: abre números y conocidos que escriben después, y nada de antes', () => {
	const rows = [row('+57 323 555 0148', 1, '16:20'), row('+57 300 000 0000', 3, '15:10'), row('Mamá', 2, '16:25'), row('Ana Ruiz', 1, '16:22'), row('Promo', 9, '16:28', true), row('+57 311 111 1111', 1, 'ayer')];
	const got = sorting({ rows, reads: nuevos, knows: (name) => name === 'Ana Ruiz', now });
	expect(got.open).toEqual(['+57 323 555 0148', 'Ana Ruiz']);
	expect(got.skipped.map((one) => one.name)).toEqual(['Mamá']);
	expect(sorting({ rows, reads: nuevos, knows: none, ignored: ['Mamá'], now }).skipped.map((one) => one.name)).toEqual(['Ana Ruiz']);
});
test('con la lista ya vista, solo lo que cambió', () => {
	const rows = [row('+57 323 555 0148', 1, '16:20'), row('Mamá', 2, '16:25')];
	const seen = seenIn(asRead(rows, ['+57 323 555 0148']), []);
	expect(Object.keys(seen).some((key) => /mam/i.test(key))).toBe(false);
	expect(sorting({ rows: asRead(rows, ['+57 323 555 0148']), reads: nuevos, seen, knows: none, now })).toEqual({ open: [], skipped: [] });
	expect(sorting({ rows: [row('+57 323 555 0148', 1, '16:29')], reads: nuevos, seen, knows: none, now }).open).toEqual(['+57 323 555 0148']);
	// Lo que faltó por leer se vuelve a mirar.
	expect(seenIn(rows, ['+57 323 555 0148'])[keyOf('+57 323 555 0148')]).toBeUndefined();
});
test('solo los elegidos: ninguno más, aunque escriba', () => {
	const reads = { what: 'elegidos' as const, chats: ['Ana Ruiz'], since };
	expect(sorting({ rows: [row('Ana Ruiz', 0, 'ayer'), row('+57 323 555 0148', 1, '16:20'), row('Mamá', 1, '16:20')], reads, knows: none, now })).toEqual({ open: ['Ana Ruiz'], skipped: [] });
});
test('lo que llegó con Plus cerrado no se pierde al día siguiente', () => {
	const later = now + 24 * 60 * 60_000;
	expect(sorting({ rows: [row('+57 323 555 0148', 1, 'ayer')], reads: nuevos, seen: { otro: '0|1' }, knows: none, now: later }).open).toEqual(['+57 323 555 0148']);
	expect(sorting({ rows: [row('+57 323 555 0148', 1, 'miércoles')], reads: nuevos, seen: { otro: '0|1' }, knows: none, now: later }).open).toEqual([]);
	expect(dayOf('20/12/2026', now, false)).toBe(new Date(2026, 11, 20).getTime());
});
test('un mensaje ya registrado no se repite, y el que llegó antes de enviar no se pierde', () => {
	const heard = heardIn([
		{ id: 'a', out: false, text: 'Hola', at: '16:01, 25/12/2026', kind: 'text' },
		{ id: 'b', out: false, text: '¿Tienen?', at: '16:02, 25/12/2026', kind: 'text' },
		{ id: 'c', out: true, text: 'Claro, Ana', at: '16:03, 25/12/2026', kind: 'text' },
		{ id: 'd', out: true, text: '', at: '', kind: 'audio' },
		{ id: 'e', out: false, text: 'ok', at: '16:05, 25/12/2026', kind: 'text' }
	], now);
	const said = [
		{ id: '1', wa: 'a', by: 'cliente' as const, text: 'Hola' },
		{ id: '2', wa: 'c', by: 'yo' as const, text: 'Claro, *Ana*' },
		{ id: '3', by: 'yo' as const, text: '', media: [{ kind: 'audio' as const, seconds: 3, waves: [] }] }
	];
	const got = untold(said, heard);
	expect(got.news.map((one) => one.id)).toEqual(['b', 'e']);
	expect(got.met).toEqual([['3', 'd']]);
});
