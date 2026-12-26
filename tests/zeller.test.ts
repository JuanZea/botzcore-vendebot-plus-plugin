import { expect, test } from 'bun:test';
import { mediaOf } from '../src/crm/protocol';
import { sorting } from '../src/crm/skim';
import { carries } from '../src/crm/types';

const now = Date.parse('2026-12-26T15:00:00Z');
const row = (name: string, more = {}) => ({ name, unread: 0, time: '2026-12-26T14:58:00Z', tail: '9', said: 'hola', ...more });
const reads = { what: 'nuevos' as const, chats: [], since: Date.parse('2026-12-26T14:50:00Z') };

test('en Zeller se trae todo lo nuevo, también lo que ya vio o contestó alguien', () => {
	const rows = [row('Ana Ruiz', { unread: 2 }), row('Luis'), row('De ayer', { time: '2026-12-25T10:00:00Z' })];
	expect(sorting({ rows, reads, knows: () => false, all: true, free: true, missed: true, now }).open).toEqual(['Ana Ruiz', 'Luis']);
	expect(sorting({ rows, reads, knows: () => false, all: true, missed: true, now }).open).toEqual(['Ana Ruiz']);
});
test('lo que no cambió no se vuelve a pedir', () => {
	const rows = [row('Ana Ruiz')];
	const first = sorting({ rows, reads, knows: () => false, all: true, free: true, missed: true, now });
	expect(first.open.length).toBe(1);
	const { seenIn } = require('../src/crm/skim');
	expect(sorting({ rows, reads, seen: seenIn(rows, []), knows: () => true, all: true, free: true, now }).open).toEqual([]);
});
test('una foto con su imagen se ve, y sin ella se dice', () => {
	expect(mediaOf({ from: 'cliente', text: 'así', at: 1, kind: 'foto', src: 'x' }).media?.[0]).toEqual({ kind: 'foto', src: 'x' });
	expect(mediaOf({ from: 'cliente', text: 'así', at: 1, kind: 'foto' }).text).toBe('[Foto] así');
	expect(carries('Zeller')).toMatchObject({ voice: true, files: true, photos: false, hears: true });
});
