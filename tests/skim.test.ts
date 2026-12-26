import { expect, test } from 'bun:test';
import { untold } from '../src/crm/protocol.ts';
import { asRead, clock, dayOf, heardIn, isNumber, keyOf, late, renamed, same, seenIn, sorting, unopened, type Row } from '../src/crm/skim.ts';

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
test('las horas de Facebook e Instagram, en español y en inglés', () => {
	const at = (...one: [number, number, number, number, number]) => new Date(...one).getTime();
	expect(clock('27 de mayo de 2026, 11:58 pm', now)).toBe(at(2026, 4, 27, 23, 58));
	expect(clock('May 27, 2026, 11:58 PM', now)).toBe(at(2026, 4, 27, 23, 58));
	expect(clock('ayer a las 9:05 a. m.', now)).toBe(at(2026, 11, 24, 9, 5));
	expect(clock('Hoy a las 4:20 p. m.', now)).toBe(at(2026, 11, 25, 16, 20));
	expect(clock('9:40 p. m.', now)).toBe(at(2026, 11, 24, 21, 40));
	expect(clock('mié 8:00 a. m.', now)).toBe(at(2026, 11, 23, 8, 0));
	expect(clock('2026-12-25T10:00:00.000Z', now)).toBe(Date.parse('2026-12-25T10:00:00.000Z'));
});
test('en una hora relativa, la duda cuenta como de antes', () => {
	expect(dayOf('5 min', now, true)).toBe(now - 5 * 60_000);
	expect(dayOf('2 h', now, false)).toBe(now - 3 * 3_600_000);
	expect(dayOf('ahora', now, true)).toBe(now);
	expect(dayOf('3 sem', now, true)).toBe(now - 3 * 604_800_000);
});
test('fuera de WhatsApp abre todo lo nuevo, y que pase el tiempo no es nuevo', () => {
	const fila = (name: string, unread: number, time: string, tail?: string): Row => ({ name, unread, time, ...(tail && { tail }) });
	const first = [fila('Luis', 1, '3 h', 'a'), fila('Marta', 1, '1 min', 'b')];
	expect(sorting({ rows: first, reads: { ...nuevos, since: now - 600_000 }, knows: none, now, all: true }).open).toEqual(['Marta']);
	const seen = seenIn(asRead(first, ['Marta']), []);
	const later = (rows: Row[]) => sorting({ rows, reads: { ...nuevos, since: now - 600_000 }, seen, knows: none, now: now + 60_000, all: true }).open;
	expect(later([fila('Luis', 1, '4 h', 'a'), fila('Marta', 0, '2 min', 'b')])).toEqual([]);
	expect(later([fila('Luis', 1, '4 h', 'a'), fila('Marta', 1, 'ahora', 'c')])).toEqual(['Marta']);
});
test('la seña que cambia de un día a otro no se guarda', () => {
	const [one, two] = heardIn([{ id: 'visible:ab', out: false, text: 'Hola', at: '', kind: 'texto' }, { id: 'id:1', out: true, text: 'Buenas', at: '', kind: 'texto' }] as Parameters<typeof heardIn>[0]);
	expect(one.id).toBeUndefined();
	expect(two.id).toBe('id:1');
});
test('en WhatsApp, lo nuevo del chat abierto se nota sin que salga como sin leer', () => {
	const fila = (unread: number, time: string, tail?: string, typing?: boolean): Row => ({ name: 'Ana', unread, time, ...(tail && { tail }), ...(typing && { typing }) });
	const look = (row: Row, seen: ReturnType<typeof seenIn>) => sorting({ rows: [row], reads: { ...nuevos, since: now - 86_400_000 }, seen, knows: () => true, now }).open;
	const seen = seenIn([fila(0, '4:20 p. m.', 'a')], []);
	expect(look(fila(0, '4:20 p. m.', 'a'), seen)).toEqual([]);
	expect(look(fila(0, '4:20 p. m.', 'b'), seen)).toEqual(['Ana']);
	expect(look(fila(0, '4:21 p. m.', 'a'), seen)).toEqual(['Ana']);
	// Mientras escribe, la fila dice eso: ni se abre ni se olvida cómo estaba.
	const typing = fila(0, '4:20 p. m.', 'z', true);
	expect(look(typing, seen)).toEqual([]);
	expect(seenIn([typing], [], seen)).toEqual(seen);
	// La seña que dejó la 0.8.0, sin huella: no se vuelve a abrir lo que ya se había visto.
	expect(look(fila(0, '4:20 p. m.', 'a'), seenIn([fila(0, '4:20 p. m.')], []))).toEqual([]);
});
test('quien se deja sin abrir sale con lo último que dice, al día, y se va al traerlo', () => {
	const fila = (name: string, unread: number, time: string, said: string): Row => ({ name, unread, time, said, tail: said });
	const { skipped } = sorting({ rows: [fila('Mamá', 1, '16:29', 'llámame')], reads: nuevos, knows: none, now });
	expect(skipped).toMatchObject([{ name: 'Mamá', said: 'llámame', unread: 1 }]);
	const next = (had: typeof skipped, rows: Row[], more = {}) => unopened({ had, fresh: [], rows, read: [], groups: [], lost: new Map(), now, ...more });
	expect(next(skipped, [fila('Mamá', 2, '16:30', '¿estás?')])).toMatchObject([{ said: '¿estás?', unread: 2 }]);
	expect(next(skipped, [fila('Mamá', 0, '16:29', 'llámame')])).toMatchObject([{ said: 'llámame', unread: 0, at: skipped[0].at }]);
	const wanted = [{ ...skipped[0], wanted: true }];
	expect(next(wanted, [])[0].wanted).toBe(true);
	expect(next(wanted, [], { read: ['Mamá'] })).toEqual([]);
	expect(next(wanted, [], { read: ['Mamá'], groups: ['Mamá'] })[0]).toMatchObject({ group: true });
	expect(next(wanted, [], { lost: new Map([['Mamá', 'No se pudo']]) })[0]).toMatchObject({ why: 'No se pudo' });
	expect('wanted' in next(wanted, [], { read: ['Mamá'], groups: ['Mamá'] })[0]).toBe(false);
});
test('la primera vez que se abre un chat, solo lo nuevo: lo de antes se trae si se pide', () => {
	const at = (h: number, m: number) => new Date(now).setHours(h, m, 0, 0);
	const one = (text: string, when: number, from: 'cliente' | 'negocio' = 'cliente') => ({ id: text, from, text, at: when, timed: true });
	const all = [one('de ayer', at(8, 0)), one('ya', at(8, 5), 'negocio'), one('hola', at(16, 29) + 1), one('¿estás?', at(16, 30))];
	const said = (heard: typeof all) => heard.map((it) => it.text);
	expect(said(late(all, at(16, 29) + 40_000) as typeof all)).toEqual(['hola', '¿estás?']);
	// Lo que estaba sin leer también es nuevo, aunque se notara después.
	expect(said(late(all, at(16, 30), 2) as typeof all)).toEqual(['hola', '¿estás?']);
	expect(said(late(all, at(20, 0)) as typeof all)).toEqual(['¿estás?']);
	expect(late([], 0)).toEqual([]);
});

