import type { Step } from './types';

// A qué se dedica un negocio, y con eso cómo se llama y cómo se ve lo que vende: no es lo mismo un pedido que una cita o una
// suscripción. Por debajo son lo mismo (un cliente, lo que lleva, cuándo y si está pagado), así que cambiar de tipo no pierde nada.

export const kindOf = ['tienda', 'restaurante', 'citas', 'suscripcion'] as const;
export type Kind = (typeof kindOf)[number];

/** Cómo se dice lo que se vende, y por dónde pasa. Un paso sin nombre no se usa. */
export type Words = {
	one: string;
	many: string;
	title: string;
	fresh: string;
	/** Lo que aún está en curso. */
	open: string;
	none: string;
	/** Lo que se ve de ello en Hoy. */
	today: string;
	todayNone: string;
	/** Qué es su fecha. */
	when: string;
	steps: Partial<Record<Step, string>> & { nuevo: string; entregado: string; cancelado: string };
	next: Partial<Record<Step, [Step, string]>>;
};
export type Trade = {
	value: Kind;
	name: string;
	said: string;
	order: Words;
	/** Cómo se ve lo vendido: por pasos, por días o en lista. */
	view: 'pasos' | 'semana' | 'lista';
	/** Si la fecha lleva hora. */
	timed: boolean;
	/** Si se cuentan existencias. */
	stock: boolean;
	/** Si se vende hablando, con un embudo, o el cliente viene y compra. */
	funnel: boolean;
	catalog: { title: string; one: string; fresh: string; group: string; empty: string };
	/** Lo que se le suele preguntar. */
	asked: string[];
};

export const trades: Trade[] = [
	{
		value: 'tienda', name: 'Vende productos', said: 'Tiendas, talleres y fábricas: pedidos que se preparan y se entregan.',
		order: {
			one: 'pedido', many: 'pedidos', title: 'Pedidos', fresh: 'Nuevo pedido', open: 'Por entregar', none: 'No hay nada por entregar', today: 'Por entregar', todayNone: 'Ningún pedido sale hoy ni mañana.', when: 'Entrega',
			steps: { nuevo: 'Por preparar', preparando: 'En preparación', camino: 'En camino', entregado: 'Entregado', cancelado: 'Cancelado' },
			next: { nuevo: ['preparando', 'Empezar a prepararlo'], preparando: ['camino', 'Marcar en camino'], camino: ['entregado', 'Marcar entregado'] }
		},
		view: 'pasos', timed: false, stock: true, funnel: true,
		catalog: { title: 'Catálogo', one: 'producto', fresh: 'Nuevo producto', group: 'Sillas', empty: 'Con el nombre, el precio y una foto de lo que vendes, tus bots pueden responder y armar pedidos.' },
		asked: ['Entregas', 'Formas de pago', 'Garantía', 'Cambios y devoluciones']
	},
	{
		value: 'restaurante', name: 'Restaurante o cafetería', said: 'Una carta, pedidos que pasan por la cocina y reservas de mesa.',
		order: {
			one: 'pedido', many: 'pedidos', title: 'Pedidos', fresh: 'Nuevo pedido', open: 'En curso', none: 'La cocina está libre', today: 'Pedidos y reservas de hoy', todayNone: 'Aún no hay nada para hoy.', when: 'Para',
			steps: { nuevo: 'Nuevo', preparando: 'En cocina', camino: 'En camino', entregado: 'Entregado', cancelado: 'Cancelado' },
			next: { nuevo: ['preparando', 'Pasar a cocina'], preparando: ['camino', 'Sale a domicilio'], camino: ['entregado', 'Marcar entregado'] }
		},
		view: 'pasos', timed: true, stock: false, funnel: false,
		catalog: { title: 'Carta', one: 'plato', fresh: 'Nuevo plato', group: 'Entradas', empty: 'Con los platos, su precio y lo que llevan, tus bots pueden recomendar y tomar pedidos.' },
		asked: ['Domicilios', 'Reservas', 'Alergias y vegetarianos', 'Formas de pago']
	},
	{
		value: 'citas', name: 'Atiende con cita', said: 'Barberías, clínicas, estudios y talleres de servicio: una agenda de citas.',
		order: {
			one: 'cita', many: 'citas', title: 'Citas', fresh: 'Nueva cita', open: 'Por atender', none: 'No hay citas por atender', today: 'Citas de hoy', todayNone: 'No hay más citas para hoy.', when: 'Cuándo',
			steps: { nuevo: 'Por confirmar', preparando: 'Confirmada', entregado: 'Atendida', cancelado: 'No vino o canceló' },
			next: { nuevo: ['preparando', 'Confirmar la cita'], preparando: ['entregado', 'Marcar atendida'] }
		},
		view: 'semana', timed: true, stock: false, funnel: false,
		catalog: { title: 'Servicios', one: 'servicio', fresh: 'Nuevo servicio', group: 'Cortes', empty: 'Con lo que haces, cuánto dura y cuánto cuesta, tus bots pueden responder y dar citas.' },
		asked: ['Cómo pedir cita', 'Si alguien no puede venir', 'Formas de pago', 'Cómo llegar']
	},
	{
		value: 'suscripcion', name: 'Software o suscripciones', said: 'Programas, academias y membresías: planes que se renuevan cada mes.',
		order: {
			one: 'suscripción', many: 'suscripciones', title: 'Suscripciones', fresh: 'Nueva suscripción', open: 'Al día y en prueba', none: 'Aún nadie está suscrito', today: 'Se renuevan pronto', todayNone: 'Ninguna se renueva hoy ni mañana.', when: 'Se renueva',
			steps: { nuevo: 'En prueba', preparando: 'Activa', entregado: 'Terminada', cancelado: 'Cancelada' },
			next: { nuevo: ['preparando', 'Activarla'] }
		},
		view: 'lista', timed: false, stock: false, funnel: true,
		catalog: { title: 'Planes', one: 'plan', fresh: 'Nuevo plan', group: 'Mensuales', empty: 'Con lo que incluye cada plan y su precio al mes, tus bots pueden explicarlos y ofrecer una prueba.' },
		asked: ['Prueba gratis', 'Cancelar o cambiar de plan', 'Soporte', 'Facturación']
	}
];
export const tradeOf = (kind?: Kind) => trades.find((one) => one.value === kind) ?? trades[0];

/** Una reserva de mesa: también es un pedido, con su hora y cuántos vienen, y quizá sin nada pedido todavía. */
export const table: Words = {
	one: 'reserva', many: 'reservas', title: 'Reservas', fresh: 'Nueva reserva', open: 'Reservas', none: 'No hay reservas', today: '', todayNone: '', when: 'Cuándo',
	steps: { nuevo: 'Por confirmar', preparando: 'Confirmada', camino: 'En la mesa', entregado: 'Terminada', cancelado: 'No vino o canceló' },
	next: { nuevo: ['preparando', 'Confirmar la reserva'], preparando: ['camino', 'Ya están en la mesa'], camino: ['entregado', 'Terminar'] }
};
