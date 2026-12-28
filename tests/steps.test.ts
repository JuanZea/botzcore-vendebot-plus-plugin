import { expect, test } from 'bun:test';
import { stepsIn } from '../src/shell/asked';

const group = `Quedan tres cosas.
<!--botz:group-->
Eva Prueba — ¿La confirmo y agendo para mañana? Son dos mesas por $255.000 y solo puede recibir después de las 6:00 p. m.
<!--botz:single:1-->
- Sí, adelante — La agendo con esa hora en la nota.
- No para mañana — Le propongo otro día.

Luis y Ana — ¿Qué les digo?
<!--botz:single:0-->
- Que esperen
- Que vengan
- Que les llamo`;

test('cada pregunta sale con su nombre y sus opciones', () => {
	const steps = stepsIn(group)!;
	expect(steps.map((one) => one.title)).toEqual(['Eva Prueba', 'Luis y Ana']);
	expect(steps[0]!.text).toStartWith('¿La confirmo y agendo para mañana? Son dos mesas');
	expect(steps[0]!.choices.options.map((one) => one.label)).toEqual(['Sí, adelante', 'No para mañana']);
	expect(steps[1]!.choices.options).toHaveLength(3);
});
test('si una no está entera, no vale ninguna', () => {
	expect(stepsIn(group.replace('- Que esperen\n', '').replace('- Que vengan\n', ''))).toBeUndefined();
	expect(stepsIn(group.replace('Luis y Ana — ', ''))).toBeUndefined();
	expect(stepsIn(group.replace('Luis y Ana', 'Eva Prueba'))).toBeUndefined();
	expect(stepsIn('Quedan tres cosas.')).toBeUndefined();
	expect(stepsIn('¿Confirmo?\n<!--botz:single:0-->\n- Sí\n- No')).toBeUndefined();
});
