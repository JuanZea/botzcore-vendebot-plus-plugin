import { quick, Refused } from '../crm/quick.svelte';
import type { Seat } from '../crm/types';

// Lo que se ve en el navegador de una cuenta del negocio, en directo, y lo que la persona hace en él cuando lo toma. Va por el programa
// de Plus: una imagen tras otra mientras se mira, y los gestos en tandas y en orden.

/** Lo que mide su pantalla (engine/src/browser.rs). */
export const size = { width: 1280, height: 800 };
export type Acted =
	| { t: 'move'; x: number; y: number; buttons: number; mods: number }
	| { t: 'down' | 'up'; x: number; y: number; button: number; buttons: number; clicks: number; mods: number }
	| { t: 'wheel'; x: number; y: number; dx: number; dy: number; mods: number }
	| { t: 'key'; down: boolean; key: string; code: string; vk: number; text?: string; mods: number; repeat: boolean }
	| { t: 'text'; text: string };
type Frame = { image?: string; n?: number; closed?: boolean; tabs?: { url: string; active: boolean }[] };

const pause = (ms: number) => new Promise((done) => setTimeout(done, ms));

export class Sight {
	image = $state('');
	/** La página que se ve. */
	url = $state('');
	/** Si está apagado: se enciende solo cuando hace falta. */
	closed = $state(false);
	trouble = $state('');
	/** Si la persona lo tiene en la mano. */
	mine = $state(false);
	#seat?: Seat;
	#turn = 0;
	#acted: Acted[] = [];
	#sending = false;

	/** Lo empieza a mirar. Lo que da de vuelta deja de mirarlo. */
	watch(seat: Seat): () => void {
		const turn = ++this.#turn;
		if (this.#seat?.profile !== seat.profile) [this.image, this.url, this.closed, this.trouble] = ['', '', false, ''];
		this.#seat = seat;
		void this.#look(turn);
		return () => {
			if (turn !== this.#turn) return;
			this.#turn++;
			this.take(false);
		};
	}
	async #look(turn: number) {
		let seen = 0;
		let failed = 0;
		while (turn === this.#turn) {
			if (document.hidden) {
				await pause(500);
				continue;
			}
			try {
				const got = await quick.ask<Frame>(this.#seat!, 'frame', { seen }, 20_000);
				if (turn !== this.#turn) return;
				failed = 0;
				if (this.trouble) this.trouble = '';
				if (this.closed !== !!got.closed) this.closed = !!got.closed;
				if (got.closed) seen = 0;
				if (got.image) [this.image, seen] = [`data:image/jpeg;base64,${got.image}`, got.n ?? seen];
				const url = got.tabs?.find((one) => one.active)?.url;
				if (url !== undefined && url !== this.url) this.url = url;
				// Mirando basta con unas cuantas imágenes por segundo; con el control hay que ver lo que se hace.
				await pause(got.closed ? 2000 : this.mine ? (got.image ? 25 : 90) : 400);
			} catch (wrong) {
				if (turn !== this.#turn) return;
				if (++failed > 2) this.trouble = wrong instanceof Error ? wrong.message : 'El navegador del negocio no contesta';
				await pause(Math.min(1000 * failed, 5000));
			}
		}
	}
	take(on: boolean) {
		if (!this.#seat || this.mine === on) return;
		this.mine = on;
		this.#acted = [];
		if (on) quick.taken.add(this.#seat.profile);
		else quick.taken.delete(this.#seat.profile);
		void quick.ask(this.#seat, 'hold', { on }).catch(() => undefined);
	}
	/** Lo seguido del ratón se funde: lo que cuenta es dónde acaba. */
	act(acted: Acted) {
		if (!this.mine) return;
		const last = this.#acted.at(-1);
		if (acted.t === 'move' && last?.t === 'move') this.#acted[this.#acted.length - 1] = acted;
		else if (acted.t === 'wheel' && last?.t === 'wheel') this.#acted[this.#acted.length - 1] = { ...acted, dx: last.dx + acted.dx, dy: last.dy + acted.dy };
		else this.#acted.push(acted);
		void this.#send();
	}
	async #send() {
		if (this.#sending || !this.#seat) return;
		this.#sending = true;
		try {
			while (this.#acted.length) await quick.ask(this.#seat, 'input', { events: this.#acted.splice(0, 60) }, 20_000);
		} catch (wrong) {
			// Lo que no llegó se pierde: lo que se ve dirá qué pasó.
			this.#acted = [];
			if (!(wrong instanceof Refused)) this.trouble = 'Se cortó un momento la línea con tu equipo';
		} finally {
			this.#sending = false;
		}
	}
}
