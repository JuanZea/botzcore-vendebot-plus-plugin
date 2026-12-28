import { expect, test } from 'bun:test';
import { clarified, isStale, limitOf, redated, timingOf, todayIs } from '../src/crm/dated';

// Domingo 27 de diciembre de 2026, 6:40 de la tarde.
const sunday = new Date(2026, 11, 27, 18, 40).getTime();
const on = (day: number, hour = 9, month = 11, year = 2026) => new Date(year, month, day, hour).getTime();
const ask = (text: string, now: number) => redated(text, sunday, now, true);

test('el mismo día no se toca nada', () => {
	for (const text of ['¿La agendo para mañana, lunes 28?', '¿Se la envío hoy?', '¿El lunes?']) expect(ask(text, on(27, 23))).toBe(text);
});
test('lo de mañana, al día siguiente, es para hoy, se escriba como se escriba', () => {
	const now = on(28);
	expect(ask('¿Quieres que lo agende para mañana 28 lunes?', now)).toBe('¿Quieres que lo agende para hoy, lunes 28?');
	expect(ask('¿Lo agendo para mañana, lunes 28?', now)).toBe('¿Lo agendo para hoy, lunes 28?');
	expect(ask('¿Lo agendo para mañana lunes?', now)).toBe('¿Lo agendo para hoy, lunes 28?');
	expect(ask('¿Lo agendo para mañana (lunes 28 de diciembre)?', now)).toBe('¿Lo agendo para hoy (lunes 28 de diciembre)?');
	expect(ask('¿Lo agendo para mañana a las 3 p. m.?', now)).toBe('¿Lo agendo para hoy a las 3 p. m.?');
	expect(ask('Mañana entregamos. ¿Va?', now)).toBe('Hoy entregamos. ¿Va?');
	expect(ask('¿Lo dejo para pasado mañana?', now)).toBe('¿Lo dejo para mañana?');
});
test('cuando ya pasó se dice qué día era', () => {
	const now = on(29);
	expect(ask('¿Lo agendo para mañana 28 lunes?', now)).toBe('¿Lo agendo para el lunes 28?');
	expect(ask('¿Se la envío hoy mismo?', on(28))).toBe('¿Se la envío el domingo 27?');
	expect(ask('¿Confirmo la entrega de mañana?', now)).toBe('¿Confirmo la entrega del lunes 28?');
	expect(ask('¿Paso la cita a mañana?', now)).toBe('¿Paso la cita al lunes 28?');
	expect(ask('¿Lo agendo para el lunes?', on(28))).toBe('¿Lo agendo para el lunes 28?');
	expect(ask('¿Lo agendo para el jueves?', on(28))).toBe('¿Lo agendo para el jueves?');
	expect(ask('¿Abro los lunes?', on(28))).toBe('¿Abro los lunes?');
});
test('en lo que cuenta, hoy fue ayer', () => {
	expect(redated('Hoy pidió dos mesas y mañana recibe.', sunday, on(28))).toBe('Ayer pidió dos mesas y hoy recibe.');
	expect(redated('Vino ayer.', sunday, on(28))).toBe('Vino el sábado 26.');
});
test('la mañana no es el día siguiente', () => {
	for (const text of ['¿Le llega en la mañana?', '¿Llamo a las 9 de la mañana?', 'Escribió esta mañana.', '¿Va por la mañana?']) expect(ask(text, on(28))).toBe(text);
	expect(ask('¿Va mañana por la mañana?', on(28))).toBe('¿Va hoy por la mañana?');
});
test('si dice qué día es, vale ese aunque se equivoque de palabra', () => {
	// Escrito pasada la medianoche del 28, contando desde el 27.
	const late = on(28, 0);
	expect(redated('¿Lo agendo para mañana, lunes 28?', late, on(29), true)).toBe('¿Lo agendo para el lunes 28?');
	expect(timingOf(limitOf('¿Lo agendo para mañana, lunes 28?', late), on(28))?.state).toBe('hoy');
});
test('si la palabra y el día no cuadran, no se adivina', () => expect(ask('¿Lo agendo para mañana, sábado 9?', on(28))).toBe('¿Lo agendo para mañana, sábado 9?'));
test('se sabe si es para hoy o si ya pasó, también por la hora', () => {
	const state = (text: string, now: number) => timingOf(limitOf(text, sunday), now)?.state;
	expect(state('¿Lo agendo para mañana 28 lunes?', on(27, 20))).toBeUndefined();
	expect(state('¿Lo agendo para mañana 28 lunes?', on(28))).toBe('hoy');
	expect(state('¿Lo agendo para mañana 28 lunes?', on(29))).toBe('tarde');
	expect(state('¿Lo agendo para mañana a las 3 p. m.?', on(28, 14))).toBe('hoy');
	expect(state('¿Lo agendo para mañana a las 3 p. m.?', on(28, 16))).toBe('tarde');
	expect(state('¿Lo agendo para el lunes 28 o el martes 29?', on(29))).toBe('hoy');
	expect(state('¿Lo agendo para el 2 de enero?', on(2, 9, 0, 2027))).toBe('hoy');
	expect(state('¿Le cobro la compra del 20 de diciembre?', on(29))).toBeUndefined();
	expect(state('¿Qué color le ofrezco?', on(29))).toBeUndefined();
});
test('al contestar otro día se aclara de qué día se hablaba', () => {
	const text = '¿Lo agendo para mañana 28 lunes?';
	const of = (now: number, yes = true) => clarified(text, sunday, now, limitOf(text, sunday), yes);
	expect(of(on(27, 20))).toBe('');
	expect(of(on(28))).toBe('(Me lo preguntaste el domingo 27: «mañana» era el lunes 28, que es hoy.)');
	expect(of(on(29))).toBe('(Me lo preguntaste el domingo 27: «mañana» era el lunes 28, y esa fecha ya pasó. No lo hagas con la fecha vieja: dime primero cuál propones.)');
	expect(of(on(29), false)).toBe('(Me lo preguntaste el domingo 27: «mañana» era el lunes 28, y esa fecha ya pasó.)');
	expect(clarified('¿Qué color?', sunday, on(29), undefined, true)).toBe('');
	expect(clarified('¿Lo agendo para el lunes 28?', sunday, on(28), limitOf('¿Lo agendo para el lunes 28?', sunday), true)).toBe('');
	expect(clarified('¿Va hoy a las 7 p. m.?', sunday, on(27, 20), limitOf('¿Va hoy a las 7 p. m.?', sunday), true)).toMatch(/^\(Me lo preguntaste a las 6:40 .* y esa fecha ya pasó\. No lo hagas/);
});
test('un mensaje para un cliente escrito ayer no se cambia: se avisa', () => {
	expect(isStale('Mañana te lo llevamos', sunday, on(28))).toBe(true);
	expect(isStale('Mañana te lo llevamos', sunday, on(27, 22))).toBe(false);
	expect(isStale('Buenos días por la mañana', sunday, on(28))).toBe(false);
});
test('hoy se dice entero', () => expect(todayIs(on(28, 15))).toMatch(/^lunes,? 28 de diciembre de 2026, 3:00/));
