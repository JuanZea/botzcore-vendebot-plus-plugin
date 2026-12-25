import { expect, test } from 'bun:test';
import { aboutCatalog, amount, before, hearing, lately, listing, marked, mediaOf, nameIn, recalling, report, reviewing, spoken, unheard, wantsScreen, when, within, type Heard } from '../src/crm/protocol.ts';

const say = (data: unknown, before = 'Listo.') => `${before}\n\n\`\`\`crm\n${JSON.stringify(data)}\n\`\`\``;

test('lee lo que un bot encontró en un canal', () => {
	const got = report(say({ sesion: 'abierta', cuenta: '+57 300', chats: [{ nombre: ' Ana  Ruiz ', mensajes: [{ de: 'cliente', texto: '¿Hay sillas?', hora: '2026-12-20T10:03' }, { de: 'cliente', texto: '¿?', hora: '2026-12-20T10:03' }, { de: 'negocio', texto: 'Sí', hora: '2099-01-01T10:00' }], molestia: 140, respuesta: 'Sí, hay 4.' }] }), when('2026-12-25T12:00'))!;
	expect(got.inside).toBe(true);
	expect(got.chats[0].name).toBe('Ana Ruiz');
	expect(got.chats[0].level).toBe(100);
	const at = got.chats[0].heard.map((one) => one.at);
	expect(at[1]).toBeGreaterThan(at[0]);
	expect(at[2]).toBe(when('2026-12-25T12:00')!);
});
test('lo que no se entiende no rompe nada', () => {
	expect(report('Sin bloque')).toBeUndefined();
	expect(report('```crm\n{roto\n```')).toBeUndefined();
	expect(report(say([1, 2]))).toBeUndefined();
	expect(report(say({ chats: 'x', propuestas: [{ hace: 'borrar todo' }, null, { hace: 'mover', cliente: 'Ana', etapa: 'luna' }] }))).toEqual({ chats: [], wishes: [] });
});
test('las propuestas, con cantidades y fechas como se dicen aquí', () => {
	const { wishes } = report(say({ propuestas: [{ hace: 'catálogo', producto: 'Silla', precio: '$ 1.200.000' }, { hace: 'pedido', cliente: 'Ana', productos: [{ nombre: 'Silla', cantidad: 2 }], fecha: '2027-01-05' }, { hace: 'mover', cliente: 'Ana', etapa: 'Negociación' }] }))!;
	expect(wishes[0]).toMatchObject({ does: 'catalogo', change: { price: 1_200_000 } });
	expect(wishes[1]).toMatchObject({ does: 'pedido', items: [{ name: 'Silla', many: 2 }] });
	expect(wishes[2]).toMatchObject({ does: 'mover', to: 'negociacion' });
	expect(amount('12.500')).toBe(12_500);
	expect(amount('12,5')).toBe(12.5);
	expect(amount('gratis')).toBeUndefined();
});
test('la persona no ve el bloque, ni a medio escribir', () => {
	expect(spoken(say({ a: 1 }))).toBe('Listo.');
	expect(spoken('Listo.\n```crm\n{"prop')).toBe('Listo.');
});
const by = (from: Heard['from'], text: string, kind?: string): Heard => ({ from, text, at: 1, ...(kind && { kind }) });
test('de lo leído, solo lo que no estaba', () => {
	const said = [{ by: 'cliente', text: 'Hola' }, { by: 'nora', text: 'Hola, ¿qué buscas?' }, { by: 'cliente', text: 'Sillas, 4' }];
	expect(unheard(said, [by('cliente', 'hola'), by('negocio', 'Hola qué buscas'), by('cliente', 'Sillas 4'), by('cliente', '¿Hay?')]).map((one) => one.text)).toEqual(['¿Hay?']);
	expect(unheard(said, [by('cliente', 'Sillas, 4')])).toEqual([]);
	expect(unheard(said, [by('cliente', 'Otra cosa')])).toHaveLength(1);
	expect(unheard([], [by('cliente', 'Hola')])).toHaveLength(1);
	expect(unheard([...said, { by: 'cliente', text: 'ok' }], [by('cliente', 'ok'), by('cliente', 'ok')])).toHaveLength(1);
});
test('un «ok» de ahora no es el de esta mañana', () => {
	const hour = 3_600_000;
	const said = [{ by: 'cliente', text: 'ok', at: hour }, { by: 'nora', text: 'Va en camino', at: 2 * hour }];
	expect(unheard(said, [{ from: 'cliente', text: 'ok', at: 5 * hour, timed: true }])).toHaveLength(1);
	expect(unheard(said, [{ from: 'cliente', text: 'ok', at: hour, timed: true }])).toHaveLength(0);
	expect(unheard(said, [{ from: 'cliente', text: 'ok', at: 5 * hour }])).toHaveLength(0);
});
test('un audio ya registrado no entra dos veces', () => {
	const audio = by('cliente', 'Quiero dos', 'audio');
	const had = { by: 'cliente', ...mediaOf(audio) };
	expect(unheard([had], [audio])).toEqual([]);
	expect(mediaOf(by('cliente', 'una sala', 'foto')).text).toBe('[Foto] una sala');
});
test('las reglas que puso el CRM se distinguen de las de la persona', () => {
	expect(marked('[Catálogo] «Silla»: $ 10.')).toBe(true);
	expect(marked('Saluda siempre')).toBe(false);
	const many = Array.from({ length: 400 }, (_, at) => ({ id: `${at}`, name: `Producto número ${at}`, group: '', price: 1000 * at, about: 'x'.repeat(300), photos: [] }));
	const tries = aboutCatalog('Catálogo', many);
	expect(tries.at(-1)!.join('\n').length).toBeLessThan(18_000);
	expect(tries.at(-1)!.join()).toContain('Producto número 399');
});
test('encuentra a alguien por su nombre, y si no está, a nadie', () => {
	const all = [{ name: 'Ana Ruiz' }, { name: 'Andrés' }];
	expect(nameIn(all, 'andres')?.name).toBe('Andrés');
	expect(nameIn(all, 'Ana')?.name).toBe('Ana Ruiz');
	expect(nameIn(all, 'Pedro')).toBeUndefined();
});

