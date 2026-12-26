import { expect, test } from 'bun:test';
import { choicesIn, pendingIn, saidIn, trailOf } from '../src/shell/asked';

const ask = { id: '01a2b26b-c15c-7285-a264-7242535c2911', prompt: '¿De qué tema?\n<!--botz:single:2-->\n- Recetas — Lo que más ven\n- **Viajes**', answer: null as string | null };
const turn = (entries: unknown[], closed = false) => ({ turn: 't1', closed, entries }) as never;

test('de una pregunta salen sus opciones, y el texto sin ellas', () => {
	expect(choicesIn(ask.prompt)).toEqual({ text: '¿De qué tema?', choices: { multiple: false, recommended: 1, options: [{ label: 'Recetas', detail: 'Lo que más ven' }, { label: 'Viajes' }] } });
	expect(choicesIn('Listo.')).toEqual({ text: 'Listo.' });
	// Sin la lista entera, o con varias preguntas juntas, se lee todo y se contesta escribiendo.
	expect(choicesIn('¿Cuál?\n<!--botz:single:0-->\n- Una')).toEqual({ text: '¿Cuál?\n- Una' });
	expect(choicesIn('Dos cosas\n<!--botz:group-->\nTema — ¿Cuál?\n<!--botz:single:0-->\n- A\n- B').choices).toBeUndefined();
});
test('se sabe cuál espera respuesta, y solo mientras contesta', () => {
	const talk = { spoken: [{ id: 'p1', by: 'person' }], replying: '', trail: trailOf(undefined, { question: 'p1', dialogue: turn([ask]) }) };
	expect(pendingIn(talk)).toEqual({ turn: 't1', id: ask.id });
	expect(pendingIn({ ...talk, replying: undefined })).toBeUndefined();
	expect(pendingIn({ ...talk, trail: { p1: turn([ask], true) } })).toBeUndefined();
	expect(pendingIn({ ...talk, trail: { p1: turn([{ ...ask, answer: 'Viajes' }]) } })).toBeUndefined();
	expect(pendingIn({ ...talk, spoken: [...talk.spoken, { id: 'p2', by: 'person' }] })).toBeUndefined();
});
test('lo de un turno acabado se encuentra por el mensaje que lo empezó', () => {
	expect(trailOf({ 'mensaje-del-bot': { question: 'p1', dialogue: turn([ask], true) } })?.p1?.entries).toHaveLength(1);
	expect(trailOf({ x: { question: 'p1' } })).toBeUndefined();
});
test('lo preguntado y lo contestado se leen en su orden', () => {
	const said = saidIn(turn([{ ...ask, answer: 'Viajes', after: 2 }, { id: 'x', prompt: null, answer: 'Que sean cortos' }]), 1000);
	expect(said.map((one) => [one.by, one.text])).toEqual([['bot', '¿De qué tema?'], ['person', 'Que sean cortos'], ['person', 'Viajes']]);
	expect(said[0]!.at).toBeGreaterThan(1.7e12);
	expect(said.every((one, nth) => !nth || one.at >= said[nth - 1]!.at)).toBe(true);
	expect(saidIn(undefined, 0)).toEqual([]);
});
