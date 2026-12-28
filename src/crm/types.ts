import type { Choices } from '../shell/asked';
import type { Kind, Trade } from './kinds';
import type { Reading } from './mood';
import type { Brief } from './context';
import type { Due } from './passed';
import type { Look, Mood } from '@botzcore/ui';

export const stages = [
	{ value: 'nuevo', label: 'Nueva' },
	{ value: 'conversacion', label: 'En conversación' },
	{ value: 'propuesta', label: 'Propuesta' },
	{ value: 'negociacion', label: 'Negociación' },
	{ value: 'ganado', label: 'Ganada' }
] as const;

/** Las etapas del embudo, y «perdida», que sale de él. */
export type Stage = (typeof stages)[number]['value'] | 'perdido';
export const stageName = (stage: Stage) => stages.find((one) => one.value === stage)?.label ?? 'Perdida';
/** Si una venta sigue en juego. */
export const isOpen = (deal: { stage: Stage }) => deal.stage !== 'ganado' && deal.stage !== 'perdido';

/** Lo que un bot puede hacer en el CRM, y que hace solo o pidiendo permiso. */
export const deeds = [
	{ value: 'mensaje', label: 'Escribir primero', said: 'Para hacer seguimiento, sin que le hayan escrito.' },
	{ value: 'mover', label: 'Mover ventas de etapa', said: 'Cuando algo cambia en la conversación.' },
	{ value: 'tarea', label: 'Crear tareas', said: 'Para ti, con su fecha.' },
	{ value: 'pedido', label: 'Registrar pedidos', said: 'Cuando un cliente confirma lo que quiere.' },
	{ value: 'catalogo', label: 'Cambiar el catálogo', said: 'Precios, existencias, fotos y descripciones.' },
	{ value: 'negocio', label: 'Cambiar la información', said: 'Horario, entregas, pagos y lo demás que se le dice a un cliente.' },
	{ value: 'publicar', label: 'Publicar en redes', said: 'Publicaciones con su foto, su texto y su fecha.' },
	{ value: 'anuncios', label: 'Manejar anuncios', said: 'Encenderlos, pausarlos y cambiar lo que gastan, sin pasar de tu tope.' }
] as const;
export type Deed = (typeof deeds)[number]['value'];
/** Hasta dónde llega un bot con algo: no lo hace, lo propone, o lo hace por su cuenta. */
export const permits = [
	{ value: 'no', label: 'No puede' },
	{ value: 'pide', label: 'Pide permiso' },
	{ value: 'solo', label: 'Lo hace solo' }
] as const;
export type Permit = (typeof permits)[number]['value'];
/**
 * Un bot. `rules` son las que sigue, una por línea; `links`, las cuentas abiertas en su navegador; `alone`, lo que hace sin
 * pedir permiso; `never`, lo que no puede ni proponer, y `paused`, si está en pausa: entonces no responde ni propone nada.
 */
/** A qué parte del negocio se dedica un bot. Solo ordena: uno de un área habla y hace grupo con los de las demás. */
export const areas = [
	{ value: 'ventas', label: 'Ventas' },
	{ value: 'marketing', label: 'Marketing' },
	{ value: 'atencion', label: 'Atención al cliente' },
	{ value: 'operaciones', label: 'Operaciones' }
] as const;
export type Area = (typeof areas)[number]['value'];
export const areaOf = (bot: { area?: Area }): Area => bot.area ?? 'ventas';
export const areaName = (area: Area) => areas.find((one) => one.value === area)!.label;
export type Bot = { id: string; name: string; /** A qué se dedica: su descripción en botzcore, por la que los demás bots saben cuándo consultarle. */ does: string; /** Esa descripción, como la tenía botzcore la última vez que se miró. */ described?: string; area?: Area; look: Look; /** La voz con que habla en las llamadas, por su nombre en este equipo. */ voice?: string; rules?: string[]; links?: Link[]; alone?: Deed[]; never?: Deed[]; paused?: boolean; /** Se para a preguntar y espera. Sin decirlo, deja sus dudas en Pendientes y sigue atendiendo. */ waits?: boolean; /** Hasta cuándo lleva su navegador la persona: mientras, él no lo toca. */ held?: number };
/** Cuántas letras caben en el nombre de un bot: las mismas que en botzcore. */
export const nameLength = 32;
/** Quien lleva algo: la persona (`yo`) o uno de sus bots, por su id. */
export type Owner = string;

