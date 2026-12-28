import { expect, test } from 'bun:test';
import { factsIn, hintOf, plainOf, questionIn, sideOf, tight } from '../src/crm/asking';

test('una pregunta que pide permiso se contesta con Sí o No, con lo de antes a mano', () => {
	const got = questionIn('Escribió un cliente nuevo y ya le contesté. Falta el barrio.\n\nNo veo más mensajes nuevos de clientes.\n\nSigue pendiente tu respuesta sobre las entregas de mañana, lunes 28: **¿confirmo y agendo a Eva y a Sara, y a Mara cuando apruebe el resumen?**')!;
	expect([got.kind, got.offer]).toEqual(['sino', false]);
	expect(got.ask).toBe('¿confirmo y agendo a Eva y a Sara, y a Mara cuando apruebe el resumen?');
	expect(got.lead).toContain('Sigue pendiente tu respuesta');
	expect(got.lead).not.toContain('**');
});

test('lo que se dice después de preguntar no la tapa, si es poco', () => {
	expect(questionIn('¿confirmo y agendo a Eva? Si quieres, también se lo ofrezco a Ana.')!.kind).toBe('sino');
	expect(questionIn(`¿Confirmo? ${'Y te cuento todo lo demás que hice. '.repeat(12)}`)).toBeUndefined();
});

test('un ofrecimiento lo es, y lo que pide un dato no se contesta con un Sí', () => {
	expect(questionIn('El dibujo sigue ahí. ¿Quieres que lo guarde también como imagen?')).toMatchObject({ kind: 'sino', offer: true });
	expect(questionIn('Listo.\n\n¿Quieres que te diga qué cuesta cada uno?')).toMatchObject({ kind: 'sino', offer: true });
	for (const one of ['¿Cuál es el barrio?', '¿Y para qué día sería?', '¿A qué hora paso?', 'Entonces, ¿cuánto le cobro?', '¿Por dónde empiezo?', '¿Con quién lo agendo?']) expect([one, questionIn(one)!.kind]).toEqual([one, 'abierta']);
});

test('entre dos cosas no hay un Sí que valga; «o no» sí lo tiene', () => {
	expect(questionIn('¿Lo entrego el lunes o el martes?')!.kind).toBe('abierta');
	expect(questionIn('¿Lo publico o no?')!.kind).toBe('sino');
});

test('las opciones que marca el bot mandan', () => {
	const both = questionIn('¿Envío el pedido?\n\n<!--botz:single:1-->\n- Sí, envíalo — Sale hoy\n- No, espera')!;
	expect(both).toMatchObject({ kind: 'sino', yes: 'Sí, envíalo', no: 'No, espera', ask: '¿Envío el pedido?' });
	const many = questionIn('¿Qué color?\n\n<!--botz:single:0-->\n- Rojo\n- Azul\n- Verde')!;
	expect([many.kind, many.options]).toEqual(['elegir', ['Rojo', 'Azul', 'Verde']]);
	expect(questionIn('¿Cuáles?\n\n<!--botz:multi:0-->\n- Sí\n- No')!.kind).toBe('elegir');
});

test('sin pregunta no hay nada pendiente', () => {
	for (const one of ['Hecho. Ya quedó agendado.', '', 'Le pregunté: «¿Para qué barrio sería?». ' + 'Mientras contesta, dejo todo listo y sigo con los demás pedidos del día. '.repeat(4)]) expect(questionIn(one)).toBeUndefined();
});

test('de qué lado cae una respuesta', () => {
	expect(['Sí, confírmalo', 'Dale', 'si', 'Aprobar'].map(sideOf)).toEqual(['yes', 'yes', 'yes', 'yes']);
	expect(['No, espera', 'Todavía no', 'Cancelar'].map(sideOf)).toEqual(['no', 'no', 'no']);
	expect(['Nota', 'Silla roja', 'Mañana', 'Sillas'].map(sideOf)).toEqual([undefined, undefined, undefined, undefined]);
});

test('el texto queda limpio para leerlo en una tarjeta', () => {
	expect(plainOf('## Hoy\n- **Uno** y `dos`\n1. [tres](https://a.co)\n\n\n\nfin _suave_')).toBe('Hoy\nUno y dos\ntres\n\nfin suave');
});

test('los datos sueltos salen del párrafo de la pregunta, y no se repiten', () => {
	const got = questionIn('Le di el precio a Julia, $100.000, con entrega el martes 29.\n\nSigue pendiente lo de mañana, lunes 28: ¿confirmo y agendo a Eva?')!;
	expect(factsIn(got.lead, got.ask)).toEqual([{ kind: 'dia', text: 'Lunes 28' }]);
	expect(factsIn('El pedido sale a las 3 p. m. por $280.000.', '¿Lo envío?')).toEqual([{ kind: 'hora', text: '3 p. m.' }, { kind: 'dinero', text: '$280.000' }]);
	expect(factsIn('Es para el lunes 28.', '¿Lo dejo para el lunes 28?')).toEqual([]);
	// De dos precios no se sabe cuál es: ninguno.
	expect(factsIn('Hay una de $100.000 y otra de $160.000.', '¿Le ofrezco la primera?')).toEqual([]);
	expect(factsIn('Trabajo por la mañana.', '¿Sigo?')).toEqual([]);
	expect(factsIn('', '¿Sigo?')).toEqual([]);
});

test('la pregunta va sin muletillas', () => {
	expect(tight('¿Entonces, confirmo a Eva?')).toBe('¿Confirmo a Eva?');
	expect(tight('¿confirmo a Eva?')).toBe('¿Confirmo a Eva?');
	expect(tight('¿Y para qué día?')).toBe('¿Para qué día?');
});

test('una pregunta corta lleva delante lo que la explica', () => {
	expect(hintOf('Ya lo llamé. El domiciliario pide $18.000.', '¿Le confirmo?')).toBe('El domiciliario pide $18.000');
	expect(hintOf('Las 12 fotos quedaron listas en la carpeta.', '¿Quieres que también las suba al catálogo?')).toBe('Las 12 fotos quedaron listas en la carpeta');
	expect(hintOf('Sale a las 3 p. m. con Mara.', '¿Le aviso?')).toBe('Sale a las 3 p. m. con Mara');
	expect(hintOf('Algo de antes.', '¿Confirmo y agendo a Eva y a Sara, y a Mara cuando apruebe el resumen?')).toBe('');
	expect(hintOf('', '¿Sigo?')).toBe('');
});

test('un salto de línea escrito a mano no se lee', () => {
	expect(plainOf('Otro precio</br>\nescríbemelo<br/>aquí')).toBe('Otro precio\n\nescríbemelo\naquí');
});
test('si la frase de antes no dice de quién y su párrafo sí, va el párrafo', () => {
	expect(hintOf('Rosa Prueba pidió la silla del comedor. Falta el barrio.', '¿La agendo?')).toBe('Rosa Prueba pidió la silla del comedor. Falta el barrio');
	expect(hintOf('Rosa Prueba pidió la silla del comedor. Falta el barrio.', '¿Agendo a Rosa?')).toBe('Falta el barrio');
	expect(hintOf('Todo listo por hoy. Falta el barrio.', '¿La agendo?')).toBe('Falta el barrio');
});
