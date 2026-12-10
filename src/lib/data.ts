/** Datos de ejemplo para el layout. Se sustituyen por la API cuando exista. */

export type Channel = 'whatsapp' | 'instagram' | 'web';
export type BotStatus = 'activo' | 'pausado' | 'borrador';

export type BotItem = {
	id: string;
	name: string;
	role: string;
	channel: Channel;
	status: BotStatus;
	conversations: number;
	sales: number;
	conversion: number;
};

export const bots: BotItem[] = [
	{ id: 'b1', name: 'Vendedor principal', role: 'Atiende y cierra ventas', channel: 'whatsapp', status: 'activo', conversations: 482, sales: 7_840_000, conversion: 18.4 },
	{ id: 'b2', name: 'Recuperador de carritos', role: 'Escribe a quien no terminó la compra', channel: 'whatsapp', status: 'activo', conversations: 126, sales: 2_310_000, conversion: 11.2 },
	{ id: 'b3', name: 'Asistente Instagram', role: 'Responde DMs y comentarios', channel: 'instagram', status: 'pausado', conversations: 94, sales: 960_000, conversion: 6.8 },
	{ id: 'b4', name: 'Soporte postventa', role: 'Seguimiento de pedidos y garantías', channel: 'web', status: 'borrador', conversations: 0, sales: 0, conversion: 0 }
];

export type Conversation = {
	id: string;
	customer: string;
	last: string;
	time: string;
	channel: Channel;
	state: 'bot' | 'necesita' | 'pausado';
	unread?: number;
};

export const conversations: Conversation[] = [
	{ id: 'c1', customer: 'Laura Gómez', last: '¿Tienen la talla M en negro?', time: '2 min', channel: 'whatsapp', state: 'necesita', unread: 2 },
	{ id: 'c2', customer: 'Andrés Pérez', last: 'Perfecto, ya hice la transferencia', time: '8 min', channel: 'whatsapp', state: 'bot' },
	{ id: 'c3', customer: 'María Fernanda', last: '¿Hacen envíos a Medellín?', time: '15 min', channel: 'instagram', state: 'bot', unread: 1 },
	{ id: 'c4', customer: 'Carlos Ruiz', last: 'Quiero hablar con una persona', time: '32 min', channel: 'whatsapp', state: 'pausado' },
	{ id: 'c5', customer: 'Sofía Martínez', last: 'Gracias, me llegó todo bien 🙌', time: '1 h', channel: 'web', state: 'bot' }
];

export const stats = [
	{ label: 'Conversaciones hoy', value: '128', delta: '+12%' },
	{ label: 'Ventas del bot', value: '$ 3,4 M', delta: '+8%' },
	{ label: 'Conversión', value: '16,2 %', delta: '+1,4 pt' },
	{ label: 'Respuesta media', value: '9 s', delta: '−3 s' }
];

export const funnel = [
	{ label: 'Mensajes entrantes', value: 1240 },
	{ label: 'Interesados', value: 610 },
	{ label: 'Vieron catálogo', value: 402 },
	{ label: 'Pedido creado', value: 188 },
	{ label: 'Pagado', value: 142 }
];

export const flows = [
	{ id: 'f1', name: 'Bienvenida y catálogo', trigger: 'Mensaje entrante', runs: 1240, status: 'activo' as BotStatus, updated: 'hace 2 h' },
	{ id: 'f2', name: 'Carrito abandonado', trigger: 'Pedido sin pagar 2 h', runs: 312, status: 'activo' as BotStatus, updated: 'ayer' },
	{ id: 'f3', name: 'Confirmación de pago', trigger: 'Pago recibido', runs: 142, status: 'activo' as BotStatus, updated: 'hace 3 días' },
	{ id: 'f4', name: 'Reseña postventa', trigger: 'Pedido entregado + 3 días', runs: 0, status: 'borrador' as BotStatus, updated: 'hace 5 días' }
];

export const channelLabel: Record<Channel, string> = {
	whatsapp: 'WhatsApp',
	instagram: 'Instagram',
	web: 'Web'
};

export const money = (n: number) =>
	new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 }).format(n);
