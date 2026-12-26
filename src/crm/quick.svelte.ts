import { SvelteSet } from 'svelte/reactivity';
import type { BotzcoreKit, Machine } from '../shell/plugin';
import { crm } from './crm.svelte';
import { shelveWith } from './files';
import { pause } from './pace';
import type { Raw, Row } from './skim';
import { accountOf, inboxOf, type Seat, type Web } from './types';

// Las cuentas del negocio: un Chrome o Edge aparte, en la máquina de la persona, que maneja el programa de Plus (engine/) con órdenes
// fijas. No piensa nada: abre el chat, escribe, envía y comprueba que salió, en unos segundos. En cada cuenta se entra una vez, y vale
// para todos los bots del negocio. Messenger y Marketplace van con la misma, la de Facebook.

/** Con qué nombre atiende el programa cada canal. Los chats de Marketplace son una carpeta de Messenger. */
const wayOf: Record<Web, string> = { WhatsApp: 'wa', Messenger: 'ms', Marketplace: 'ms', Instagram: 'ig', Zeller: 'zl' };

/** Algo que sale de una vez: un texto, o un archivo con su pie. `to`, el mensaje al que responde. */
export type Sent = { text: string; file?: { name: string; type: string; data: string; /** Ya está en la máquina que envía, con esta clave. */ shelf?: string }; to?: string };
/** Cómo está la página de una cuenta: sin entrar, dentro, en otra página, o tapada por un aviso que tiene que ver la persona. */
export type Standing = 'loading' | 'out' | 'ready' | 'away' | 'notice';
const slice = 600_000;
/** Un archivo, escrito en base64. */
export const lettersOf = (file: Blob) =>
	new Promise<string>((done, fail) => {
		const reader = new FileReader();
		reader.onload = () => done(String(reader.result).split(',', 2)[1] ?? '');
		reader.onerror = () => fail(reader.error);
		reader.readAsDataURL(file);
	});
/** Lo que el programa dice que no pudo, en palabras para la persona. */
export class Refused extends Error {}
/** La cuenta está sin entrar ahí. */
export class Shut extends Error {}

const within = <T>(asked: Promise<T>, ms: number): Promise<T> =>
	new Promise((done, failed) => {
		const late = setTimeout(() => failed(new Error('El equipo tardó demasiado en contestar')), ms);
		asked.then(done, failed).finally(() => clearTimeout(late));
	});

/** Lo que puede fallar antes de mandar nada. Con cualquier otra cosa no se sabe si salió. */
const before = [/no está a la vista/i, /no se pudo abrir/i, /no se puede escribir/i, /a medio escribir/i, /no quedó escrito/i, /no se puede mandar/i, /solo se puede mandar/i, /demasiados navegadores/i, /no enseñó el archivo/i, /no se pudo preparar/i, /no lo dejó salir/i, /plus envía textos/i, /no llegó entero/i, /hay un borrador/i, /inicia sesión/i, /hay un aviso/i, /no se encontró la (caja|lista)/i, /tienes el control/i, /varios chats/i, /no se encontró dónde adjuntar/i, /no se pudo adjuntar/i, /la lista de chats no/i];
export const unsent = (wrong: unknown) => wrong instanceof Refused && before.some((one) => one.test(wrong.message));