/** Los canales que un bot atiende desde su navegador: la página de cada uno, y cómo se entra. */
export const webs = [
	{ channel: 'WhatsApp', name: 'WhatsApp Web', url: 'https://web.whatsapp.com', enter: 'Escanea el código con tu teléfono: en WhatsApp, abre Dispositivos vinculados y elige Vincular un dispositivo.', account: 'Número' },
	{ channel: 'Zeller', name: 'Zeller', url: 'https://whatsapp-seller.afzea2003.workers.dev/conversations', enter: 'Inicia sesión con tu usuario de Zeller.', account: 'Negocio' },
	{ channel: 'Messenger', name: 'Messenger', url: 'https://www.facebook.com/messages', enter: 'Inicia sesión con la cuenta de Facebook que administra tu página.', account: 'Página' },
	{ channel: 'Instagram', name: 'Instagram', url: 'https://www.instagram.com/direct/inbox', enter: 'Inicia sesión con la cuenta de Instagram del negocio.', account: 'Cuenta' },
	{ channel: 'Marketplace', name: 'Marketplace', url: 'https://www.facebook.com/marketplace/inbox', enter: 'Inicia sesión con la cuenta de Facebook con la que publicas.', account: 'Cuenta' }
] as const;
export type Web = (typeof webs)[number]['channel'];
export const isWeb = (channel?: Channel): channel is Web => webs.some((one) => one.channel === channel);

/** Las cuentas por las que van los canales. En cada una se entra una vez para todo el negocio; Messenger y Marketplace van con la de Facebook. */
export type Account = 'WhatsApp' | 'Facebook' | 'Instagram' | 'Zeller';
export const accountOf = (channel: Web): Account => (channel === 'Messenger' || channel === 'Marketplace' ? 'Facebook' : channel);
/** Los canales que van con esa cuenta. */
export const carriedBy: Record<Account, readonly Web[]> = { WhatsApp: ['WhatsApp'], Facebook: ['Messenger', 'Marketplace'], Instagram: ['Instagram'], Zeller: ['Zeller'] };
/** Dónde están sus chats. */
export const inboxOf: Record<Account, string> = { WhatsApp: 'https://web.whatsapp.com', Facebook: 'https://www.facebook.com/messages/', Instagram: 'https://www.instagram.com/direct/inbox/', Zeller: 'https://whatsapp-seller.afzea2003.workers.dev/conversations' };

export type Channel = Web | 'Correo' | 'Llamada';
/** Con qué se reacciona en cada plataforma, en el orden en que ella lo ofrece. Donde no hay nada, Plus todavía no sabe hacerlo. */
export const reactsWith: Partial<Record<Channel, readonly string[]>> = {
	WhatsApp: ['👍', '❤️', '😂', '😮', '😢', '🙏']
};
/** Lo que Plus sabe enviar por cada canal además de texto y fotos. */
export const carries = (channel: Channel) => ({ voice: channel !== 'Messenger' && channel !== 'Instagram' && channel !== 'Marketplace', files: channel !== 'Messenger' && channel !== 'Instagram' && channel !== 'Marketplace', quote: channel !== 'Messenger' && channel !== 'Instagram' && channel !== 'Marketplace', past: channel === 'WhatsApp' || channel === 'Zeller', /** Si se le puede pedir el sonido de una nota de voz. */ hears: channel === 'WhatsApp' || channel === 'Zeller', /** Si se pueden mandar fotos y videos. */ photos: channel !== 'Zeller', /** Si sus grupos se pueden llevar aquí. */ groups: channel === 'WhatsApp' });
/** Una reacción a un mensaje. Hay una por lado: la del cliente, y la del negocio, la ponga quien la ponga. */
export type Reaction = { by: Owner | 'cliente'; emoji: string };
export const channels: readonly Channel[] = [...webs.map((one) => one.channel), 'Correo', 'Llamada'];

/**
 * Un canal que lleva un bot, con la cuenta del negocio. Todo lo que llega a ella se registra en Conversaciones; `on` es si el bot
 * responde, `only`, a quiénes nada más mientras está a prueba, y `alone`, si lo que responde sale sin que nadie lo apruebe.
 * `inside` es si la sesión sigue abierta: la cierra la persona, o el propio canal.
 */
