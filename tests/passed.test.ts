import { expect, test } from 'bun:test';
import { alike, citeOf, duesIn, passedIn, settled, sidesOf } from '../src/crm/passed';
import { onAsking, marked, marks } from '../src/crm/protocol';
import type { Word } from '../src/shell/heart.svelte';
import { about, answered, type Sent } from '../src/shell/sent';

const now = Date.now();
let nth = 0;
const word = (id: string, by: 'person' | 'bot', text: string, more: Partial<Word> = {}): Word => ({ id, by, text, at: now - 100_000 + ++nth * 1000, ...more });
const event = (id: string) => word(id, 'person', 'Aviso', { who: 'botzcore:desktop' });
const group = `Quedan tres cosas.
<!--botz:group-->
Notas — ¿Qué hago con las notas de los seis pedidos?
<!--botz:single:0-->
- Corregirlas
- Algunos ya recibieron
- Preguntar al encargado

Eva Prueba — ¿La confirmo para mañana? Son dos mesas por $255.000.
<!--botz:single:1-->
- Sí, adelante
- No para mañana

Sesión — ¿Vuelvo a entrar?
<!--botz:single:0-->
- Sí
- No`;
const asks = (all: { ask: string }[]) => all.map((one) => one.ask);

test('lo último que dijo no se da por dejado atrás; al atender a otro, sí', () => {
	const said = [word('a1', 'person', 'Hola'), word('a2', 'bot', group)];
	expect(passedIn('b', 'b', said, 0)).toEqual([]);
	const got = passedIn('b', 'b', [...said, event('a3'), word('a4', 'bot', 'Le contesté a Luis.')], 0);
	expect(asks(got)).toEqual(['¿Qué hago con las notas de los seis pedidos?', '¿La confirmo para mañana?', '¿Vuelvo a entrar?']);
	expect(got[1]).toMatchObject({ title: 'Eva Prueba', lead: 'Son dos mesas por $255.000.', options: ['Sí, adelante', 'No para mañana'], from: { session: 'b', message: 'a2' } });
});
test('lo que contesta la persona a continuación vale para todas; un aviso u otro bot, para ninguna', () => {
	const said = [word('b1', 'bot', group)];
	expect(passedIn('b', 'b', [...said, word('b2', 'person', 'Todo que sí')], 0)).toEqual([]);
	expect(passedIn('b', 'b', [...said, word('b2', 'person', 'Hola', { sender: { name: 'Gael' } })], 0)).toHaveLength(3);
});
test('de lo contestado en botzcore queda lo que se omitió', () => {
	const said = [word('c1', 'bot', group), word('c2', 'person', 'Notas — Corregirlas\n\nEva Prueba — Sin responder\n\nSesión — Sí')];
	expect(asks(passedIn('b', 'b', said, 0))).toEqual(['¿La confirmo para mañana?']);
});
test('de lo contestado desde Plus quedan las demás, aunque se conteste de una en una', () => {
	const said = [word('d1', 'bot', group), word('d2', 'person', 'Sobre «Notas — ¿Qué hago con las notas de los seis pedidos?»: Corregirlas')];
	expect(asks(passedIn('b', 'b', said, 0))).toEqual(['¿La confirmo para mañana?', '¿Vuelvo a entrar?']);
	const more = [...said, word('d3', 'bot', 'Corregidas.'), event('d4'), word('d5', 'person', 'Sobre lo que tenías pendiente:\n- Eva Prueba — ¿La confirmo para mañana? Sí\n- Sesión — ¿Vuelvo a entrar? No')];
	expect(passedIn('b', 'b', more, 0)).toEqual([]);
});
test('contestar a algo de antes no da por contestado lo último que preguntó', () => {
	const said = [word('e1', 'bot', '¿Agendo a Ana?'), word('e2', 'person', 'Sobre «¿Qué color quiere Luis?»: Negro'), word('e3', 'bot', 'Anotado.')];
	expect(asks(passedIn('b', 'b', said, 0))).toEqual(['¿Agendo a Ana?']);
});
test('lo que va de camino cuenta como contestado, y lo de antes de la lista no se repite', () => {
	const said = [word('f1', 'bot', '¿Agendo a Ana?'), event('f2'), word('f3', 'bot', 'Atendí a Luis.')];
	expect(passedIn('b', 'b', said, 0, [word('f4', 'person', 'Sobre «¿Agendo a Ana?»: Sí, adelante.')])).toEqual([]);
	expect(passedIn('b', 'b', said, said[0]!.at)).toEqual([]);
});
test('un ofrecimiento, lo que quiere recordar y pedir su escritorio no se guardan; una abierta no es de Sí o No', () => {
	const of = (id: string, text: string) => duesIn('b', 'b', { id, at: now, text });
	expect(of('g1', 'Listo. ¿Quieres que te haga un resumen?')).toEqual([]);
	expect(of('g2', '¿Me autorizas a guardar esto en mi memoria?')).toEqual([]);
	expect(of('g3', '¿Activo el escritorio?\n<!--botz:desktop-->')).toEqual([]);
	expect(of('g4', 'El pedido de Ana está listo.\n¿A qué hora se lo llevo?')[0]).toMatchObject({ id: 'm:g4', open: true, options: [], hint: 'El pedido de Ana está listo' });
	expect(of('g5', '¿Le confirmo a Ana?')[0]!.open).toBeUndefined();
});
test('la misma pregunta dos veces es una', () => {
	const twice = 'Van dos.\n<!--botz:group-->\nAna — ¿La agendo?\n<!--botz:single:0-->\n- Sí\n- No\n\nLuis — ¿Lo llamo?\n<!--botz:single:0-->\n- Sí\n- No';
	const got = passedIn('b', 'b', [word('h1', 'bot', twice), event('h2'), word('h3', 'bot', twice), event('h4'), word('h5', 'bot', 'Sigo.')], 0);
	expect(got.map((one) => one.from!.message)).toEqual(['h3', 'h3']);
});
test('una guardada cuya conversación ya no está cargada solo se quita si se la nombra', () => {
	const due = duesIn('b', 'b', { id: 'i1', at: now - 90_000_000, text: '¿Agendo a Ana?' })[0]!;
	expect(settled(due, [word('i8', 'person', 'Sí'), word('i9', 'bot', 'Vale.')])).toBe(false);
	expect(settled(due, [word('i10', 'person', 'Sobre «¿Agendo a Ana?»: Sí')])).toBe(true);
});
test('un Sí y un No se reconocen entre dos opciones', () => {
	expect(sidesOf(['No para mañana', 'Sí, adelante'])).toEqual({ yes: 'Sí, adelante', no: 'No para mañana' });
	expect(sidesOf(['Rojo', 'Negro'])).toBeUndefined();
});
test('una respuesta a otra cosa no impide enviar esta', () => {
	expect(about('Sí', '¿Agendo a Ana?')).toBeUndefined();
	const one: Sent = { id: 's', bot: 'b', session: 'b', text: 'Sí', files: [], at: now, state: 'sending', after: 'j1', ask: '¿Agendo a Ana?' };
	const said = (text: string) => ({ spoken: [word('j1', 'bot', '¿Agendo a Ana?'), word('j2', 'person', text)] });
	expect(answered(one, said('Sobre «¿Qué color?»: Negro'))).toBe(false);
	expect(answered(one, said('Sobre «¿Agendo a Ana?»: No'))).toBe(true);
	expect(answered(one, said('Mejor no'))).toBe(true);
});
test('la regla es de las que pone Plus, y va en una línea', () => {
	expect(marked(`[${marks.asks}] ${onAsking}`)).toBe(true);
	expect(onAsking).not.toContain('\n');
	expect(onAsking.length).toBeLessThan(900);
});
test('si vuelve a preguntar lo mismo y se le contesta, no queda la de antes', () => {
	const twice = 'Van dos.\n<!--botz:group-->\nAna — ¿La agendo?\n<!--botz:single:0-->\n- Sí\n- No\n\nLuis — ¿Lo llamo?\n<!--botz:single:0-->\n- Sí\n- No';
	const said = [word('k1', 'bot', twice), event('k2'), word('k3', 'bot', twice)];
	expect(passedIn('b', 'b', said, 0)).toEqual([]);
	expect(passedIn('b', 'b', [...said, word('k4', 'person', 'Ana — Sí\n\nLuis — No'), word('k5', 'bot', 'Hecho.')], 0)).toEqual([]);
});
const pair = (who: string[]) => `Van ${who.length}.\n<!--botz:group-->\n${who.map((one) => `${one} — ¿La confirmo para mañana?\n<!--botz:single:0-->\n- Sí\n- No`).join('\n\n')}`;
test('la misma pregunta de dos clientes son dos, y contestar una no contesta la otra', () => {
	const said = [word('l1', 'bot', pair(['Ana', 'Luis'])), event('l2'), word('l3', 'bot', pair(['Rosa', 'Iván'])), word('l4', 'person', 'Sobre «Ana — ¿La confirmo para mañana?»: Sí')];
	expect(passedIn('b', 'b', said, 0).map((one) => one.title)).toEqual(['Luis', 'Rosa', 'Iván']);
});
test('sin nombre y muy corta, se cita con lo que dijo antes', () => {
	const said = [word('m1', 'bot', 'Escribió Julia.\n¿Le confirmo?'), event('m2'), word('m3', 'bot', 'Escribió Pablo.\n¿Le confirmo?'), event('m4'), word('m5', 'bot', 'Sigo.')];
	const [julia, pablo] = passedIn('b', 'b', said, 0);
	expect(citeOf(julia!)).toBe('Escribió Julia. ¿Le confirmo?');
	expect(passedIn('b', 'b', [...said, word('m6', 'person', `Sobre «${citeOf(julia!)}»: Sí`)], 0)).toEqual([pablo!]);
	// Como se citaba antes, sin decir de quién, vale para las dos: ya se contestó.
	expect(passedIn('b', 'b', [...said, word('m6', 'person', 'Sobre «¿Le confirmo?»: Sí')], 0)).toEqual([]);
});
test('dicha de otra forma es la misma; de otro cliente o de otra cosa, no', () => {
	const due = (ask: string, title?: string, hint = '') => ({ id: ask + title, bot: 'b', at: 1, ask, hint, options: [], urgent: false, ...(title && { title }) });
	expect(alike(due('¿Qué hago con las notas de los seis pedidos?'), due('¿Corrijo las notas de los seis pedidos?'))).toBe(true);
	expect(alike(due('¿Confirmo y agendo a Eva y a Sara para mañana?'), due('¿Confirmo y agendo a Eva para mañana?'))).toBe(false);
	expect(alike(due('¿Confirmo y agendo a Eva para mañana?'), due('¿Confirmo y agendo a Eva y a Sara para mañana?'))).toBe(true);
	expect(alike(due('¿La confirmo para mañana?', 'Ana'), due('¿La confirmo para mañana?', 'Luis'))).toBe(false);
	expect(alike(due('¿Cuál es su dirección completa?', 'Ana'), due('¿La confirmo para mañana?', 'Ana'))).toBe(false);
	expect(alike(due('¿Le confirmo?', undefined, 'Escribió Julia'), due('¿Le confirmo?', undefined, 'Escribió Pablo'))).toBe(false);
});
test('si ya dice de quién es, se cita tal cual', () => {
	expect(citeOf({ ask: '¿Agendo a Eva para el lunes 28?', hint: 'Base 1,40' })).toBe('¿Agendo a Eva para el lunes 28?');
	expect(citeOf({ title: 'Eva', ask: '¿La confirmo?', hint: 'Eva' })).toBe('Eva — ¿La confirmo?');
});