test('un número al que WhatsApp le pone nombre se mira, y nadie más', () => {
	const row = (name: string, more = {}) => ({ name, unread: 1, time: '10:00', tail: `t-${name}`, ...more });
	const number = '+57 300 000 0001';
	const mine = [{ name: number, phone: number }];
	const list = [number, 'Mamá', 'Luis', 'Eva', 'Leo'];
	const seen = Object.fromEntries(list.map((name) => [keyOf(name), `1|t-${name}|10:00`]));
	const others = list.slice(1).map((name) => row(name));
	const look = (rows: ReturnType<typeof row>[], before = list, ignored?: string[]) => renamed({ before, rows, seen, mine, ignored });
	// Dice lo mismo que decía el número, aunque Plus se acabe de abrir.
	expect(look([row('Camas', { tail: `t-${number}` }), ...others], [])).toEqual(['Camas']);
	// Llegó algo a la vez que cambió.
	expect(look([row('Camas'), ...others])).toEqual(['Camas']);
	expect(look([row('Camas'), ...others], list, ['camas'])).toEqual([]);
	// Alguien nuevo, con el número todavía ahí.
	expect(look([row('Tía'), row(number), ...others])).toEqual([]);
	// El número era de los últimos: se fue porque entró otro.
	expect(look([row('Tía'), ...others], ['Mamá', 'Luis', 'Eva', number])).toEqual([]);
	// Dos nuevos y un solo número que falta: no se sabe.
	expect(look([row('Tía'), row('Primo'), ...others])).toEqual([]);
});

test('lo que la persona ya leyó en su teléfono, o escribió ella, también sale', () => {
	const at = (h: number, m: number) => new Date(2026, 11, 25, h, m).getTime();
	const reads = { what: 'nuevos' as const, chats: [], since: at(17, 0) };
	const one = (name: string, time: string, tail: string, unread = 0) => ({ name, unread, time, tail, said: tail });
	const old = [one('Eva', '16:00', 'aaaa'), one('Luis', '15:00', 'bbbb')];
	const seen = seenIn(old, []);
	const look = (rows: Row[], more = {}) => sorting({ rows, reads, seen, knows: none, now: at(19, 52), ...more });
	expect(look([one('Eva', '19:51', 'cccc'), old[1]])).toMatchObject({ open: [], skipped: [{ name: 'Eva', unread: 0 }] });
	// Un número sin guardar es un posible cliente aunque ya esté leído.
	expect(look([one('+57 323 555 0148', '19:51', 'cccc')]).open).toEqual(['+57 323 555 0148']);
	// Lo que ya se había visto y no se enseñó sale una vez, desde que se empezó a leer.
	const lost = [one('Eva', '18:37', 'cccc'), old[1]];
	expect(look(lost, { seen: seenIn(lost, []) }).skipped).toEqual([]);
	expect(look(lost, { seen: seenIn(lost, []), missed: true })).toMatchObject({ open: [], skipped: [{ name: 'Eva', from: reads.since }] });
	// A medianoche «18:37» pasa a «ayer», y no llegó nada.
	const next = at(19, 52) + 86_400_000;
	expect(look([one('Eva', 'Ayer', 'cccc'), one('Luis', 'Ayer', 'bbbb')], { seen: seenIn(lost, []), now: next })).toEqual({ open: [], skipped: [] });
	expect(look([one('Otra', 'Ayer', 'dddd')], { now: next, missed: true })).toEqual({ open: [], skipped: [] });
	// En Messenger, a quien la persona escribe no se le abre: se enseña.
	expect(look([one('Eva', '19:51', 'cccc')], { all: true })).toMatchObject({ open: [], skipped: [{ name: 'Eva' }] });
});
