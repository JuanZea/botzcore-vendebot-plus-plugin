import { expect, test } from 'bun:test';
import { arrived } from '../src/crm/skim';
import type { Said } from '../src/crm/types';

const said = (id: string, by: string, text: string, more: Partial<Said> = {}) => ({ id, at: 1000, by, text, wa: `w${id}`, ...more }) as Said;
const ids = (all: [Said, string][]) => all.map(([one, got]) => [one.id, got]);

test('la marca de la lista vale para lo último, y para lo de antes', () => {
	const all = [said('1', 'yo', 'Buenas'), said('2', 'cliente', 'Hola'), said('3', 'yo', '¿Le sirve   mañana?')];
	expect(ids(arrived(all, { row: { said: '¿Le sirve mañana?', got: 'entregado' } }))).toEqual([['1', 'entregado'], ['3', 'entregado']]);
	expect(arrived(all, { row: { said: '¿Le sirve mañana?', got: 'enviado' } })).toEqual([]);
	expect(arrived(all, { row: { said: 'Otra cosa que se escribió en el teléfono', got: 'leido' } })).toEqual([]);
	expect(arrived([...all, said('4', 'cliente', 'Sí')], { row: { said: 'Sí', got: 'leido' } })).toEqual([]);
});

test('una marca no va hacia atrás, y lo que no ha salido no lleva ninguna', () => {
	const all = [said('1', 'yo', 'Uno', { got: 'leido' }), said('2', 'yo', 'Dos'), said('3', 'yo', 'Tres', { state: 'fallo' })];
	expect(ids(arrived(all, { raw: [{ id: 'w2', out: true, text: 'Dos', at: '', got: 'entregado' }] }))).toEqual([['2', 'entregado']]);
	expect(arrived(all, { row: { said: 'Tres', got: 'leido' } })).toEqual([]);
});

test('lo que se dio por leído y sigue en gris vuelve a entregado, sin tocar lo de antes', () => {
	const all = [said('1', 'yo', 'Uno', { got: 'leido' }), said('2', 'yo', 'Dos', { got: 'leido' })];
	expect(ids(arrived(all, { row: { said: 'Dos', got: 'entregado' } }))).toEqual([['2', 'entregado']]);
	expect(arrived(all, { row: { said: 'Dos', got: 'leido' } })).toEqual([]);
});

test('al abrir el chat, cada mensaje dice lo suyo', () => {
	const all = [said('1', 'yo', 'Uno'), said('2', 'yo', 'Dos')];
	const raw = (id: string, got: 'leido' | 'entregado') => ({ id, out: true, text: '', at: '', got });
	expect(ids(arrived(all, { raw: [raw('w1', 'leido'), raw('w2', 'entregado')] }))).toEqual([['1', 'leido'], ['2', 'entregado']]);
});

test('una foto recién enviada espera a que cambie la lista', () => {
	const all = [said('1', 'yo', '')];
	expect(arrived(all, { row: { said: 'Lo de antes', got: 'leido' } }, 5000)).toEqual([]);
	expect(ids(arrived(all, { row: { said: 'Foto', got: 'leido' } }, 20_000))).toEqual([['1', 'leido']]);
});
