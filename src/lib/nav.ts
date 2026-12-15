import type { Component } from 'svelte';
import LayoutDashboard from '@lucide/svelte/icons/layout-dashboard';
import Bot from '@lucide/svelte/icons/bot';
import Workflow from '@lucide/svelte/icons/workflow';
import MessagesSquare from '@lucide/svelte/icons/messages-square';
import ListChecks from '@lucide/svelte/icons/list-checks';
import Users from '@lucide/svelte/icons/users';
import Package from '@lucide/svelte/icons/package';
import Megaphone from '@lucide/svelte/icons/megaphone';
import Plug from '@lucide/svelte/icons/plug';
import Settings from '@lucide/svelte/icons/settings';

/** Cada sección, por lo que dice la dirección tras /plugin/vendebot-plus/ (vacío es Inicio). */
/** `soon`: una sección que aún no está hecha, y lo dice. */
export type NavItem = { path: string; label: string; icon: Component; soon?: boolean };
export type NavGroup = { title?: string; items: NavItem[] };

/** La navegación lateral: lo que se atiende arriba, lo que se monta abajo. */
export const nav: NavGroup[] = [
	{
		items: [
			{ path: '', label: 'Inicio', icon: LayoutDashboard },
			{ path: 'conversaciones', label: 'Conversaciones', icon: MessagesSquare },
			{ path: 'pendientes', label: 'Pendientes', icon: ListChecks },
			{ path: 'contactos', label: 'Clientes', icon: Users, soon: true }
		]
	},
	{
		title: 'Automatizar',
		items: [
			{ path: 'bots', label: 'Bots', icon: Bot },
			{ path: 'flujos', label: 'Flujos', icon: Workflow, soon: true },
			{ path: 'campanas', label: 'Campañas', icon: Megaphone, soon: true }
		]
	},
	{
		title: 'Negocio',
		items: [
			{ path: 'catalogo', label: 'Catálogo', icon: Package, soon: true },
			{ path: 'integraciones', label: 'Integraciones', icon: Plug },
			{ path: 'ajustes', label: 'Ajustes', icon: Settings }
		]
	}
];

export const allItems = nav.flatMap((g) => g.items);

/** La sección de una dirección: su primer tramo. */
export const sectionOf = (path: string) => path.replace(/^\/+/, '').split('/')[0] ?? '';

export const isActive = (item: string, path: string) => item === sectionOf(path);
