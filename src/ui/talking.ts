import History from '@lucide/svelte/icons/history';
import { goto } from '$app/navigation';
import AppWindow from '@lucide/svelte/icons/app-window';
import BadgeDollarSign from '@lucide/svelte/icons/badge-dollar-sign';
import Team from '@lucide/svelte/icons/bot-message-square';
import CalendarClock from '@lucide/svelte/icons/calendar-clock';
import CircleMinus from '@lucide/svelte/icons/circle-minus';
import CircleX from '@lucide/svelte/icons/circle-x';
import Download from '@lucide/svelte/icons/download';
import Heart from '@lucide/svelte/icons/heart';
import HeartOff from '@lucide/svelte/icons/heart-off';
import Info from '@lucide/svelte/icons/info';
import Mail from '@lucide/svelte/icons/mail';
import Palette from '@lucide/svelte/icons/palette';
import Search from '@lucide/svelte/icons/search';
import { signOf } from './signs';
import SquareCheck from '@lucide/svelte/icons/square-check';
import Trash from '@lucide/svelte/icons/trash-2';
import { crm } from '../crm/crm.svelte';
import { gistOf, wordsOf } from '../crm/gist';
import { carries, type Contact, type Said } from '../crm/types';
import type { Option } from './option';
import { shell } from './shell.svelte';

// Lo que se puede hacer con una conversación, lo mismo desde su menú, desde el clic derecho en ella o en la lista.

/** Sus opciones; con ella abierta, también las que son de lo que se ve en ella. */
export function optionsOf(contact: Contact, opened: boolean): Option[][] {
	const talk = crm.talkOf(contact.id);
	const said = !!talk?.said.length;
	const way = crm.wayOf(contact);
	return [
		[
			{ value: 'info', label: contact.group ? 'Info. del grupo' : 'Info. del contacto', icon: Info },
			...(opened && said ? [{ value: 'buscar', label: 'Buscar', icon: Search }, { value: 'seleccionar', label: 'Seleccionar mensajes', icon: SquareCheck }] : []),
			...(opened ? [{ value: 'estilo', label: 'Estilo del chat', icon: Palette }] : []),
			talk?.favorite ? { value: 'favorito', label: 'Quitar de favoritos', icon: HeartOff } : { value: 'favorito', label: 'Añadir a favoritos', icon: Heart },
			{ value: 'pendiente', label: 'Marcar como no leída', icon: Mail },
			...(said ? [{ value: 'exportar', label: 'Exportar chat', icon: Download }] : []),
			...(opened ? [{ value: 'cerrar', label: 'Cerrar chat', icon: CircleX }] : [])
		],
		[
			...(contact.group ? [] : [{ value: 'venta', label: 'Nueva venta', icon: BadgeDollarSign }, { value: 'pedido', label: crm.trade.order.fresh, icon: signOf[crm.trade.value] }]),
			...(crm.data.bots.length && !contact.group ? [{ value: 'programar', label: 'Programar seguimiento', icon: CalendarClock }, { value: 'equipo', label: 'Comentar con el equipo', icon: Team }] : []),
			...(said && carries(contact.channel).past && way?.link.inside && !way.bot.paused && talk?.older !== false && !crm.recalling(contact.id) ? [{ value: 'historial', label: 'Traer el historial', icon: History }] : []),
			...(way?.link.inside ? [{ value: 'navegador', label: `Ver ${contact.channel} en directo`, icon: AppWindow }] : [])
		],
		[...(said ? [{ value: 'vaciar', label: 'Vaciar chat', icon: CircleMinus, danger: true }] : []), { value: 'eliminar', label: 'Eliminar chat', icon: Trash, danger: true }]
	];
}

/** Con ninguna abierta: donde caben la lista y la conversación, si no se dice nada se abre la primera. */
const none = () => goto('/conversaciones?con=', { reset: false });

export function act(value: string, contact: Contact, opened: boolean) {
	if (value === 'info') shell.show({ contacto: contact.id }, contact.id);
	if (value === 'estilo') shell.settings = 'aspecto';
	if (value === 'favorito') crm.favor(contact.id);
	if (value === 'exportar') save(contact);
	if (value === 'venta') shell.form = { contact: contact.id };
	if (value === 'pedido') shell.order = { contact: contact.id };
	if (value === 'programar') shell.job = { contact: contact.id, bot: crm.talkOf(contact.id)?.who };
	if (value === 'equipo') {
		// Sin señalar ningún mensaje, va lo último que dijo.
		const last = crm.talkOf(contact.id)?.said.findLast((one) => one.by === 'cliente');
		shell.consult = { contact: contact.id, said: last ? [last.id] : [] };
	}
	if (value === 'navegador') {
		const way = crm.wayOf(contact);
		if (!way) return;
		crm.visit(way.bot.id, way.link.channel, contact.id);
		void goto(`/equipo?con=${way.bot.id}&ver=${way.bot.id}`);
	}
	if (value === 'historial') crm.recall(contact.id);
	if (value === 'vaciar') crm.empty(contact.id);
	if (value === 'cerrar') void none();
	if (value === 'eliminar') void (opened ? none() : Promise.resolve()).then(() => crm.drop(contact.id));
	// Abierta, se daría por leída otra vez: primero se cierra.
	if (value === 'pendiente') void (opened ? none() : Promise.resolve()).then(() => crm.mark(contact.id));
}

const stamp = new Intl.DateTimeFormat('es-CO', { dateStyle: 'short', timeStyle: 'short' });
/** Lo que se dijo, en texto: quién y cuándo, un mensaje por línea. */
export const written = (contact: Contact, said: Said[]) => said.map((one) => `[${stamp.format(one.at)}] ${one.by === 'cliente' ? (one.from ?? contact.name) : crm.nameOf(one.by)}: ${wordsOf(one) || gistOf(one)}`).join('\n');

function save(contact: Contact) {
	const url = URL.createObjectURL(new Blob([written(contact, crm.talkOf(contact.id)?.said ?? [])], { type: 'text/plain;charset=utf-8' }));
	const link = Object.assign(document.createElement('a'), { href: url, download: `Chat con ${contact.name}.txt` });
	link.click();
	setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function copy(text: string) {
	try {
		await navigator.clipboard.writeText(text);
		shell.tell('Copiado');
	} catch {
		shell.tell('El navegador no dejó copiar');
	}
}

/** El botón de cada mensaje abre el mismo menú del clic derecho: uno para todos, y no uno por mensaje. */
export function menuHere(event: MouseEvent & { currentTarget: HTMLElement }) {
	const { right, bottom } = event.currentTarget.getBoundingClientRect();
	event.currentTarget.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: right - 8, clientY: bottom }));
}
/** El texto que se tiene seleccionado en la página. */
export const selected = () => String(getSelection() ?? '').trim();
