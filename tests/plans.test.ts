import { expect, test } from 'bun:test';
import { bare, jobOf, noted, noteMark, ours, planOf, writings, type Entry } from '../src/crm/plans';

const entry = (more: Partial<Entry> = {}, plan: object = {}): Entry => ({ id: 'e1', session: 's', desktop: false, phase: 'active', due: 2000, status: 'Programado', message: null, version: 'v1', collected: false, ...more, plan: { task: 'Resume los chats\n\nCliente: Ana Ruiz', rhythm: 'daily', at: 1000, zone: 'America/Bogota', minutes: 0, until: null, contains: '', notify: true, bypass: false, grace: 180, ...plan } });

test('el cliente va escrito en botzcore, y aquí no se repite', () => {
	const plan = planOf({ bot: 'b', task: ' Pregúntale si llegó ', rhythm: 'once', at: 5, until: 9 }, 'Ana\nRuiz');
	expect(plan.task).toBe('Pregúntale si llegó\n\nCliente: Ana Ruiz');
	expect(plan.until).toBeNull();
	expect(bare(plan.task)).toBe('Pregúntale si llegó');
	expect(planOf({ bot: 'b', task: 'x'.repeat(2500), rhythm: 'once', at: 5 }, 'Ana').task.length).toBe(2000);
	expect(planOf({ bot: 'b', task: 'x', rhythm: 'interval', at: 5, minutes: 5 }).minutes).toBe(15);
});
test('lo que solo sabe Plus se conserva, y lo demás es lo de botzcore', () => {
	const had = jobOf('b', entry(), 'yo');
	const now = jobOf('b', entry({ due: 3000, version: 'v2' }), 'yo', { ...had, contact: 'c1', runs: [{ at: 1, text: 'hecho' }] });
	expect(now).toMatchObject({ task: 'Resume los chats', at: 3000, contact: 'c1', version: 'v2', runs: [{ at: 1, text: 'hecho' }] });
	expect(jobOf('b', entry({ phase: 'running', due: 99999 }), 'yo', had)).toMatchObject({ at: 2000, doing: true });
	expect(jobOf('b', entry({ phase: 'failed', due: null, status: 'No se pudo completar el trabajo' }), 'yo', had)).toMatchObject({ done: true, trouble: 'No se pudo completar el trabajo' });
	expect(jobOf('b', entry({ status: 'Entregado en el chat' }), 'yo').trouble).toBeUndefined();
});
test('parada por la pausa del bot no es parada por la persona', () => {
	const had = { ...jobOf('b', entry(), 'yo'), rested: true };
	expect(jobOf('b', entry({ phase: 'paused', due: null }), 'yo', had)).toMatchObject({ rested: true });
	expect(jobOf('b', entry({ phase: 'paused', due: null }), 'yo', had).paused).toBeUndefined();
	expect(jobOf('b', entry({ phase: 'paused', due: null }), 'yo').paused).toBe(true);
});
test('lo que vigila, sigue o manda a otro bot se queda en botzcore', () => {
	expect([ours(entry()), ours(entry({}, { rhythm: 'watch' })), ours(entry({}, { rhythm: 'follow' })), ours(entry({ recipient: 'Sol' }))]).toEqual([true, false, false, false]);
});
test('lo escrito para un cliente se reconoce', () => {
	expect(writings('Hay dos:\n- **Mensaje para Ana Ruiz:** «Hola, ¿llegó bien?»\nMensaje para +57 300 555 0101: Ya salió\nUn mensaje para todos')).toEqual([{ who: 'Ana Ruiz', text: 'Hola, ¿llegó bien?' }, { who: '+57 300 555 0101', text: 'Ya salió' }]);
});
test('la memoria se reconoce y cabe', () => {
	const note = noted('x'.repeat(9000), 0);
	expect(note.startsWith(noteMark)).toBe(true);
	expect(note.length).toBeLessThanOrEqual(4000);
});
