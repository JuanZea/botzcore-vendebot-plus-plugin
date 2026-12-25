import CalendarHeart from '@lucide/svelte/icons/calendar-heart';
import Repeat from '@lucide/svelte/icons/repeat';
import ShoppingBag from '@lucide/svelte/icons/shopping-bag';
import Utensils from '@lucide/svelte/icons/utensils';
import type { Kind } from '../crm/kinds';

/** El signo de lo que vende cada tipo de negocio. */
export const signOf = { tienda: ShoppingBag, restaurante: Utensils, citas: CalendarHeart, suscripcion: Repeat } satisfies Record<Kind, unknown>;
