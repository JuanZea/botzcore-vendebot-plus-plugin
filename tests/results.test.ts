import { expect, test } from 'bun:test';
import { salesOf, soldNow } from '../src/crm/results';
import type { Data, Order } from '../src/crm/types';

const now = Date.now();
const before = new Date(new Date().setDate(0)).getTime();
const order = (id: string, extra: Partial<Order> = {}): Order => ({
	id, number: 1, at: now, contact: 'c', by: 'yo', step: 'nuevo', paid: true,
	items: [{ name: 'Libreta', many: 2, price: 3000 }], ...extra
});

function business(): Data {
	return {
		bots: [], contacts: [], talks: [], tasks: [], proposals: [],
		deals: ['con-pedido', 'sin-pedido', 'vieja'].map((id) => ({
			id, title: id, since: before, contact: 'c', owner: 'yo', stage: 'ganado', amount: 9000
		})),
		events: [
			{ id: 'e1', deal: 'sin-pedido', kind: 'etapa', by: 'yo', text: '', at: now },
			{ id: 'e2', deal: 'sin-pedido', kind: 'etapa', by: 'yo', text: '', at: before },
			{ id: 'e3', deal: 'vieja', kind: 'nota', by: 'yo', text: '', at: now },
			{ id: 'e4', deal: 'con-pedido', kind: 'etapa', by: 'yo', text: '', at: now }
		],
		orders: [order('uno', { deal: 'con-pedido' }), order('dos', { at: before, renewed: [now] }), order('tres', { step: 'cancelado' })]
	};
}

test('Hoy suma las ventas del mes y las renovaciones sin consultar ningún chat', () => {
	const data = business();
	Object.defineProperty(data, 'talks', { get() { throw new Error('Se leyó el historial'); } });
	expect(soldNow(data)).toBe(21_000);
});

test('Resultados conserva la fecha del último cambio de etapa y la atribución al bot', () => {
	const data = business();
	data.orders![0].by = 'bot';
	const sales = salesOf(data);
	expect(sales.find((one) => one.id === 'sin-pedido')?.at).toBe(now);
	expect(sales.find((one) => one.id === 'vieja')?.at).toBe(before);
	expect(sales.find((one) => one.id === 'uno')?.why).toEqual(['bot']);
	expect(sales.some((one) => one.id === 'con-pedido')).toBe(false);
	expect(soldNow(data)).toBe(sales.filter((one) => one.at > before).reduce((sum, one) => sum + one.amount, 0));
});
