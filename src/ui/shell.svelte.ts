import { goto } from '$app/navigation';
import { page } from '$app/state';
import { MediaQuery } from 'svelte/reactivity';
import type { Kind } from '../crm/kinds';
import { crm } from '../crm/crm.svelte';
import type { Area, Web } from '../crm/types';
import { places } from '../crm/places.svelte';
import { heart } from '../shell/heart.svelte';
import { route } from '../shell/route.svelte';

// Lo que rodea a las pantallas: el lateral, la ficha abierta (va en la dirección, así que atrás y adelante la siguen),
// el buscador, el formulario de una venta y el paso de un negocio a otro.

const kept = 'vendebot-plus:lateral';

class Shell {
	/** Si el lateral cabe al lado de la pantalla, o va por encima. */
	readonly roomy = new MediaQuery('(width >= 64rem)', true);
	/** Si es un teléfono: la navegación va abajo y todo ocupa la pantalla (routes/phone.css, que corta en el mismo sitio). */
	readonly phone = new MediaQuery('(width < 48rem)', false);
	/** En el teléfono, si lo abierto ocupa la pantalla entera, sin la barra de abajo: un chat o el navegador de un bot. */
	get deep() {
		const { pathname, searchParams } = page.url;
		return pathname === '/bots/navegador' || (['/conversaciones', '/equipo'].includes(pathname) && !!(searchParams.get('con') || searchParams.get('sin')));
	}
	/** De dónde se vino, si fue yendo hacia delante. */
	before?: URL;
	/** Volver por un enlace a donde se estaba: si es de donde se vino, atrás de verdad, para que el botón del teléfono no lo reabra. */
	back(event: MouseEvent) {
		const to = route.inner(new URL((event.currentTarget as HTMLAnchorElement).href));
		if (this.before?.href !== to.href) return;
		event.preventDefault();
		history.back();
	}
	#dock = $state(localStorage.getItem(kept) !== 'cerrado');
	#over = $state(false);
	get dock() {
		return this.roomy.current ? this.#dock : this.#over;
	}
	set dock(open: boolean) {
		if (!this.roomy.current) {
			this.#over = open;
			return;
		}
		this.#dock = open;
		localStorage.setItem(kept, open ? 'abierto' : 'cerrado');
	}

	#watching = $state(localStorage.getItem('vendebot-plus:pc') !== 'cerrado');
	/** Si al hablar con un bot se ve al lado su mini PC. */
	get watching() {
		return this.#watching;
	}
	set watching(on: boolean) {
		this.#watching = on;
		localStorage.setItem('vendebot-plus:pc', on ? 'abierto' : 'cerrado');
	}

	searching = $state(false);
	/** La configuración: la sección en que está abierta. */
	settings = $state<'cuenta' | 'aspecto' | 'datos' | 'app'>();

	/** Algo que se dice un momento, sin nada que deshacer: «Copiado». */
	told = $state('');
	/** A dónde lleva lo que se dice, si lleva a algo. */
	telling = $state.raw<{ href: string; label: string }>();
	#telling?: ReturnType<typeof setTimeout>;
	tell(what: string, to?: { href: string; label: string }) {
		crm.last = undefined;
		this.told = what;
		this.telling = to;
		clearTimeout(this.#telling);
		this.#telling = setTimeout(() => (this.told = ''), to ? 6000 : 2500);
	}
	/** El formulario de una venta: abierto para una nueva, o para cambiar la que dice. */
	form = $state.raw<{ deal?: string; stage?: string; contact?: string }>();

	/** Lo que se está creando desde el botón de crear del teléfono, y cada pieza abre lo suyo. */
	making = $state<'chat' | 'grupo' | 'bot'>();

	/** El formulario de una tarea programada: para la que dice, o para una nueva de un bot o sobre un cliente. */
	job = $state.raw<{ id?: string; bot?: string; contact?: string; day?: number }>();

	/** El producto que se edita: su id, o nada escrito si es uno nuevo. */
	product = $state<string>();
	/** El formulario de un pedido: el que se cambia, o uno nuevo, de un cliente o de una venta. */
	order = $state.raw<{ id?: string; contact?: string; deal?: string; at?: number; table?: boolean }>();
	/** Una publicación: la que se cambia, la que propone un bot, o una nueva de una campaña o para un día. */
	post = $state.raw<{ id?: string; proposal?: string; campaign?: string; at?: number }>();
	/** El formulario de una campaña: la que se cambia, o una nueva. */
	campaigning = $state.raw<{ id?: string }>();
	/** El área que se le pone de entrada al bot que se está creando. */
	area?: Area;
	/** Lo que se va a comentar con el equipo: de qué cliente, y qué mensajes de su chat. */
	consult = $state.raw<{ contact: string; said: string[] }>();
	/** Lo que se está eligiendo para enviar en un chat. */
	/** Para qué bot y qué canal se está entrando en una cuenta del negocio. */
	joining = $state.raw<{ bot: string; channel: Web }>();
	sending = $state.raw<{ what: 'producto' | 'contacto'; to: string }>();

	/** Un negocio al que se quiso pasar y no tiene puesto Vendebot Plus. */
	absent = $state.raw<{ id: string; name: string }>();
	/** Cómo se deja de trabajar mientras se pasa a otro, y se sigue si al final no. Lo dice App. */
	pause = () => {};
	resume = () => {};
	/**
	 * Pasa a otro negocio, con lo de este ya guardado: la página se hace de nuevo con lo de él. Antes mira que allí se vaya a poder abrir, y si
	 * no, se queda donde estaba. Con `put`, si no está puesto, lo pone.
	 */
	async enter(place: string, kind?: Kind, put = !!kind): Promise<void> {
		this.absent = undefined;
		if (places.entering || place === places.here.id) return;
		const [from, name, plugin] = [places.here.id, places.named(place), route.plugin];
		places.entering = name || 'otro negocio';
		let went = false;
		try {
			const link = put ? await heart.linkOf(plugin) : undefined;
			await crm.settled();
			if (crm.unsaved) throw new Error(crm.unsaved);
			crm.leaving = true;
			this.pause();
			await heart.go(place);
			went = true;
			if (await heart.placed(plugin, name, link)) return places.arrive(place, kind);
			if (put) throw new Error(`No se pudo poner Vendebot Plus en «${name}». Ponlo desde los Ajustes de botzcore, en Plugins.`);
			this.absent = { id: place, name };
		} catch (wrong) {
			this.tell(wrong instanceof Error ? wrong.message : 'No se pudo cambiar de negocio. Inténtalo otra vez.');
		}
		// Se queda aquí: el navegador vuelve a este negocio antes de seguir escribiendo en él.
		if (went && !(await heart.go(from).catch(() => heart.go(from)).then(() => true, () => false))) return location.reload();
		crm.leaving = false;
		this.resume();
		places.entering = '';
	}

	get deal() {
		return page.url.searchParams.get('venta');
	}
	get contact() {
		return page.url.searchParams.get('contacto');
	}
	/** El pedido cuya ficha está abierta. */
	get sold() {
		return page.url.searchParams.get('pedido');
	}
	/** La campaña cuya ficha está abierta. */
	get campaign() {
		return page.url.searchParams.get('campana');
	}
	show(what: { campana: string } | { venta: string } | { contacto: string } | { pedido: string } | undefined, con = page.url.searchParams.get('con')) {
		// La conversación abierta sigue estándolo detrás de la ficha.
		const asked = new URLSearchParams({ ...(con !== null && { con }), ...what });
		void goto(page.url.pathname + (asked.size ? `?${asked}` : ''), { reset: false });
	}
}

export const shell = new Shell();
