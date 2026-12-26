import { aloud } from '../shell/asked';
import { seedOf } from '@botzcore/ui';
import { crm } from '../crm/crm.svelte';
import { simple } from './rooms';
import { hung, picked, ring } from './tones';

// Una llamada con un bot, o con un grupo. Se le habla y contesta en voz alta, y todo queda escrito en su chat. Quien contesta es el bot de
// verdad, por el mismo camino que un mensaje escrito; el oído y la voz son los del navegador, que escribe lo que se dice y lee en alto.
// Sigue aunque se cambie de pantalla.

type Heard = { resultIndex: number; results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }> };
type Ear = EventTarget & { lang: string; continuous: boolean; interimResults: boolean; start(): void; stop(): void; abort(): void; onresult: ((event: Heard) => void) | null; onerror: ((event: { error: string }) => void) | null; onend: (() => void) | null };
const earOf = () => (globalThis as unknown as Record<string, (new () => Ear) | undefined>);

/** Las voces de este equipo que hablan español. */
export const voices = () => (globalThis.speechSynthesis?.getVoices() ?? []).filter((one) => one.lang.toLowerCase().startsWith('es'));
/** Dice algo con la voz de un bot. Cada uno tiene su tono, para distinguirlos si comparten voz. */
export function utter(bot: string, text: string): SpeechSynthesisUtterance {
	const said = new SpeechSynthesisUtterance(text);
	const all = voices();
	const seed = seedOf(bot);
	const voice = all.find((one) => one.name === crm.bot(bot)?.voice) ?? all[seed % Math.max(1, all.length)];
	if (voice) said.voice = voice;
	said.lang = voice?.lang ?? 'es-CO';
	said.pitch = 0.9 + (seed % 5) * 0.08;
	said.rate = 1.05;
	return said;
}

class Call {
	/** La conversación con la que se habla. */
	room = $state<string>();
	phase = $state<'connecting' | 'live'>('connecting');
	muted = $state(false);
	/** El bot que habla ahora. */
	speaking = $state<string>();
	/** Si se está oyendo a la persona, y lo que lleva dicho. */
	hearing = $state(false);
	draft = $state('');
	/** Por qué no se oye, si no se oye: entonces se le escribe, y él contesta hablando. */
	trouble = $state('');
	since = $state(0);
	/** Si se ve a pantalla completa, o pequeña mientras se hace otra cosa. */
	big = $state(true);
	/** Dónde está la pequeña, y lo que ocupa: hacia ahí se encoge la grande. */
	spot = $state.raw<{ x: 'left' | 'center' | 'right'; y: 'top' | 'bottom' }>();
	box?: { x: number; y: number; wide: number; high: number };
	/** La que se acaba de colgar: se dice un momento cuánto duró. */
	ended = $state.raw<{ room: string; seconds: number }>();
	/** Cuánta voz hay, de 0 a 1, para la onda. No se vigila: se lee en cada imagen. */
	level = 0;

	#ear?: Ear;
	#mic?: MediaStream;
	#sound?: AudioContext;
	#frame = 0;
	#stop?: () => void;
	#nth = 0;
	/** Deja de dar tono. */
	#ringing?: () => void;
	#queue: { bot: string; text: string }[] = [];