/**
 * Qué chats puede abrir un bot en un canal: solo los que se eligen, por su nombre o su número, o además los de clientes con algo que llegue
 * desde un momento. Abrir uno lo marca como leído, así que lo decide la persona.
 */
export type Reads = { what: 'elegidos' | 'nuevos'; chats: string[]; since: number };
/** Lo que se ve de un chat desde la lista, sin abrirlo: de quién es y cuántos mensajes tiene sin leer. */
export type Pending = { name: string; unread: number; when?: string };
/** Un chat con algo nuevo que el bot dejó sin abrir, y por qué. */
export type Skipped = { name: string; /** Cuándo escribió lo último, y cuándo se notó lo primero. */ at?: number; from?: number; /** Por qué no se pudo traer. */ why?: string; /** Lo último que dice, tal como sale en la lista. */ said?: string; unread?: number; /** La persona pidió traerlo. */ wanted?: boolean; /** Al abrirlo se vio que es un grupo. */ group?: boolean };
/** Una sesión del negocio: en qué máquina, y con qué perfil de navegador. */
export type Seat = { machine: string; profile: string };
export type Link = { /** Sus marcas de leído ya van por el color. */ marks?: boolean; /** Cómo estaba la lista la última vez que se miró. Sin él, es de cuando los canales iban por la pantalla de cada bot. */ quick?: { on: boolean; seen?: Record<string, string>; /** Ya se repasó lo que versiones anteriores vieron y no enseñaron. */ caught?: boolean }; /** Lo que vio en la última lectura y no abrió. */ skipped?: Skipped[]; /** Los que la persona no quiere ver ahí. */ ignored?: string[]; /** Si su chat en botzcore ya empezó limpio para lo que se eligió. En `false`, hay que limpiarlo antes de leer. */ clean?: boolean; /** Sin elegirlo, no abre ninguno. */ reads?: Reads; /** Los pendientes que se vieron la última vez que se miró la lista. */ pending?: { at: number; chats: Pending[] }; channel: Web; account: string; inside: boolean; /** Si contesta los chats que lleva, o solo los registra. */ on: boolean; /** Si los chats nuevos son de la persona, y no suyos. */ test: boolean; /** Aunque los nuevos sean de la persona, los de estos son suyos. */ only: string[]; /** Si lo que contesta sale sin que se lo aprueben. */ alone: boolean; /** Si ya solo cuenta quién lleva cada chat: antes, a prueba, contestaba los de una lista aparte. */ owned?: boolean; /** Cuándo se leyó por última vez, y por qué no se pudo, si no se pudo. */ seen?: number; trouble?: string };

export type Contact = { id: string; name: string; company: string; channel: Channel; phone: string; email: string; since: number; /** La campaña que lo trajo. */ campaign?: string; /** El anuncio, o la publicación, por el que llegó. */ ad?: string; post?: string; /** Lo último que se leyó en él, y quién lo leyó. */ mood?: Reading; /** Si no es un cliente: es un grupo. */ group?: Group };
/** Un grupo del canal. `asks`, los bots que pueden preguntar en él; `alone`, si lo hacen sin pedir permiso. */
export type Group = { asks: string[]; alone?: boolean };
/** Algo que un bot preguntó en un grupo y aún no ha usado: `said` es su mensaje allí, y `contact`, el cliente por el que pregunta. */
export type Asking = { id: string; bot: string; group: string; contact?: string; said: string; at: number };
/** De quién es una venta, en pocas palabras: su empresa, o su nombre si no se sabe. */
export const placeOf = (contact?: Contact) => contact?.company || contact?.name || '';
export type Deal = { id: string; contact: string; title: string; amount: number; stage: Stage; owner: Owner; since: number };
export type Task = { id: string; deal: string; text: string; due: number; done: boolean; /** Si la persona la marcó como urgente. */ urgent?: boolean; /** Cuándo se hizo. */ doneAt?: number };

/** Lo que pasó con una venta. `by` es quién lo hizo: la persona o un bot. */
export type Event = { id: string; deal: string; at: number; by: Owner; kind: 'nota' | 'etapa' | 'tarea' | 'creado'; text: string };

