import { expect, test } from 'bun:test';
import { briefIn, clipped, mentionsOf, partsAbout, subjectOf } from '../src/crm/context';
import { explained, explainingOf, listed, listingOf } from '../src/crm/listing';
import { duesIn, stepsOf } from '../src/crm/passed';

const told = `Atendí a cuatro clientes.

**Eva Prueba** pidió dos mesas negras por $255.000, con domicilio a Laureles.
Falta el número del apartamento.

- Luis quiere una silla gris y preguntó por el envío.
- Mara no contesta desde el viernes.

Quedan dos cosas.
<!--botz:group-->
Eva Prueba — ¿La confirmo para el lunes 28? Paga al recibir.
<!--botz:single:1-->
- Sí, adelante — La agendo en la ruta de la tarde
- No todavía — Le digo que espere

Envío de la silla — ¿Le ofrezco a Luis el envío gratis?
<!--botz:single:0-->
- Sí
- No`;

test('de un mensaje sale lo que habla de ese cliente, y nada de los demás', () => {
	const eva = partsAbout(told, subjectOf({ title: 'Eva Prueba', ask: '¿La confirmo?' }));
	expect(eva).toContain('dos mesas negras por $255.000');
	expect(eva).not.toMatch(/Luis|Mara|Quedan dos/);
	expect(partsAbout(told, subjectOf({ title: 'Envío de la silla', ask: '¿Le ofrezco a Luis el envío gratis?' }))).toBe('Luis quiere una silla gris y preguntó por el envío.');
	expect(partsAbout(told, subjectOf({ title: 'Sesión', ask: '¿Vuelvo a entrar a WhatsApp?' }))).toBe('');
});
test('un bloque con el nombre por título va entero', () => {
	expect(partsAbout('**Eva Prueba**\nPidió dos mesas.\nFalta el barrio.\n\n**Luis**\nPidió una silla.', subjectOf({ title: 'Eva Prueba', ask: '¿Sigo?' }))).toBe('Pidió dos mesas.\nFalta el barrio.');
});
test('lo que se guarda lleva su contexto, lo que dice de cada opción y cuál recomienda', () => {
	const [eva, luis] = duesIn('b', 'b', { id: 'ctx1', at: 1, text: told });
	expect(eva!.lead).toMatch(/^Eva Prueba pidió dos mesas[\s\S]*\nPaga al recibir\.$/);
	expect(eva).toMatchObject({ best: 'Sí, adelante', details: { 'Sí, adelante': 'La agendo en la ruta de la tarde', 'No todavía': 'Le digo que espere' } });
	expect(luis!.best).toBeUndefined();
	expect(stepsOf('b', told)![1]!.details).toBeUndefined();
});
test('de antes sale lo que se dijo de él, sin repetir ni pasar avisos', () => {
	const said = [
		{ id: '1', at: 1, by: 'bot' as const, text: 'Eva Prueba escribió: busca dos mesas para su local.\n\nLuis pregunta precios.' },
		{ id: '2', at: 2, by: 'person' as const, text: 'A Eva dale el domicilio gratis' },
		{ id: '3', at: 3, by: 'person' as const, text: 'Aviso: Eva Prueba', who: 'botzcore:desktop' },
		{ id: '4', at: 4, by: 'bot' as const, text: 'Eva Prueba pidió dos mesas negras.' },
		{ id: '5', at: 9, by: 'bot' as const, text: 'Eva ya pagó todo.' }
	];
	expect(mentionsOf(said, subjectOf({ title: 'Eva Prueba', ask: '¿La confirmo?' }), 8, 'Eva Prueba pidió dos mesas negras.')).toEqual([
		{ at: 2, by: 'person', text: 'A Eva dale el domicilio gratis' },
		{ at: 1, by: 'bot', text: 'Eva Prueba escribió: busca dos mesas para su local.' }
	]);
});
test('lo largo se corta por frases', () => {
	expect(clipped('Una frase entera. Otra que ya no cabe en el sitio.', 30)).toBe('Una frase entera.');
	expect(clipped('palabras y más palabras sin punto alguno', 20)).toBe('palabras y más…');
});
test('el caso contado por el bot se lee, y lo vacío no sale', () => {
	expect(briefIn({ pasa: 'Pidió **dos** mesas.', dijo: '«Para el lunes, por favor»', propone: '', si: 7 })).toEqual({ pasa: 'Pidió dos mesas.', dijo: 'Para el lunes, por favor' });
	expect(briefIn({ pasa: '' })).toBeUndefined();
	expect(explained('```crm\n{"detalle":{"pasa":"Pidió dos mesas.","si":"La agendo."}}\n```')).toEqual({ pasa: 'Pidió dos mesas.', si: 'La agendo.' });
	expect(explained('No sé más.')).toBeUndefined();
	const got = listed('```crm\n{"pendientes":[{"pregunta":"¿Agendo a Eva para el lunes 28?","contexto":"","fecha":"2026-12-28","detalle":{"pasa":"Pidió dos mesas."}},{"pregunta":"¿Llamo a Luis?","fecha":"2026-12-28 15:30"},{"pregunta":"¿Sigo?","fecha":"pronto"}]}\n```')!;
	expect(got[0]).toMatchObject({ limit: Number(new Date(2026, 11, 28, 23, 59, 59, 999)), brief: { pasa: 'Pidió dos mesas.' } });
	expect(got[1]!.limit).toBe(Number(new Date(2026, 11, 28, 15, 30)));
	expect(got[2]).not.toHaveProperty('limit');
});
test('al pedirle la lista sabe qué día es y qué hay ya en ella', () => {
	const now = Number(new Date(2026, 11, 28, 9));
	const asked = listingOf('', { now, had: [{ ask: 'Eva — ¿La confirmo para mañana?', at: Number(new Date(2026, 11, 27, 18)) }] });
	expect(asked).toMatch(/Hoy es lunes,? 28 de diciembre de 2026/);
	expect(asked).toMatch(/- \(domingo 27 de dic\.?\) Eva — ¿La confirmo para mañana\?/);
	expect(listingOf('')).not.toContain('Esto ya lo tengo');
	expect(explainingOf('¿La confirmo?', '', now)).toContain('«¿La confirmo?»');
});
test('un título de una palabra es un nombre, salvo que sea un tema', () => {
	const text = 'Atendí a tres.\n\n**Eva** pidió una mesa negra por $180.000, con domicilio a Laureles.\n\nSe cerró la sesión de WhatsApp.\n\nLuis pidió dos camas.';
	const of = (title: string, ask = '¿Qué día la agendo?') => partsAbout(text, subjectOf({ title, ask, text }));
	expect(of('Eva')).toBe('Eva pidió una mesa negra por $180.000, con domicilio a Laureles.');
	expect(of('Pedido de Eva')).toBe(of('Eva'));
	expect(of('Eva y Luis')).toContain('dos camas');
	expect(subjectOf({ title: 'Sesión', ask: '¿Vuelvo a entrar?', text }).names).toEqual([]);
	expect(subjectOf({ title: 'Barniz', ask: '¿Cuál uso?', text: 'Se acabó el barniz mate.' }).names).toEqual([]);
	expect(subjectOf({ title: 'Eva (Laureles)', ask: '¿La agendo?', text }).names).toEqual(['eva']);
});
