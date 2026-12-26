import { expect, test } from 'bun:test';
import { join, knownBy, twins } from '../src/crm/twins';
import type { Data } from '../src/crm/types';

const who = (id: string, name: string, phone = '', since = 1) => ({ id, name, phone, since, company: '', email: '', channel: 'WhatsApp' as const });
const said = (id: string, at: number, by: 'cliente' | 'yo', text: string, wa?: string) => ({ id, at, by, text, ...(wa && { wa }) });
const data = (): Data =>
	({
		bots: [{ id: 'b', links: [{ channel: 'WhatsApp', only: ['+57 300 000 0001'], reads: { what: 'elegidos', chats: ['+57 300 000 0001'], since: 0 } }] }],
		contacts: [who('n', '+57 300 000 0001', '+57 300 000 0001', 1), who('c', 'Camas Prueba', '', 2), who('x', 'Otra persona', '', 3)],
		talks: [
			{ contact: 'n', who: 'b', unread: 1, older: true, said: [said('1', 10, 'cliente', 'Hola', 'w1'), said('2', 20, 'yo', 'Buenas')] },
			{ contact: 'c', who: 'yo', unread: 1, favorite: true, said: [said('3', 10, 'cliente', 'Hola', 'w1'), said('4', 30, 'cliente', '¿Precio?', 'w2')] },
			{ contact: 'x', who: 'yo', unread: 0, said: [said('5', 10, 'cliente', 'Hola', 'w9')] }
		],
		deals: [{ id: 'd', contact: 'c' }],
		tasks: [],
		events: [],
		proposals: [{ id: 'p', contact: 'c' }],
		chores: [{ id: 'q', does: 'contestar', contacts: ['c', 'n'] }]
	}) as unknown as Data;

test('quien pasó de salir por su número a salir por su nombre es uno solo', () => {
	const all = data();
	expect(twins(all)).toEqual([['c', 'n']]);
	join(all, 'c', 'n');
	expect(all.contacts.map(({ id, name, phone }) => [id, name, phone])).toEqual([['n', 'Camas Prueba', '+57 300 000 0001'], ['x', 'Otra persona', '']]);
	const talk = all.talks.find((one) => one.contact === 'n')!;
	expect(talk.said.map((one) => one.text)).toEqual(['Hola', 'Buenas', '¿Precio?']);
	expect([talk.who, talk.unread, talk.favorite, all.talks.length]).toEqual(['b', 1, true, 2]);
	expect([all.deals[0].contact, (all.proposals[0] as { contact?: string }).contact]).toEqual(['n', 'n']);
	expect((all.chores![0] as { contacts: string[] }).contacts).toEqual(['n']);
	expect(all.bots[0].links![0].only).toEqual(['+57 300 000 0001', 'Camas Prueba']);
	expect(twins(all)).toEqual([]);
});

test('decir lo mismo, o tener otro número, no los hace la misma persona', () => {
	const all = data();
	all.talks[1].said = [said('3', 10, 'cliente', 'Hola', 'w7')];
	expect(twins(all)).toEqual([]);
	const other = data();
	other.contacts[1].phone = '+57 300 000 0002';
	expect(twins(other)).toEqual([]);
	const named = data();
	Object.assign(named.contacts[0], { name: 'Ana', phone: '' });
	expect(twins(named)).toEqual([]);
});

test('un chat que cambió de nombre se reconoce por sus mensajes', () => {
	const find = (name: string, phone: string, ids: string[]) => knownBy(data(), { name, phone, channel: 'WhatsApp' }, new Set(ids))?.id;
	expect(find('Camas Nuevas', '', ['w0', 'w1'])).toBe('n');
	expect(find('Camas Nuevas', '', ['w0'])).toBeUndefined();
	expect(find('Camas Nuevas', '', [])).toBeUndefined();
	expect(find('+57 300 000 0002', '+57 300 000 0002', ['w1'])).not.toBe('n');
});