/** Lo que va en un mensaje además de sus palabras. Cada `src` es una dirección o algo guardado (files.ts). */
export type Media =
	| { kind: 'foto'; src: string; width?: number; height?: number }
	| { kind: 'video'; src: string }
	/** `words` es lo que se dice en él, escrito: es lo que leen los bots, y por lo que se busca. */
	| { kind: 'audio'; src?: string; seconds: number; waves: number[]; words?: string }
	| { kind: 'sticker'; src: string }
	| { kind: 'archivo'; name: string; size: number; src?: string }
	| { kind: 'contacto'; name: string; phone: string }
	| { kind: 'lugar'; name: string; place: string; at?: [lat: number, lng: number] }
	| { kind: 'producto'; id: string };
/** Algo dicho en una conversación: por el cliente, un bot o la persona. */
export type Said = { id: string; /** Si solo se vio en la lista de chats: se cambia por lo que diga el chat al abrirlo. */ glimpse?: boolean; /** Cuál es en WhatsApp, si se sabe: así no se registra dos veces. */ wa?: string; at: number; by: Owner | 'cliente'; /** En un grupo, quién lo dijo. */ from?: string; text: string; media?: Media[]; /** El mensaje al que responde. */ to?: string; reactions?: Reaction[]; /** Si aún no ha llegado al cliente: está saliendo, no salió, o no se sabe. Nada, si ya llegó. */ state?: 'saliendo' | 'fallo' | 'duda'; /** Por qué no salió. */ trouble?: string; /** Lo propio que ya salió: si le llegó, y si lo leyó, donde la plataforma lo dice. */ got?: Got };
export type Got = 'entregado' | 'leido';
/** Lo que se habla con un contacto por su canal. `who` es quien le responde ahora, y `unread`, cuántos mensajes suyos no se han visto;
 * `marked`, si la persona la dejó como no leída, y `favorite`, si la tiene entre las suyas. */
/** `via` es el bot por cuyo navegador entró: lo que se responde sale por ahí, lo escriba quien lo escriba. */
export type Talk = { contact: string; who: Owner; via?: string; unread: number; marked?: boolean; favorite?: boolean; /** Si en su plataforma hay mensajes de antes de los que se tienen aquí. Sin mirar, no se sabe. */ older?: boolean; /** Cuándo cambió por última vez algo ya dicho, para volver a guardarlo. */ touched?: number; said: Said[] };

/** Algo que pasó, en una venta o en una conversación, para contarlo todo seguido. */
export type Happening = { id: string; at: number; by: Owner | 'cliente'; kind: Event['kind'] | 'mensaje'; text: string; contact: string; deal?: string };

/** Algo dicho entre la persona y sus bots. A un bot se le nombra como en botzcore: `@[Nora](bot:id)`. `rule` es la regla que propone, si propone una. */
/** Un cliente del que se habla con el equipo, y lo que se señala de su chat: una copia, por si allí se borra. */
export type About = { contact: string; name: string; said: Pick<Said, 'id' | 'by' | 'text' | 'media'>[] };
export type Line = { id: string; at: number; by: Owner; text: string; /** Entre qué da a elegir, si pregunta algo. */ choices?: Choices; /** Una nota de voz. */ media?: Media[]; /** Si no pudo contestar: a qué mensaje, para volver a pedírselo. */ failed?: string; about?: About; rule?: string; /** Si terminó pidiendo que se le active su navegador. */ screen?: boolean; /** Si se dijo hablando, en una llamada. */ spoken?: boolean; /** Una llamada que acabó: lo que duró, en segundos. */ call?: number };
/** Lo que un bot tiene delante en su navegador: la página, el chat abierto en ella, qué está haciendo, si hace algo, y lo que lleva escrito. */
export type Screen = { channel: Web; contact?: string; doing?: string; mood?: Mood; typed?: string };
/** Qué está haciendo un bot: con el gesto que se le ve, y en palabras. */
export type Doing = { mood: Mood; words: string };

/**
 * Una conversación del equipo: con un bot, y entonces lleva su id y no tiene nombre, o un grupo de varios. Quien se nombra en
 * ella y no estaba, entra.
 */
export type Room = { id: string; name?: string; bots: string[]; said: Line[]; unread?: number };

