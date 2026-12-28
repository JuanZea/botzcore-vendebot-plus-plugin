import { expect, test } from 'bun:test';
import { Histories } from '../src/crm/history';
import { join } from '../src/crm/twins';
import type { Data, Room, Talk } from '../src/crm/types';

const chat = (): Talk => ({
	contact: 'ana', who: 'yo', unread: 1,
	said: [{ id: '1', by: 'cliente', text: 'Hola', at: 100 }, { id: '2', by: 'yo', text: 'Buenos días', at: 101 }]
});

test('leer y marcar un chat no recorre los mensajes reactivos', () => {
	const histories = new Histories();
	const original = chat();
	const current = structuredClone(original);
	Object.defineProperty(current.said[0], 'text', { get() { throw new Error('Se leyó el historial'); } });
	histories.load(current, original);
	current.unread = 0;
	current.favorite = true;
	expect(JSON.parse(histories.write([current]))).toEqual([{ ...original, unread: 0, favorite: true }]);
});

test('las marcas, los mensajes anteriores y las sustituciones de igual longitud llegan a la copia', () => {
	const histories = new Histories();
	const talk = chat();
	histories.load(talk, structuredClone(talk));
	const check = () => expect(histories.write([talk])).toEqual(JSON.stringify([talk]));
	check();
	talk.said[1].got = 'leido';
	talk.touched = 102;
	check();
	talk.said.unshift({ id: '0', by: 'yo', text: '¿Estás?', at: 99 });
	check();
	talk.said = [{ ...talk.said[0], text: '¿Sigues ahí?' }, ...talk.said.slice(1)];
	check();
	talk.said.push({ id: '3', by: 'cliente', text: 'Sí', at: 103 });
	check();
	talk.said = [];
	check();
});

test('una copia anterior del equipo no cambia cuando llega la respuesta', () => {
	const histories = new Histories();
	const room: Room = { id: 'b', bots: ['b'], said: [{ id: '1', by: 'yo', text: 'Hola', at: 1 }] };
	histories.load(room, structuredClone(room));
	const before = histories.write([room]);
	room.said.push({ id: '2', by: 'b', text: 'Hola', at: 2 });
	expect(histories.write([room])).toBe(JSON.stringify([room]));
	expect(JSON.parse(before)[0].said).toHaveLength(1);
});

test('al juntar contactos, también cambia la referencia en un mensaje del equipo ya guardado', () => {
	const histories = new Histories();
	const room: Room = { id: 'b', bots: ['b'], said: [{ id: '1', by: 'yo', text: 'Mira esto', at: 1, about: { contact: 'a', name: 'Ana', said: [] } }] };
	const data: Data = {
		contacts: ['a', 'b'].map((id) => ({ id, name: 'Ana', channel: 'WhatsApp', phone: '', email: '', company: '', since: 1 })),
		rooms: [room], talks: [], bots: [], deals: [], tasks: [], events: [], proposals: []
	};
	histories.load(room, structuredClone(room));
	join(data, 'a', 'b');
	expect(JSON.parse(histories.write([room]))[0].said[0].about.contact).toBe('b');
});
