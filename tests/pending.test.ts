import { expect, test } from 'bun:test';
import type { Talk } from '../src/kit.ts';
import { byCustomer, channelReply, defaults, forCustomer, guidance, requests } from '../src/lib/pending.ts';
import { closures } from '../src/shell/closures.ts';

function conversation(...messages: string[]): Talk {
	const spoken = messages.map((text, i) => ({ id: 'm' + i, by: i % 2 ? 'bot' as const : 'person' as const, text, at: i + 1 }));
	const thread = spoken.filter((line) => line.by === 'person').map((line) => ({ ...line, from: 'customer' as const }));
	return {
		bot: 'bot', session: 'chat', created: 0, name: 'Canal · Ana', read: true, spoken,
		via: { name: 'Ana', plugin: 'canal', label: 'Canal', icon: '', sends: true, thread }
	};
}

const question = '¿Cuánto vale el envío? | Ciudad: Pasto';
const reply = 'Te confirmo.\n@equipo: ' + question;
const original = conversation('¿Me lo envían?', reply);
const task = requests(original, {})[0];

test('extrae cada nota del bot, aunque sea un borrador, e ignora repeticiones abiertas y texto del cliente', () => {
	const talk = conversation('@equipo: no soy el bot', reply + '\n@equipo: Cambio de talla', 'Hola', reply);
	const items = requests(talk, {});
	expect(items.map((item) => item.id)).toEqual(['m1.0', 'm1.1']);
	expect(items[0].customer).toBe('@equipo: no soy el bot');
	expect(requests(talk, { 'm1.1': 17 }).filter((item) => !item.closed)).toHaveLength(1);
	talk.via!.name = 'Prueba del bot (sin envío)';
	expect(requests(talk, {})).toHaveLength(0);
});

test('el borrador del supervisor sigue pendiente hasta enviarse y las notas quedan fuera del texto al cliente', () => {
	const talk = conversation('Hola', reply, guidance(task, '  $20.000  '), 'Vale $20.000.\n@equipo: Confirmar fecha');
	talk.via!.suggested = { ...talk.spoken[3], from: 'bot' };
	const [item, other] = requests(talk, {});
	expect(item.answer).toBe('$20.000');
	expect(item.closed).toBeUndefined();
	expect(forCustomer(item.draft!.text)).toBe('Vale $20.000.');
	expect(other.text).toBe('Confirmar fecha');
	delete talk.via!.suggested;
	talk.via!.delivered = ['m3'];
	expect(requests(talk, {})[0].closed).toBe(4);
});

test('un fallo o un mensaje posterior no cierra el caso ni ofrece una respuesta ajena', () => {
	const failed = conversation('Hola', reply, guidance(task, 'Sí'));
	expect(requests(failed, {})[0].closed).toBeUndefined();
	const talk = conversation('Hola', reply, guidance(task, 'Sí'), 'Sí', 'Otra duda', 'Otra respuesta');
	talk.via!.suggested = { ...talk.spoken[5], from: 'bot' };
	const [item] = requests(talk, {});
	expect(item.closed).toBeUndefined();
	expect(item.draft).toBeUndefined();
});

test('la respuesta de WhatsApp resuelve la pregunta correspondiente y permite una consulta igual más tarde', () => {
	const team = `[Tu equipo responde a lo que le preguntaste («${question}»): «$10.000». Con eso, contéstale ahora al cliente lo que quedó pendiente.]`;
	const talk = conversation('Hola', reply + '\n@equipo: Reclamo', team, 'Vale $10.000.', 'Otra compra', reply);
	expect(requests(talk, {}).map((item) => item.closed)).toEqual([4, undefined, undefined]);
});

test('los cierres del negocio sobreviven a una recarga, se pueden deshacer y se verifica la escritura', async () => {
	const data = new Map<string, string>();
	const kept = {
		get: async (key: string) => data.get(key),
		put: async (key: string, value: string) => { data.set(key, value); },
		drop: async (key: string) => { data.delete(key); }
	};
	await closures(kept).mark(task.id, true);
	expect((await closures(kept).list())[task.id]).toBeGreaterThan(0);
	await closures(kept).mark(task.id, false);
	expect(await closures(kept).list()).toEqual({});
	await expect(closures({ ...kept, put: async () => {} }).mark(task.id, true)).rejects.toThrow('No se pudo guardar');
});

test('agrupa por contacto dentro de su canal y conserva separados a los homónimos', () => {
	const ana = conversation('Hola', reply);
	const otro = conversation('Hola', '@equipo: Otra compra');
	otro.session = 'otra';
	const groups = () => byCustomer([...requests(ana, {}), ...requests(otro, {})], defaults, 2);
	expect(groups()).toHaveLength(2);
	ana.via!.handle = 'Ana';
	otro.via!.handle = ' ana ';
	expect(groups()[0].cases).toHaveLength(2);
	otro.via!.label = 'Otro canal';
	expect(groups()).toHaveLength(2);
});

test('puntúa según la espera del asunto abierto más antiguo y actualiza la etiqueta al resolver', () => {
	const talk = conversation('Hola', reply + '\n@equipo: Talla\n@equipo: Color');
	const active = requests(talk, {});
	const after = (minutes: number) => byCustomer(active, defaults, task.at + minutes * 60_000)[0];
	expect(after(14)).toMatchObject({ score: 60, multiple: true });
	expect(after(15).score).toBe(65);
	expect(after(60).score).toBe(80);
	expect(after(300).score).toBe(100);
	const rest = requests(talk, { 'm1.0': 4 }).filter(item => !item.closed);
	expect(byCustomer(rest, defaults, 5)[0]).toMatchObject({ score: 40, multiple: false });
	expect(byCustomer(rest, { ...defaults, multiple: 2 }, 5)[0].multiple).toBe(true);
});

test('el silencio conserva solo avisos internos desde el primer turno y retiene seguimientos', () => {
	const text = 'Voy a averiguar.\n---\n![Sofá](foto)\n@equipo : Color\n@equipo: Talla';
	expect(channelReply(text, false, true)).toBe(text);
	expect(channelReply(text, true, false)).toBe('@equipo: Color\n@equipo: Talla');
	expect(channelReply('No tengo ese dato.', true, true)).toBe('');
	expect(channelReply('Listo', true, false)).toBe('Listo');
});

test('los ajustes sobreviven a una recarga y rechazan umbrales incoherentes', async () => {
	const data = new Map<string, string>();
	const kept = {
		get: async (key: string) => data.get(key),
		put: async (key: string, value: string) => { data.set(key, value); },
		drop: async (key: string) => { data.delete(key); }
	};
	expect(await closures(kept).rules()).toEqual(defaults);
	const changed = { silent: true, high: 40, urgent: 75, multiple: 4 };
	await closures(kept).configure(changed);
	await expect(closures(kept).configure({ ...changed, urgent: 40 })).rejects.toThrow();
	await expect(closures(kept).configure({ ...changed, multiple: 1 })).rejects.toThrow();
	expect(await closures(kept).rules()).toEqual(changed);
});
