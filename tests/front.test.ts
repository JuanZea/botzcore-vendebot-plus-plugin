import { expect, test } from 'bun:test';
import { gistIn, isShared, isVague, told } from '../src/crm/front';

test('dice qué es y para dónde, como lo contó el bot', () => {
	const all: [string, string[], string | undefined, string | undefined][] = [
		['Eva pidió una mesa negra de 1,40 por $255.000, con domicilio a Laureles. Falta la fecha.', ['eva'], 'Mesa negra de 1,40', 'Laureles'],
		['Eva: mesa negra 1.40 en dos partes, $195.000, Niquía (Bello). Espera desde el martes y ya aceptó el lunes', ['eva'], 'Mesa negra 1.40 en dos partes', 'Niquía (Bello)'],
		['Mesa negra 1.40 en dos partes, $195.000, Niquía (Bello). Espera desde el martes', [], 'Mesa negra 1.40 en dos partes', 'Niquía (Bello)'],
		['Pedido: silla gris\nValor: $180.000\nBarrio: Santa Fe de Antioquia\nFalta: la fecha', ['eva'], 'Silla gris', 'Santa Fe de Antioquia'],
		['Eva quiere que le entreguen el viernes en Envigado. Compró dos sillas y ya pagó.', ['eva'], 'Dos sillas', 'Envigado'],
		['Eva quiere cambiar la fecha y pidió descuento.', ['eva'], undefined, undefined],
		['Eva reservó corte y barba para el sábado.', ['eva'], 'Corte y barba', undefined],
		['Eva Prueba, mesa blanca $180.000, va para la Calle 45 # 12-30.', ['eva'], 'Mesa blanca', 'Calle 45 # 12-30'],
		['Eva paga en Nequi. Pregunta por WhatsApp si llega el Lunes.', ['eva'], undefined, undefined],
		['Domicilio: $20.000. Entrega: Lunes 28.', ['eva'], undefined, undefined]
	];
	for (const [text, names, what, where] of all) expect([text, gistIn(text, names)]).toEqual([text, { ...(what && { what }), ...(where && { where }) }]);
});
test('lo muy largo se corta por donde tiene sentido', () => {
	expect(gistIn('Eva pidió una mesa negra de comedor con cuatro sillas tapizadas en gris y banca, por $900.000').what).toBe('Mesa negra de comedor');
});
test('lo que ya se lee no se repite', () => {
	expect(told('Eva · Mesa negra 1,40, $255.000 con domicilio', 'Mesa negra 1,40')).toBe(true);
	expect(told('Eva ¿Qué día la agendo?', 'Mesa negra 1,40')).toBe(false);
	expect(told('¿Agendo la mesa de Eva en Laureles?', 'Laureles')).toBe(true);
});
test('se nota cuándo a una pregunta le falta qué es o para dónde va', () => {
	const eva = { title: 'Eva', hint: 'Eva' };
	expect(isVague({ ...eva, ask: '¿Qué día la agendo?' }, {})).toBe(true);
	expect(isVague({ ...eva, ask: '¿Qué día la agendo?' }, { what: 'Mesa negra' })).toBe(true);
	expect(isVague({ ...eva, ask: '¿Qué día la agendo?' }, { what: 'Mesa negra', where: 'Laureles' })).toBe(false);
	expect(isVague({ ...eva, ask: '¿Agendo la mesa para el viernes 3?' }, { where: 'Laureles' })).toBe(false);
	expect(isVague({ ...eva, ask: '¿Agendo la entrega para el viernes 3?' }, { where: 'Laureles' })).toBe(true);
	expect(isVague({ ...eva, ask: '¿Le confirmo?' }, {})).toBe(true);
	expect(isVague({ ask: '¿Le confirmo?', hint: 'Eva pide la silla gris en $90.000' }, {})).toBe(false);
	expect(isVague({ ask: '¿Qué color quiere Rosa para la silla?' }, {})).toBe(false);
	expect(isVague({ title: 'Envío de la silla', hint: 'Envío de la silla', ask: '¿Le ofrezco a Luis el envío gratis?' }, { what: 'Silla gris' })).toBe(false);
	expect(isVague({ ...eva, ask: '¿Sigo?' }, {})).toBe(true);
	expect(isVague({ ...eva, ask: '¿Le mando las fotos de la mesa?' }, {})).toBe(false);
	expect(isVague({ ...eva, ask: '¿Le envío la mesa el viernes 3?' }, {})).toBe(true);
	expect(isVague({ ask: '¿Quieres que revise las fotos del catálogo antes de publicarlas?' }, {})).toBe(false);
});
test('lo de uno no se da por lo de varios', () => {
	expect(isShared({ ask: '¿Confirmo y agendo a Eva y a Mara?' })).toBe(true);
	expect(isShared({ title: 'Eva y Luis', ask: '¿Los agendo?' })).toBe(true);
	expect(isShared({ title: 'Eva Prueba', ask: '¿Agendo a Eva para el lunes 28?' })).toBe(false);
	expect(isShared({ ask: '¿Agendo la mesa de Eva Prueba, en Laureles, para el viernes 3?' })).toBe(false);
	expect(isShared({ title: 'Envío de la silla', ask: '¿Le ofrezco a Luis el envío gratis?' })).toBe(false);
	expect(isShared({ title: 'Eva', ask: '¿Qué día la agendo?' })).toBe(false);
});
