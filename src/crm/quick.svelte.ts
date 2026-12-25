import type { BotzcoreKit, Machine } from '../shell/plugin';
import type { Raw, Row } from './skim';

// El navegador automatizado: un Chrome o Edge aparte, en la máquina de la persona, que maneja el programa de Plus (engine/) con órdenes
// fijas. No piensa nada: abre el chat, escribe, envía y comprueba que salió, en un par de segundos. Tiene la sesión de WhatsApp del negocio:
// se entra una vez, con el código, y vale para todos sus bots.

/** Dónde está: en qué máquina, y con qué perfil de navegador. */
export type Seat = { machine: string; profile: string };
/** Algo que sale de una vez: un texto, o un archivo con su pie. `to`, el mensaje de WhatsApp al que responde. */
export type Sent = { text: string; file?: { name: string; type: string; data: string }; to?: string };
const slice = 600_000;
/** Lo que el programa dice que no pudo, en palabras para la persona. */
export class Refused extends Error {}
/** WhatsApp está sin entrar ahí. */
export class Shut extends Error {}

const within = <T>(asked: Promise<T>, ms: number): Promise<T> =>
	new Promise((done, failed) => {
		const late = setTimeout(() => failed(new Error('El equipo tardó demasiado en contestar')), ms);
		asked.then(done, failed).finally(() => clearTimeout(late));
	});

/** Lo que puede fallar antes de mandar nada. Con cualquier otra cosa no se sabe si salió. */
const before = [/no está a la vista/i, /no se pudo abrir ese chat/i, /no se puede escribir/i, /a medio escribir/i, /no quedó escrito/i, /no se puede mandar/i, /demasiados navegadores/i, /no enseñó el archivo/i, /no llegó entero/i];
export const unsent = (wrong: unknown) => wrong instanceof Refused && before.some((one) => one.test(wrong.message));

class Quick {
	#kit?: BotzcoreKit;
	begin(kit: BotzcoreKit) {
		this.#kit = kit;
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
		if (!this.#kit?.tell) throw new Error('Tu botzcore no arranca el navegador automatizado. Actualízalo');
		if (!this.nameOf(seat.machine)) throw new Error('El equipo del modo rápido no contesta: enciéndelo');
		const got = (await within(this.#kit.tell(seat.machine, { does, profile: seat.profile, ...said }), ms)) as ({ wrong?: string } & T) | undefined;
		if (!got) throw new Error('El navegador automatizado no contestó');
		if (got.wrong) throw new Refused(got.wrong.replace(/\.$/, ''));
		return got;
	}
	state = async (seat: Seat) => (await this.ask<{ state: 'loading' | 'qr' | 'ready' }>(seat, 'wa.state', {}, 75_000)).state;
	/** Espera a que WhatsApp esté dentro: al arrancar tarda unos segundos en pintar los chats. */
	async ready(seat: Seat): Promise<void> {
		for (let nth = 0; nth < 40; nth++) {
			const now = await this.state(seat);
			if (now === 'ready') return;
			if (now === 'qr') throw new Shut('El modo rápido se quedó sin sesión: vuelve a escanear el código');
			await new Promise((done) => setTimeout(done, 700));
		}
		throw new Error('WhatsApp Web no terminó de abrir');
	}
	chats = async (seat: Seat) => (await this.ask<{ chats: Row[] }>(seat, 'wa.chats')).chats;
	read = async (seat: Seat, chat: string, most: number) => (await this.ask<{ chat: { group: boolean; messages: Raw[] } }>(seat, 'wa.read', { chat, most })).chat;
	/** Si no se puede citar, sale sin la cita: lo que importa es que llegue. */
	async send(seat: Seat, chat: string, what: Sent): Promise<string> {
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
		const go = (it: Sent) => this.ask<{ sent: string }>(seat, 'wa.send', { chat, ...it, file }, 90_000);
		try {
			return (await go(what)).sent;
		} catch (wrong) {
			if (!what.to || !(wrong instanceof Refused) || !/citar/i.test(wrong.message)) throw wrong;
			return (await go({ ...what, to: undefined })).sent;
		}
	}
	react = (seat: Seat, chat: string, id: string, emoji: string) => this.ask(seat, 'wa.react', { chat, id, emoji });
	/** Lo que hay antes de lo que se ve al abrir un chat. `more`, si puede quedar más arriba. */
	past = async (seat: Seat, chat: string) => (await this.ask<{ chat: { messages: Raw[]; more: boolean } }>(seat, 'wa.past', { chat, most: 50 }, 60_000)).chat;
}
export const quick = new Quick();
