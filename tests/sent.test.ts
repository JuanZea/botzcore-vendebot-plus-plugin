import { expect, test } from 'bun:test';
import type { Chat, Word } from '../src/shell/heart.svelte';
import { answered, loose, there, type Sent } from '../src/shell/sent';

const now = Date.now();
const word = (id: string, by: 'person' | 'bot', text: string, more: Partial<Word> = {}): Word => ({ id, by, text, at: now, ...more });
const chat = (...spoken: Word[]): Chat => ({ spoken });
const sent = (more: Partial<Sent> = {}): Sent => ({ id: 's', bot: 'b', session: 'b', text: 'Sí, adelante.', files: [], at: now, state: 'doubt', tip: '1', ...more });

test('lo que llegó se reconoce después de lo último que se había dicho', () => {
	expect(there(sent(), chat(word('1', 'bot', '¿Confirmo?'), word('2', 'person', 'Sí, adelante. ')))).toBe(true);
	expect(there(sent(), chat(word('1', 'bot', '¿Confirmo?')))).toBe(false);
});
test('lo mismo dicho antes, o por el bot, no cuenta como llegado', () => {
	expect(there(sent(), chat(word('0', 'person', 'Sí, adelante.'), word('1', 'bot', '¿Y a Karo?')))).toBe(false);
	expect(there(sent(), chat(word('1', 'bot', '¿Confirmo?'), word('2', 'bot', 'Sí, adelante.')))).toBe(false);
});
test('con lo último ya fuera de la página solo cuenta lo reciente', () => {
	expect(there(sent(), chat(word('8', 'person', 'Sí, adelante.', { at: now - 600_000 })))).toBe(false);
	expect(there(sent(), chat(word('8', 'person', 'Sí, adelante.')))).toBe(true);
});
test('en la cola también llegó, y sus archivos tienen que ser los mismos', () => {
	const file = { id: 'f', name: 'nota.webm', kind: 'audio/webm', size: 1 };
	expect(there(sent(), { ...chat(word('1', 'bot', '')), queued: [{ id: 'q', text: 'Sí, adelante.' }] })).toBe(true);
	expect(there(sent({ text: '', files: [file] }), chat(word('1', 'bot', ''), word('2', 'person', '')))).toBe(false);
	expect(there(sent({ text: '', files: [file] }), chat(word('1', 'bot', ''), word('2', 'person', '', { files: [file] })))).toBe(true);
});
test('sin haber salido no se busca', () => expect(there(sent({ tip: undefined }), chat(word('2', 'person', 'Sí, adelante.')))).toBe(false));
test('se sabe si la persona ya contestó desde otro sitio, y no se confunde con un aviso ni con otro bot', () => {
	const asked = word('1', 'bot', '¿Confirmo?');
	expect(answered(sent({ after: '1' }), chat(asked, word('2', 'person', 'No')))).toBe(true);
	expect(answered(sent({ after: '1' }), chat(asked, word('2', 'person', 'Aviso', { who: 'botzcore:desktop' })))).toBe(false);
	expect(answered(sent({ after: '1' }), chat(asked, word('2', 'person', 'Hola', { sender: { name: 'Gael' } })))).toBe(false);
	expect(answered(sent({ after: '1' }), chat(asked, word('2', 'bot', 'Llegó otro mensaje')))).toBe(false);
});
test('si el bot dijo algo más, la respuesta cita su pregunta', () => {
	expect(loose(sent({ ask: '¿Confirmo a Eva?', after: '1' }))).toEqual({ after: undefined, guide: undefined, ask: undefined, text: 'Sobre «¿Confirmo a Eva?»: Sí, adelante.' });
	expect(loose(sent({ after: '1' })).text).toBe('Sí, adelante.');
});