	async start(id: string) {
		if (this.room === id) return void (this.big = true);
		this.end();
		const nth = ++this.#nth;
		this.room = id;
		this.big = true;
		this.ended = undefined;
		this.phase = 'connecting';
		this.#ringing = ring();
		this.muted = false;
		this.trouble = '';
		this.draft = '';
		this.#say();
		// El navegador pregunta por el micrófono: se espera lo que tarde la persona en contestar.
		await Promise.all([this.#open(nth), new Promise((done) => setTimeout(done, 2400))]);
		if (nth !== this.#nth) return;
		this.#ringing?.();
		picked();
		this.phase = 'live';
		this.since = Date.now();
		const room = () => crm.rooms.find((one) => one.id === id);
		const first = room()?.bots[0];
		let read = room()?.said.length ?? 0;
		// Lo que escriben los bots mientras dura, se dice.
		this.#stop = $effect.root(() => {
			$effect(() => {
				const said = room()?.said ?? [];
				if (!room()) return void queueMicrotask(() => this.end());
				for (const one of said.slice(read)) if (one.by !== 'yo' && one.text) this.#queue.push({ bot: one.by, text: aloud(simple(one.text), one.choices) });
				read = said.length;
				this.#next();
			});
		});
		if (first) crm.greet(id, first, `Hola. Te escucho.`);
		this.#listen();
	}
	async #open(nth: number) {
		try {
			const mic = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
			if (nth !== this.#nth) return mic.getTracks().forEach((one) => one.stop());
			this.#mic = mic;
			this.#sound = new AudioContext();
			const meter = this.#sound.createAnalyser();
			meter.fftSize = 512;
			this.#sound.createMediaStreamSource(mic).connect(meter);
			const samples = new Float32Array(meter.fftSize);
			let heard = 0;
			const look = (now: number) => {
				this.#frame = requestAnimationFrame(look);
				if (this.speaking) return;
				let sum = 0;
				if (!this.muted) {
					meter.getFloatTimeDomainData(samples);
					for (const one of samples) sum += one * one;
				}
				this.level = Math.min(1, Math.sqrt(sum / samples.length) * 9);
				if (this.level > 0.12) heard = now;
				const on = heard > 0 && now - heard < 350;
				if (on !== this.hearing) (this.hearing = on), this.#say();
			};
			this.#frame = requestAnimationFrame(look);
			if (!(earOf().SpeechRecognition ?? earOf().webkitSpeechRecognition)) this.trouble = 'Este navegador no sabe escribir lo que dices';
		} catch {
			if (nth === this.#nth) this.trouble = 'Sin micrófono';
		}
	}
	/** Pone el oído, mientras le toque hablar a la persona: si no, el bot se oiría a sí mismo. */
	#listen() {
		const Kind = earOf().SpeechRecognition ?? earOf().webkitSpeechRecognition;
		if (!Kind || this.trouble || this.muted || this.speaking || this.phase !== 'live' || !this.room || this.#ear) return;
		const ear = (this.#ear = new Kind());
		ear.lang = 'es-CO';
		ear.continuous = true;
		ear.interimResults = true;
		ear.onresult = (event) => {
			let going = '';
			for (let at = event.resultIndex; at < event.results.length; at++) {
				const one = event.results[at];
				if (one.isFinal) this.#asked(one[0].transcript.trim());
				else going += one[0].transcript;
			}
			this.draft = going.trim();
		};
		ear.onerror = ({ error }) => {
			if (error === 'not-allowed' || error === 'service-not-allowed') this.trouble = 'Sin permiso para escucharte';
			if (error === 'network') this.trouble = 'Sin conexión para escucharte';
		};
		ear.onend = () => {
			if (this.#ear === ear) this.#ear = undefined;
			// El navegador deja de oír tras un silencio: se sigue.
			if (this.room) setTimeout(() => this.#listen(), 250);
		};
		try {
			ear.start();
		} catch {
			this.#ear = undefined;
		}
	}
	#deaf() {
		const ear = this.#ear;
		this.#ear = undefined;
		this.draft = '';
		ear?.abort();
	}
	#asked(text: string) {
		this.draft = '';
		if (!text || !this.room) return;
		if (/^(bueno,? )?(adiós|chao|hasta luego|cuelga)\b/i.test(text)) return this.end();
		crm.ask(this.room, text[0].toUpperCase() + text.slice(1), true);
	}
	#next() {
		if (this.speaking || !this.#queue.length) return;
		const { bot, text } = this.#queue.shift()!;
		this.#deaf();
		this.speaking = bot;
		this.hearing = false;
		this.#say();
		const over = () => {
			if (this.speaking !== bot) return;
			this.speaking = undefined;
			this.level = 0;
			this.#say();
			if (this.#queue.length) this.#next();
			else this.#listen();
		};
		// Por frases: un texto largo de una vez, algunos navegadores lo cortan a los quince segundos.
		const parts = text.match(/[^.!?…]+[.!?…]*/g) ?? [text];
		if (!('speechSynthesis' in window)) return void setTimeout(over, text.length * 60);
		speechSynthesis.cancel();
		for (const [at, part] of parts.entries()) {
			const said = utter(bot, part.trim());
			said.onboundary = () => (this.level = 0.45 + Math.random() * 0.45);
			if (at === parts.length - 1) said.onend = said.onerror = over;
			speechSynthesis.speak(said);
		}
		// Donde no hay voz que suene, tampoco avisa de que acabó.
		setTimeout(() => this.speaking === bot && !speechSynthesis.speaking && over(), 1500);
	}
	/** Deja de oír al bot, y le toca a la persona. */
	interrupt() {
		this.#queue = [];
		this.speaking = undefined;
		this.level = 0;
		globalThis.speechSynthesis?.cancel();
		this.#say();
		this.#listen();
	}
	mute() {
		this.muted = !this.muted;
		if (this.muted) this.#deaf();
		else this.#listen();
	}
	/** Lo cuenta a las caras: quién habla, y que los demás escuchan. */
	#say() {
		const bots = crm.rooms.find((one) => one.id === this.room)?.bots ?? [];
		crm.voicing = !this.room ? undefined : this.speaking ? { bots: [this.speaking], mood: 'conferring', words: 'Hablando' } : { bots, mood: this.phase === 'connecting' ? 'waiting' : 'listening', words: this.phase === 'connecting' ? 'Contestando' : 'Escuchando' };
	}
	end() {
		const id = this.room;
		if (!id) return;
		const seconds = this.phase === 'live' ? Math.max(1, Math.round((Date.now() - this.since) / 1000)) : 0;
		this.#nth++;
		this.#ringing?.();
		hung();
		const ended = (this.ended = { room: id, seconds });
		setTimeout(() => this.ended === ended && (this.ended = undefined), 1800);
		this.room = undefined;
		this.speaking = undefined;
		this.hearing = false;
		this.level = 0;
		this.#queue = [];
		this.#stop?.();
		this.#stop = undefined;
		this.#deaf();
		cancelAnimationFrame(this.#frame);
		this.#mic?.getTracks().forEach((one) => one.stop());
		void this.#sound?.close();
		this.#mic = this.#sound = undefined;
		globalThis.speechSynthesis?.cancel();
		this.#say();
		if (seconds && crm.rooms.some((one) => one.id === id)) crm.called(id, seconds);
	}
}
export const call = new Call();
