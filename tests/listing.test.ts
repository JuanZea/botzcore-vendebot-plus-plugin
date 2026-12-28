import { expect, test } from 'bun:test';
import { answersOf, listed, listingOf, nameOf, recentOf, remembers } from '../src/crm/listing';

const answer = (it: unknown) => 'Aquí va.\n```crm\n' + JSON.stringify(it) + '\n```';

test('cada pendiente sale con lo suyo, y lo que no se entiende se deja fuera', () => {
	const got = listed(answer({ pendientes: [{ pregunta: '¿agendo a **Eva**?', contexto: 'Base 1,40, $180.000.', opciones: [], urgente: true }, { pregunta: '¿Qué color?', opciones: ['Negro', 'Café', 'Negro'] }, { pregunta: '¿Sigo?', opciones: ['Sí', 'No'] }, { pregunta: '' }, null, { pregunta: '¿Agendo a Eva?' }] }))!;
	expect(got).toEqual([
		{ ask: '¿Agendo a Eva?', hint: 'Base 1,40, $180.000', options: [], urgent: true },
		{ ask: '¿Qué color?', hint: '', options: ['Negro', 'Café'], urgent: false },
		{ ask: '¿Sigo?', hint: '', options: [], urgent: false }
	]);
});

test('no tener pendientes no es lo mismo que no contestar la lista', () => {
	expect(listed(answer({ pendientes: [] }))).toEqual([]);
	for (const one of ['No tengo nada', '```crm\n{"pendientes":[{"pregunta"', answer({ otra: 1 }), answer({ pendientes: 'uno' })]) expect(listed(one)).toBeUndefined();
	expect(listed('{"pendientes":[{"pregunta":"¿Sigo?"}]}')).toHaveLength(1);
});

test('de lo último va lo más nuevo, y no se pasa', () => {
	const said = Array.from({ length: 60 }, (_, at) => ({ by: at % 2 ? ('bot' as const) : ('person' as const), text: `Mensaje ${at} ${'x'.repeat(500)}` }));
	const got = recentOf(said);
	expect(got.length).toBeLessThan(15_000);
	expect(got).toContain('Tú: Mensaje 59');
	expect(got).not.toContain('Mensaje 2 ');
	expect(got.indexOf('Mensaje 58')).toBeLessThan(got.indexOf('Mensaje 59'));
	expect(listingOf('')).not.toContain('Lo último de tu Home:');
});

test('las respuestas dicen a qué van', () => {
	expect(answersOf([{ ask: '¿Agendo a Eva?', text: 'Sí, adelante.' }])).toBe('Sobre «¿Agendo a Eva?»: Sí, adelante.');
	expect(answersOf([{ ask: '¿Agendo a Eva?', text: 'Sí, adelante.' }, { ask: '¿Y a Sara?', text: 'No, por ahora no.' }])).toBe('Sobre lo que tenías pendiente:\n- ¿Agendo a Eva? Sí, adelante.\n- ¿Y a Sara? No, por ahora no.');
});

test('la misma pregunta se llama igual, aunque cambie una tilde', () => {
	expect(nameOf('b', '¿Agendo a Martín?')).toBe(nameOf('b', '¿agendo a Martin?'));
	expect(nameOf('b', '¿Agendo a Eva?')).not.toBe(nameOf('b', '¿Agendo a Ana?'));
});

test('lo que propone recordar no se repite: ya tiene su tarjeta', () => {
	for (const one of ['¿Apruebas guardar que no hay entregas domingos?', '¿Me autorizas a recordar el plazo?', '¿Puedo guardar esto en mi memoria?']) expect([one, remembers(one)]).toEqual([one, true]);
	for (const one of ['¿Apruebas el resumen de Mara?', '¿Le guardo una base a Eva?', '¿Le recuerdo a Sara la entrega?', '¿Apruebas el pedido de Eva?']) expect([one, remembers(one)]).toEqual([one, false]);
	expect(listingOf('')).toContain('guardar en tu memoria');
});