/** Cada cuánto se repite lo que hace un bot por su cuenta. Son los de la agenda de botzcore, con sus nombres. */
export const rhythms = [
	{ value: 'once', label: 'Una vez' },
	{ value: 'daily', label: 'Cada día' },
	{ value: 'weekly', label: 'Cada semana' },
	{ value: 'interval', label: 'Cada tantas horas' }
] as const;
export type Rhythm = (typeof rhythms)[number]['value'];
/**
 * Una tarea programada de un bot. `at` es cuándo le toca, `minutes`, cada cuánto si va por intervalo, y `until`, hasta cuándo se
 * repite. `contact` es el cliente del que trata, si es de uno. `runs`, lo que fue dejando, lo último al final; `done`, si ya no
 * le toca más, y `missed`, cuándo le tocaba la última vez que no se pudo.
 */
export type Job = { id: string; bot: string; task: string; rhythm: Rhythm; at: number; minutes?: number; until?: number; contact?: string; notify?: boolean; paused?: boolean; done?: boolean; missed?: number; runs: { at: number; text: string }[]; /** Con qué versión está en la agenda de botzcore; sin ella, la lleva Plus. */ version?: string; /** Quién la programó: en botzcore cada persona lleva las suyas. */ by?: string; /** Parada porque el bot está en pausa. */ rested?: boolean; /** Se está haciendo ahora. */ doing?: boolean; /** Se hace en el escritorio del bot. */ desktop?: boolean; /** Qué fue mal la última vez, como lo dice botzcore. */ trouble?: string };

/** Quién cambió algo por última vez, y cuándo. */
export type Changed = { by: Owner; at: number };
/** Algo que se vende. Sin `stock`, se hace por encargo; `hidden`, si no se ofrece. */
export type Product = { id: string; name: string; group: string; price: number; about: string; stock?: number; photos: string[]; /** Cuánto dura, si es un servicio. */ minutes?: number; hidden?: boolean; changed?: Changed };
/** Lo que se puede cambiar de un producto. */
export type Change = Partial<Pick<Product, 'minutes' | 'name' | 'group' | 'price' | 'about' | 'stock' | 'photos'>>;
/** Algo que se le responde siempre igual a un cliente: cómo se paga, cuánto tarda una entrega. */
export type Fact = { id: string; title: string; text: string; changed?: Changed };
/** Lo que hay que saber del negocio para vender. Es de todos sus bots: lo que cambia uno lo saben los demás. */
export type Business = { /** A qué se dedica (kinds.ts); si no se dice, vende productos. */ kind?: Kind; /** Quiénes atienden las citas. */ staff?: string[]; about: string; web: string; phone: string; place: string; hours: string; facts: Fact[] };

/** Por dónde va un pedido. */
export const steps = [
	{ value: 'nuevo', label: 'Por preparar' },
	{ value: 'preparando', label: 'En preparación' },
	{ value: 'camino', label: 'En camino' },
	{ value: 'entregado', label: 'Entregado' },
	{ value: 'cancelado', label: 'Cancelado' }
] as const;
export type Step = (typeof steps)[number]['value'];
/** Un renglón de un pedido. Guarda el nombre y el precio de cuando se pidió: que el catálogo cambie no cambia lo vendido. */
export type Item = { product?: string; name: string; price: number; many: number };
/** Lo que un cliente compró: qué, por dónde va y si ya lo pagó. `deal` es la venta de la que salió. */
export type Order = { id: string; number: number; contact: string; deal?: string; at: number; by: Owner; items: Item[]; step: Step; paid: boolean; due?: number; note?: string; /** Quién atiende la cita. */ with?: string; /** Cuántos vienen, si es una reserva de mesa. */ seats?: number; /** Cuándo se renovó, si es una suscripción. */ renewed?: number[] };
export const totalOf = (items: Item[]) => items.reduce((sum, one) => sum + one.price * one.many, 0);

