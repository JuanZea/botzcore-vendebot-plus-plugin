import { expect, test } from 'bun:test';
import { answering, report } from '../src/crm/protocol';
import { heardIn } from '../src/crm/skim';

test('en un grupo cada mensaje dice de quién es, y lo propio no', () => {
	const heard = heardIn([{ id: '1', out: false, text: 'sí queda', at: '', who: 'Carlos' }, { id: '2', out: true, text: 'gracias', at: '', who: 'X' }]);
	expect(heard.map((one) => one.who)).toEqual(['Carlos', undefined]);
});
test('una consulta a un grupo se entiende, y sin grupo o sin texto no vale', () => {
	const say = (one: object) => report('```crm\n' + JSON.stringify({ propuestas: [one] }) + '\n```')!.wishes;
	expect(say({ hace: 'consulta', grupo: 'Encargados', cliente: 'Ana', texto: '¿Queda doble?', porque: 'No lo sé' })).toEqual([{ by: 'No lo sé', who: 'Ana', does: 'consulta', group: 'Encargados', text: '¿Queda doble?' }]);
	expect(say({ hace: 'consulta', cliente: 'Ana', texto: 'hola' })).toEqual([]);
	expect(say({ hace: 'consulta', grupo: 'Encargados' })).toEqual([]);
});
test('solo se le habla de grupos a quien puede preguntar, y de la consulta cuando contestaron', () => {
	const chats = [{ name: 'Ana', lines: ['Cliente: ¿hay?'] }];
	const plain = answering({ name: 'WhatsApp', chats, answers: 'todos', groups: [] });
	expect(plain).not.toContain('consulta');
	expect(answering({ name: 'WhatsApp', chats, answers: 'todos', groups: ['Encargados'] })).toContain('«Encargados»');
	const back = answering({ name: 'WhatsApp', chats: [{ ...chats[0], asked: { group: 'Encargados', lines: ['Tú preguntaste: ¿hay?', 'Carlos: sí'] } }], answers: 'todos' });
	expect(back).toContain('<consulta grupo="Encargados">');
	expect(back).toContain('sin nombrar el grupo');
});
