import { expect, test } from 'bun:test';
import { renewed } from '../src/crm/renewed.ts';
import type { Data } from '../src/crm/types.ts';

test('lo de una versión de antes: solo sigue dentro lo que ya iba por la cuenta del negocio', () => {
	const reads = { what: 'elegidos', chats: ['Ana'], since: 5 };
	const old = { bots: [{ id: 'a', links: [{ channel: 'WhatsApp', inside: true, reads, quick: { on: true, seen: { x: '1' } } }, { channel: 'Messenger', inside: true, hold: true, reads }] }, { id: 'b', links: [{ channel: 'WhatsApp', inside: true, quick: { on: false } }] }, { id: 'c' }], chores: [{ id: '1', does: 'entrar' }, { id: '2', does: 'enviar' }] } as unknown as Data;
	const [a, b] = renewed(old).bots;
	expect(a.links![0]).toMatchObject({ inside: true, reads, quick: { on: true, seen: { x: '1' } } });
	expect(a.links![1]).toMatchObject({ inside: false, reads });
	expect('hold' in a.links![1]).toBe(false);
	expect(b.links![0].inside).toBe(false);
	expect(old.chores!.map((one) => one.id)).toEqual(['2']);
	expect(renewed(old)).toEqual(old);
});

test('a prueba, el bot se queda solo con los chats que ya contestaba', () => {
	const link = (more: object) => ({ channel: 'WhatsApp', inside: true, quick: { on: true }, on: true, test: true, only: ['Ana'], alone: false, ...more });
	const who = (id: string, name: string) => ({ id, name, channel: 'WhatsApp' });
	const make = (more: object) => ({ bots: [{ id: 'b', links: [link(more)] }], contacts: [who('1', 'Ana'), who('2', 'Luis')], talks: [{ contact: '1', who: 'b' }, { contact: '2', who: 'b' }] }) as unknown as Data;
	const owners = (data: Data) => renewed(data).talks.map((one) => one.who);
	expect(owners(make({}))).toEqual(['b', 'yo']);
	expect(owners(make({ test: false }))).toEqual(['b', 'b']);
	expect(owners(make({ on: false }))).toEqual(['yo', 'yo']);
	expect(owners(make({ owned: true }))).toEqual(['b', 'b']);
});
