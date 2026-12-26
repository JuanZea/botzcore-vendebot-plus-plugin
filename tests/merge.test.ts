import { expect, test } from 'bun:test';
import { merge } from '../src/crm/merge.ts';

const base = { contacts: [{ id: 'a', name: 'Ana', phone: '' }], talks: [{ contact: 'a', who: 'yo', said: [{ id: '1', at: 1, by: 'cliente', text: 'Hola' }] }], tasks: [{ id: 't', done: false }, { id: 'u', done: false }] };
const copy = () => structuredClone(base);

test('lo que solo cambió uno, vale', () => {
	const [mine, theirs] = [copy(), copy()];
	mine.contacts[0].phone = '300';
	theirs.contacts[0].name = 'Ana Ruiz';
	expect(merge(base, mine, theirs).contacts[0]).toEqual({ id: 'a', name: 'Ana Ruiz', phone: '300' });
});
test('los mensajes de los dos lados quedan, por su hora', () => {
	const [mine, theirs] = [copy(), copy()];
	mine.talks[0].said.push({ id: '3', at: 3, by: 'yo', text: 'Dime' });
	theirs.talks[0].said.push({ id: '2', at: 2, by: 'cliente', text: '¿Están?' });
	expect(merge(base, mine, theirs).talks[0].said.map((one) => one.id)).toEqual(['1', '2', '3']);
});
test('lo que uno quitó se va, si el otro no lo cambió', () => {
	const [mine, theirs] = [copy(), copy()];
	mine.tasks.splice(0, 1);
	theirs.tasks[1].done = true;
	expect(merge(base, mine, theirs).tasks).toEqual([{ id: 'u', done: true }]);
	theirs.tasks[0].done = true;
	expect(merge(base, mine, theirs).tasks.map((one) => one.id)).toEqual(['t', 'u']);
});
test('si los dos cambian lo mismo, vale lo de aquí', () => {
	const [mine, theirs] = [copy(), copy()];
	mine.contacts[0].name = 'Ana M.';
	theirs.contacts[0].name = 'Ana R.';
	expect(merge(base, mine, theirs).contacts[0].name).toBe('Ana M.');
});
test('deshacer solo quita lo que se hizo, y lo que llegó después se queda', () => {
	const before = copy();
	const after = copy();
	after.tasks[0].done = true;
	const now = structuredClone(after);
	now.talks[0].said.push({ id: '9', at: 9, by: 'cliente', text: 'Nuevo' });
	const out = merge(after, now, before);
	expect(out.tasks[0].done).toBe(false);
	expect(out.talks[0].said).toHaveLength(2);
});

test('en una lista de textos queda lo que añadió cada uno, y se va lo que se quitó', () => {
	expect(merge(['mesa', 'silla'], ['mesa', 'silla', 'cama'], ['silla', 'sofá'])).toEqual(['silla', 'cama', 'sofá']);
	expect(merge(undefined, ['a'], ['b'])).toEqual(['a', 'b']);
	expect(merge(['a'], ['a', 'b'], [])).toEqual(['b']);
});