class Quick {
	#kit?: BotzcoreKit;
	/** Las sesiones que la persona tiene en la mano ahora: mientras, no se toca nada en ellas. */
	readonly taken = new SvelteSet<string>();
	begin(kit: BotzcoreKit) {
		this.#kit = kit;
		if (!kit.tell) return;
		// Al que guarda los datos, que es quien tiene las cuentas y envía.
		const ask = async <T>(does: string, said: object): Promise<T> => {
			const machine = this.machine();
			if (!machine || !this.#kit?.tell) throw new Error('El equipo que envía no contesta');
			const got = (await within(this.#kit.tell(machine.id, { does, ...said }), 45_000)) as { wrong?: string } & T;
			if (!got || got.wrong) throw new Refused(got?.wrong ?? 'El equipo que envía no contestó');
			return got;
		};
		const who = crypto.randomUUID();
		crm.alone = async (place) => {
			const began = Date.now();
			while ((await ask<{ mine?: boolean }>('turn', { place, who })).mine === false) {
				if (Date.now() - began > 9000) break;
				await pause(120);
			}
			return () => void ask('turn', { place, who, over: true }).catch(() => undefined);
		};
		type Kept = { none?: boolean; coming?: boolean; type: string; size: number; data: string };
		shelveWith({
			async put(key, file) {
				if (file.size > 8 * 1024 * 1024) return;
				const data = await lettersOf(file);
				for (let at = 0; at === 0 || at < data.length; at += slice) await ask('file.put', { key, type: file.type, first: !at, last: at + slice >= data.length, data: data.slice(at, at + slice) });
			},
			async get(key) {
				const { none, type, size, data: first } = await ask<Kept>('file.get', { key, from: 0 });
				if (none) return;
				let data = first;
				while (data.length < size) {
					const more = (await ask<Kept>('file.get', { key, from: data.length })).data;
					if (!more) return;
					data += more;
				}
				return new Blob([Uint8Array.from(atob(data), (one) => one.charCodeAt(0))], { type });
			},
			async have(key) {
				const { none, coming, type } = await ask<Kept>('file.get', { key, have: true });
				return none ? { coming } : { type };
			}
		});
	}
	/** La máquina en que corre: la que guarda los datos del negocio, o esta. */
	machine(): Machine | undefined {
		const all = this.#kit?.tell ? (this.#kit.machines?.() ?? []) : [];
		return all.find((one) => one.keeps) ?? all.find((one) => one.here) ?? all[0];
	}
	nameOf = (id: string) => this.#kit?.machines?.().find((one) => one.id === id)?.name;
	/** Si este botzcore arranca programas de plugins. */
	get able() {
		return typeof this.#kit?.tell === 'function';
	}
	async ask<T>(seat: Seat, does: string, said: object = {}, ms = 45_000): Promise<T> {
		if (!this.#kit?.tell) throw new Error('Tu botzcore no arranca programas de plugins. Actualízalo');
		if (!this.nameOf(seat.machine)) throw new Error('El equipo con las cuentas del negocio no contesta: enciéndelo');
		const got = (await within(this.#kit.tell(seat.machine, { does, profile: seat.profile, ...said }), ms)) as ({ wrong?: string } & T) | undefined;
		if (!got) throw new Error('El navegador del negocio no contestó');
		if (got.wrong) throw new Refused(got.wrong.replace(/\.$/, ''));
		return got;
	}
	async state(seat: Seat, channel: Web): Promise<Standing> {
		const { state } = await this.ask<{ state: string }>(seat, `${wayOf[channel]}.state`, {}, 75_000);
		return state === 'qr' || state === 'login' ? 'out' : (state as Standing);
	}
	home = (seat: Seat, channel: Web) => this.ask(seat, 'go', { url: inboxOf[accountOf(channel)] });
	/** Espera a que los chats estén a la vista: al arrancar tardan unos segundos. */
	async ready(seat: Seat, channel: Web): Promise<void> {
		const name = accountOf(channel);
		let out = 0;
		let sent = false;
		for (let nth = 0; nth < 40; nth++) {
			const now = await this.state(seat, channel);
			if (now === 'ready') return;
			// Al arrancar, la página enseña un momento la entrada aunque ya se esté dentro.
			out = now === 'out' ? out + 1 : 0;
			if (out > 3) throw new Shut(`La sesión de ${name} se cerró: vuelve a entrar`);
			if (now === 'notice') throw new Error(`${name} enseña un aviso que tapa los chats: toma el control y respóndelo`);
			if (now === 'away' && !sent) {
				sent = true;
				await this.home(seat, channel);
			}
			await pause(700);
		}
		throw new Error(`${name} no terminó de abrir`);
	}
	async chats(seat: Seat, channel: Web): Promise<Row[]> {
		const { chats } = await this.ask<{ chats: Row[] }>(seat, `${wayOf[channel]}.chats`);
		return accountOf(channel) === 'Facebook' ? chats.filter((one) => (one.folder === 'Marketplace') === (channel === 'Marketplace')) : chats;
	}
	read = async (seat: Seat, channel: Web, chat: string, most: number) => (await this.ask<{ chat: { group: boolean; messages: Raw[]; photo?: string; /** Su número, donde se sabe. */ phone?: string; /** Los stickers que se ven, por el mensaje en que van. */ stickers?: Record<string, string> } }>(seat, `${wayOf[channel]}.read`, { chat, most })).chat;
	/** La foto de perfil de un chat, mirada en la lista, sin abrirlo. Nada, si no tiene o no asoma. */
	face = async (seat: Seat, channel: Web, chat: string) => (await this.ask<{ photo?: string | null }>(seat, `${wayOf[channel]}.face`, { chat }, 20_000)).photo ?? undefined;
	/** La misma, en grande. Abre ese chat: solo se pide de uno ya leído. */
	portrait = async (seat: Seat, chat: string) => await this.ask<{ photo?: string | null; /** Se dejó a medias: había algo que mandar. */ later?: boolean }>(seat, 'wa.portrait', { chat }, 20_000);
	/** Si no se puede citar, sale sin la cita: lo que importa es que llegue. */
	async send(seat: Seat, channel: Web, chat: string, what: Sent): Promise<string> {
		let file: object | undefined;
		if (what.file) {
			const { data, ...its } = what.file;
			file = what.file;
			// Desde otro equipo, como el teléfono, la línea de botzcore corta a quien diga más de 1 MB de una vez: va a trozos.
			if (data.length > slice) {
				const key = crypto.randomUUID();
				for (let at = 0; at < data.length; at += slice) await this.ask(seat, 'part', { key, first: !at, data: data.slice(at, at + slice) }).catch(() => Promise.reject(new Refused('Ese archivo no llegó entero.')));
				file = { ...its, key };
			}
		}
		const go = (it: Sent) => this.ask<{ sent: string }>(seat, `${wayOf[channel]}.send`, { chat, ...it, file, dry: false }, 90_000);
		try {
			return (await go(what)).sent;
		} catch (wrong) {
			if (!what.to || !(wrong instanceof Refused) || !/citar/i.test(wrong.message)) throw wrong;
			return (await go({ ...what, to: undefined })).sent;
		}
	}
	react = (seat: Seat, chat: string, id: string, emoji: string) => this.ask(seat, 'wa.react', { chat, id, emoji });
	/** El sonido de una nota de voz. Para quien la mandó queda oída: solo se pide cuando la persona la quiere oír. */
	async listen(seat: Seat, channel: Web, chat: string, id: string): Promise<Blob> {
		const ask = (from: number) => this.ask<{ type: string; size: number; data: string }>(seat, `${wayOf[channel]}.listen`, { chat, id, from }, 60_000);
		const { type, size, data: first } = await ask(0);
		let data = first;
		while (data.length < size) {
			const { data: more } = await ask(data.length);
			if (!more) throw new Refused('Esa nota de voz no llegó entera');
			data += more;
		}
		return new Blob([Uint8Array.from(atob(data), (one) => one.charCodeAt(0))], { type });
	}
	/** Lo que hay antes de lo que se ve al abrir un chat. `more`, si puede quedar más arriba. */
	past = async (seat: Seat, channel: Web, chat: string) => (await this.ask<{ chat: { messages: Raw[]; more: boolean } }>(seat, `${wayOf[channel]}.past`, { chat, most: 50 }, 60_000)).chat;
}
export const quick = new Quick();