test('entiende al bot que pide su navegador', () => {
	const asks = 'Necesito mi escritorio, que está inactivo. ¿Lo activas?\n\n<!--botz:desktop-->';
	expect(wantsScreen(asks)).toBe(true);
	expect(wantsScreen('Escribe `<!--botz:desktop-->` al final.')).toBe(false);
	expect(wantsScreen(say({ sesion: 'cerrada' }))).toBe(false);
	expect(spoken(asks)).toBe('Necesito mi escritorio, que está inactivo. ¿Lo activas?');
	expect(spoken('¿Cuál?\n<!--botz:single:1-->\n- Una\n- Otra')).toBe('¿Cuál?\n\n- Una\n- Otra');
});

test('solo abre los chats que se eligieron', () => {
	const chat = (name: string, at: number, phone = '') => ({ name, phone, heard: [{ from: 'cliente' as const, text: 'Hola', at, timed: true }] });
	const chosen = { what: 'elegidos' as const, chats: ['ana ruíz', '+57 300 123 4567'], since: 0 };
	expect(within(chosen, chat('Ana Ruiz', 5))).toBe(true);
	expect(within(chosen, chat('300 1234567', 5))).toBe(true);
	expect(within(chosen, chat('Prima', 5))).toBe(false);
	const since = when('2026-12-25T12:00')!;
	const news = { what: 'nuevos' as const, chats: [], since };
	expect(within(news, chat('Luis', since - 3_600_000))).toBe(false);
	expect(within(news, chat('Luis', since + 5000))).toBe(true);
	const text = reviewing({ reads: chosen, channel: 'WhatsApp', name: 'WhatsApp Web', url: 'https://web.whatsapp.com', known: [], answers: 'nadie' });
	expect(text).toContain('Abre solo estos chats, y ninguno más: «ana ruíz», «+57 300 123 4567»');
	expect(text).not.toContain('15 chats');
});