/** Dónde se publica. `mark` es el canal cuya marca lleva. */
export const outlets = [
	{ value: 'Instagram', label: 'Instagram', mark: 'Instagram' },
	{ value: 'Facebook', label: 'Facebook', mark: 'Marketplace' },
	{ value: 'WhatsApp', label: 'Estado de WhatsApp', mark: 'WhatsApp' },
	{ value: 'TikTok', label: 'TikTok', mark: 'TikTok' },
	{ value: 'Marketplace', label: 'Marketplace', mark: 'Marketplace' }
] as const;
export type Outlet = (typeof outlets)[number]['value'];
export const outletOf = (value: Outlet) => outlets.find((one) => one.value === value)!;
/** Algo que se publica a una hora. `done` es si ya salió. Sin `campaign`, va suelta, y también puede traer clientes: lo de Marketplace casi siempre es así. */
export type Post = { id: string; campaign?: string; /** Lo que se vende en ella. */ product?: string; outlet: Outlet; text: string; photo?: string; at: number; by: Owner; done?: boolean; /** Por qué no salió. */ trouble?: string };
/** Por dónde va una campaña. */
export const phases = [
	{ value: 'idea', label: 'En preparación' },
	{ value: 'marcha', label: 'En marcha' },
	{ value: 'pausa', label: 'En pausa' },
	{ value: 'fin', label: 'Terminada' }
] as const;
export type Phase = (typeof phases)[number]['value'];
export const phaseName = (phase: Phase) => phases.find((one) => one.value === phase)!.label;
/** Algo que se hace para traer clientes. Lo que trajo se sabe por los contactos que dicen venir de ella. `room` es el grupo en que se habla. */
export type Campaign = { id: string; name: string; goal: string; owner: Owner; product?: string; phase: Phase; from: number; until?: number; budget?: number; spent?: number; room?: string };

/** Dónde se pagan anuncios, cada uno con su administrador: un bot lo maneja desde su navegador. */
export const adsites = [
	{ value: 'Meta', name: 'Meta Ads', shown: 'Facebook, Instagram y WhatsApp', url: 'https://adsmanager.facebook.com', enter: 'Inicia sesión con la cuenta de Facebook que administra tus anuncios.' },
	{ value: 'TikTok', name: 'TikTok Ads', shown: 'TikTok', url: 'https://ads.tiktok.com', enter: 'Inicia sesión con tu cuenta de TikTok para empresas.' },
	{ value: 'Google', name: 'Google Ads', shown: 'Búsquedas, YouTube y mapas', url: 'https://ads.google.com', enter: 'Inicia sesión con la cuenta de Google que paga tus anuncios.' }
] as const;
export type AdSite = (typeof adsites)[number]['value'];
export const siteOf = (value: AdSite) => adsites.find((one) => one.value === value)!;
/** Una cuenta publicitaria, abierta en el navegador de un bot. `cap` es lo más que pueden gastar al día sus anuncios encendidos: ningún bot lo pasa. */
export type AdAccount = { site: AdSite; bot: string; account: string; inside: boolean; cap?: number; seen?: number; trouble?: string };
/** Un anuncio pagado. `daily` es lo que gasta al día; `seen` y `clicks`, a cuántos llegó y cuántos lo tocaron. */
export type Ad = { id: string; site: AdSite; name: string; campaign?: string; on: boolean; daily: number; spent: number; seen: number; clicks: number; photo?: string; /** Por qué no se pudo cambiar la última vez. */ trouble?: string };
/** Lo gastado en una campaña: lo de sus anuncios, si los tiene; si no, lo que la persona anotó. */
export const spentOf = (one: Campaign, ads: Ad[] = []) => {
	const its = ads.filter((ad) => ad.campaign === one.id);
	return its.length ? its.reduce((sum, ad) => sum + ad.spent, 0) : (one.spent ?? 0);
};

/** Lo que un bot quiere hacer y espera el visto bueno. */
/** De una venta (`deal`), o de alguien con quien aún no hay ninguna (`contact`). */
export type Proposal = { id: string; bot: string; deal?: string; contact?: string; at: number; said: string } & (
	| { does: 'mensaje'; draft: string }
	/** Quiere preguntar algo en un grupo. */
	| { does: 'consulta'; group: string; draft: string }
	/** Pide llevar un chat que no es suyo. */
	| { does: 'tomar' }
	| { does: 'mover'; to: Stage }
	| { does: 'tarea'; task: string; due: number }
	| { does: 'pedido'; items: Item[]; due?: number; with?: string; seats?: number }
	| { does: 'catalogo'; product: string; change: Change }
	| { does: 'negocio'; fact: string; text: string }
	| { does: 'publicar'; post: Pick<Post, 'campaign' | 'product' | 'outlet' | 'text' | 'photo' | 'at'> }
	| { does: 'anuncios'; ad: string; change: Partial<Pick<Ad, 'on' | 'daily'>> }
);