test('la lista de pendientes se mira sin abrir ningún chat', () => {
	expect(listing({ name: 'WhatsApp Web', url: 'https://web.whatsapp.com' })).toContain('No abras ninguno');
	const got = report('```crm\n{"sesion":"abierta","pendientes":[{"nombre":"Ana  Ruiz","sinleer":"3","hora":"ayer"},{"nombre":""},{"nombre":"Luis"}]}\n```');
	expect(got?.pending).toEqual([{ name: 'Ana Ruiz', unread: 3, when: 'ayer' }, { name: 'Luis', unread: 1 }]);
	expect(got?.chats).toEqual([]);
});

test('el historial va delante, sin repetir y en su orden', () => {
	const at = when('2026-12-25T10:00')!;
	const said = [{ by: 'cliente' as const, text: 'Quiero dos', at }, { by: 'yo' as const, text: 'Claro', at: at + 1000 }];
	const heard: Heard[] = [
		{ from: 'cliente', text: 'Hola', at: when('2026-12-20T09:00')!, timed: true },
		{ from: 'negocio', text: 'Buenas', at: at + 9_999_999 },
		{ from: 'cliente', text: 'Quiero dos', at, timed: true },
		{ from: 'negocio', text: 'Claro', at: at + 1000, timed: true }
	];
	const got = before(said, heard);
	expect(got.map((one) => one.text)).toEqual(['Hola', 'Buenas']);
	expect(got[0].at).toBe(when('2026-12-20T09:00')!);
	expect(got[1].at).toBeLessThan(at);
	expect(got[1].at).toBeGreaterThan(got[0].at);
	expect(before(said, heard.slice(2))).toEqual([]);
	expect(recalling({ name: 'WhatsApp Web', url: 'https://web.whatsapp.com', to: 'Ana', phone: '', first: 'Quiero dos', at })).toContain('no abras otros');
});

test('un número nuevo se abre, y lo que se deja sin abrir se dice', () => {
	const base = { channel: 'WhatsApp' as const, name: 'WhatsApp Web', url: 'https://web.whatsapp.com', known: [], answers: 'nadie' as const };
	const news = reviewing({ ...base, reads: { what: 'nuevos', chats: [], since: 0 }, ignored: ['Mamá'] });
	expect(news).toContain('es un posible cliente: ábrelo');
	expect(news).toContain('ni los pongas en «sinAbrir»: «Mamá»');
	expect(reviewing({ ...base, reads: { what: 'elegidos', chats: ['Ana'], since: 0 } })).not.toContain('sinAbrir');
	const got = report('```crm\n{"sesion":"abierta","chats":[],"sinAbrir":[{"nombre":"Juan  Paz","hora":"5:31","motivo":"parece personal"},{"nombre":""}]}\n```');
	expect(got?.skipped).toEqual([{ name: 'Juan Paz', at: new Date().setHours(5, 31, 0, 0), why: 'parece personal' }]);
});

test('de una nota de voz se guarda lo que dice, y ya escrita no se vuelve a pedir', () => {
	expect(report('Tienes dos.\n```crm\n{"oido":"¿Cuántos pedidos hay?"}\n```')?.heard).toBe('¿Cuántos pedidos hay?');
	expect(hearing()).toContain('"oido"');
	expect(hearing('Hola')).not.toContain('"oido"');
});

test('de lo que no abrió solo cuenta lo que llegó después de activar la lectura', () => {
	const now = new Date(2026, 11, 25, 6, 30).getTime();
	const since = new Date(2026, 11, 25, 6, 0).getTime();
	const got = report('```crm\n{"sesion":"abierta","atrasado":"Sincronización en pausa","sinAbrir":[{"nombre":"A","hora":"5:40"},{"nombre":"B","hora":"6:12 a. m."},{"nombre":"C","hora":"ayer"},{"nombre":"D","hora":"2026-12-25T06:20"},{"nombre":"E","hora":"2026-12-24"}]}\n```', now)!;
	expect(lately({ what: 'nuevos', chats: [], since }, got.skipped!).map((one) => one.name)).toEqual(['B', 'D']);
	expect(got.late).toBe('Sincronización en pausa');
});

test('pide su pantalla aunque deje un bloque detrás', () => {
	expect(wantsScreen('¿Lo activas?\n<!--botz:desktop-->\n```crm\n{"oido":"Abre WhatsApp"}\n```')).toBe(true);
	expect(wantsScreen('Hecho.\n```crm\n{"oido":"Hola"}\n```')).toBe(false);
});