/** Con qué se compara lo que se vende: desde cuándo se usa el CRM, lo que se vendía al mes antes y lo que se paga al mes. */
export type Results = { since: number; before?: number; cost?: number };

/**
 * Algo que un bot tiene por hacer de verdad, casi siempre en su navegador, de una en una. Se guarda con lo demás: si se cierra el CRM
 * a la mitad, se sabe qué quedó sin terminar. `at` es desde cuándo se puede empezar, y `since`, desde cuándo lo está haciendo.
 */
export type Chore = { id: string; bot: string; at: number; since?: number } & (
	/** Pensar qué se le contesta a quien acaba de escribir. */
	| { does: 'contestar'; channel: Web; contacts: string[] }
	| { does: 'enviar'; contact: string; said: string }
	| { does: 'reaccionar'; contact: string; said: string; emoji: string; off: boolean }
	| { does: 'revisar'; channel: Web }
	| { does: 'listar'; channel: Web }
	| { does: 'historial'; contact: string }
	| { does: 'publicar'; post: string }
	| { does: 'leer'; site: AdSite }
	| { does: 'anuncio'; ad: string; change: Partial<Pick<Ad, 'on' | 'daily'>> }
	| { does: 'tarea'; job: string }
);

/** Lo que se hace con las cuentas del negocio, sin que el bot toque nada. */
export const ours: readonly Chore['does'][] = ['enviar', 'reaccionar', 'revisar', 'listar', 'historial'];

/** `past` son los bots que ya no están, para saber de quién es lo que hicieron. */
export type Data = { /** Si Plus lleva también los chats con los clientes. Sin decirlo, solo si ya leía alguna cuenta. */ chats?: boolean; /** Lo pendiente que se dejó para luego, y hasta cuándo; sin hora, del todo. */ aside?: { id: string; until: number; /** De cuándo era lo que se quitó: si se vuelve a preguntar, vuelve. */ at?: number }[]; /** Lo que los bots dijeron tener pendiente de la persona, y cuándo lo dijo cada uno, con lo último que había entonces en su Home. */ dues?: Due[]; /** Los casos que un bot explicó mejor, por el nombre de su pendiente. */ briefs?: ({ id: string; at: number } & Brief)[]; duesAt?: Record<string, { at: number; after: string; /** Ya se le pidió qué es cada cosa y para dónde va. */ full?: boolean }>; /** Hasta cuándo se recogió lo que cada bot deja al hacer lo programado. */ gathered?: Record<string, number>; /** Lo que los bots preguntaron en los grupos. */ asked?: Asking[]; bots: Bot[]; past?: Bot[]; rooms?: Room[]; jobs?: Job[]; business?: Business; products?: Product[]; orders?: Order[]; campaigns?: Campaign[]; posts?: Post[]; ads?: Ad[]; adAccounts?: AdAccount[]; results?: Results; contacts: Contact[]; deals: Deal[]; talks: Talk[]; tasks: Task[]; events: Event[]; proposals: Proposal[]; chores?: Chore[]; /** Dónde están abiertas las cuentas del negocio, WhatsApp y las demás: se entra una vez en cada una, y vale para todos los bots. */ seat?: Seat; seats?: { Facebook?: Seat; Instagram?: Seat; Zeller?: Seat }; /** Cada cuántos minutos se leen los canales. */ pace?: number; /** Lo que solo sabe este negocio, para que la señal de un aviso no diga de quién es. */ bell?: string };

/** Lo que un bot puede hacer, dicho como lo dice cada tipo de negocio. */
export const deedsOf = (trade: Trade) =>
	deeds.map((one) => ({
		...one,
		...(one.value === 'pedido' && { label: `Registrar ${trade.order.many}` }),
		...(one.value === 'catalogo' && { label: trade.value === 'tienda' ? one.label : `Cambiar ${trade.catalog.title.toLowerCase()}`, said: trade.stock ? one.said : 'Precios, descripciones y fotos.' })
	}));
