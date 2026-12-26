import { crm } from '../crm/crm.svelte';
import { faces } from '../crm/faces.svelte';
import { plain } from '../ui/plain';
import type { Channel, Contact } from '../crm/types';
import { facebook, instagram, messenger, whatsapp, zeller } from '../ui/marks';
import { heart } from './heart.svelte';
import { route } from './route.svelte';
import { pairFor, seal, type Keys } from './sealed';

// Los avisos en el teléfono: quien escribe sale con su nombre, lo que dijo y su foto, como en su canal. Los lleva botzcore, que ya sabe
// mandarlos: el equipo que lee los canales sella cada uno para cada teléfono que los pidió, y la nube lo entrega sin poder leerlo. La foto no
// viaja: cada teléfono la deja preparada. En iPhone el icono es siempre el de la aplicación; el teléfono no deja poner otro.

type Prefs = { ready: boolean; question: boolean; error: boolean; quiet: boolean; live: boolean; identify: boolean; previewKey?: string; plugins?: string[]; muted: string[]; faces: Record<string, unknown> };
type Told = { publicKey?: string; prefs?: Prefs; plugins?: true; keys?: string[] };

const quiet: Prefs = { ready: false, question: false, error: false, quiet: false, live: false, identify: true, muted: [], faces: {} };
const phoneApple = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const wait = (ms: number) => new Promise<void>((done) => setTimeout(done, ms));

/** El par con que este equipo abre lo suyo. Es el mismo que usa botzcore para sus vistas previas. */
async function keysOf(environment: string): Promise<Keys> {
	const db = await new Promise<IDBDatabase>((done, fail) => {
		const asked = indexedDB.open('botzcore-previews', 1);
		asked.onupgradeneeded = () => asked.result.createObjectStore('keys');
		asked.onerror = () => fail(asked.error);
		asked.onsuccess = () => done(asked.result);
	});
	const run = <T,>(mode: IDBTransactionMode, what: (store: IDBObjectStore) => IDBRequest<T>) =>
		new Promise<T>((done, fail) => {
			const act = db.transaction('keys', mode);
			const got = what(act.objectStore('keys'));
			act.oncomplete = () => done(got.result);
			act.onabort = () => fail(act.error);
		});
	try {
		const had = (await run('readonly', (store) => store.get(environment))) as Keys | undefined;
		if (had) return had;
		const made = await pairFor();
		await run('readwrite', (store) => store.put(made, environment));
		return made;
	} finally {
		db.close();
	}
}

const marks: Partial<Record<Channel, { path: string; ground: string }>> = {
	WhatsApp: { path: whatsapp, ground: '#25d366' },
	Messenger: { path: messenger, ground: '#0866ff' },
	Instagram: { path: instagram, ground: '#d6249f' },
	Marketplace: { path: facebook, ground: '#0866ff' },
	Zeller: { path: zeller, ground: '#0b6b45' }
};
/** La cara de quien escribe, con la marca de su canal en la esquina. Sin foto, su inicial. */
async function portrait(name: string, channel: Channel, photo?: string): Promise<string> {
	const side = 192;
	const canvas = Object.assign(document.createElement('canvas'), { width: side, height: side });
	const brush = canvas.getContext('2d')!;
	brush.imageSmoothingQuality = 'high';
	const round = 176;
	brush.save();
	brush.beginPath();
	brush.arc(round / 2, round / 2, round / 2, 0, Math.PI * 2);
	brush.clip();
	const picture = photo && (await fetch(photo).then((got) => got.blob()).then(createImageBitmap).catch(() => undefined));
	if (picture) brush.drawImage(picture, 0, 0, round, round);
	else {
		const hue = [...name].reduce((sum, one) => (sum * 31 + one.codePointAt(0)!) % 360, 7);
		brush.fillStyle = `oklch(0.89 0.06 ${hue})`;
		brush.fillRect(0, 0, round, round);
		brush.fillStyle = `oklch(0.4 0.1 ${hue})`;
		brush.font = `600 ${round * 0.42}px system-ui, sans-serif`;
		brush.textAlign = 'center';
		brush.textBaseline = 'middle';
		brush.fillText([...name][0]?.toUpperCase() ?? '', round / 2, round / 2 + 5);
	}
	brush.restore();
	const mark = marks[channel];
	if (mark) {
		const size = 74;
		brush.translate(side - size, side - size);
		brush.fillStyle = mark.ground;
		brush.beginPath();
		brush.roundRect(0, 0, size, size, 20);
		brush.fill();
		const part = size * 0.68;
		brush.translate((size - part) / 2, (size - part) / 2);
		brush.scale(part / 24, part / 24);
		brush.fillStyle = '#fff';
		brush.fill(new Path2D(mark.path));
	}
	return canvas.toDataURL('image/png');
}

class Alerts {
	#plugin = 'plus';
	/** Aún no se sabe; botzcore todavía no los lleva; este equipo no puede; apagados, o puestos. */
	state = $state<'looking' | 'none' | 'unable' | 'off' | 'on'>('looking');
	busy = $state(false);
	trouble = $state('');
	said = $state('');
	#key?: string;
	#prefs?: Prefs;

	get environment(): string {
		return heart.places?.in ?? '';
	}
	/** Por qué este equipo no puede, y qué hacer. */
	get how(): string {
		return phoneApple() ? 'En iPhone, instala primero Vendebot Plus: en Safari, toca Compartir y elige «Agregar a Inicio». Luego ábrelo desde su icono y vuelve aquí.' : 'Este navegador no admite avisos. Usa Chrome o Edge.';
	}

	async #ask(action: string, more: Record<string, unknown> = {}, keepalive = false): Promise<Told> {
		const got = await fetch('/door/notifications', { method: 'POST', cache: 'no-store', keepalive, headers: { 'content-type': 'application/json' }, body: JSON.stringify({ environment: this.environment, action, ...more }) });
		if (!got.ok) throw new Error(got.status === 429 ? 'Hay demasiados avisos seguidos. Prueba en un minuto.' : 'Vendebot no pudo guardar los avisos. Vuelve a intentarlo.');
		return (await got.json()) as Told;
	}

	async look(plugin: string): Promise<void> {
		this.#plugin = plugin;
		if (!this.environment) return;
		const told = await this.#ask('read').catch(() => undefined);
		this.#prefs = told?.prefs;
		this.#key = told?.publicKey;
		if (!told?.plugins || !told.publicKey) this.state = 'none';
		else if (!('Notification' in window) || !('PushManager' in window) || !navigator.serviceWorker) this.state = 'unable';
		else this.state = Notification.permission === 'granted' && told.prefs?.plugins?.includes(plugin) ? 'on' : 'off';
	}

	async #run(act: () => Promise<void>): Promise<void> {
		if (this.busy) return;
		this.busy = true;
		this.trouble = this.said = '';
		try {
			await act();
		} catch (wrong) {
			this.trouble = wrong instanceof Error ? wrong.message : 'No se pudo. Vuelve a intentarlo.';
		} finally {
			this.busy = false;
		}
	}

	turnOn = () =>
		this.#run(async () => {
			// Lo primero, y sin esperar a nada: el iPhone solo pregunta si se acaba de tocar.
			if ((await Notification.requestPermission()) !== 'granted') throw new Error('Tu equipo tiene bloqueados los avisos de esta aplicación. Permítelos en sus ajustes y vuelve a intentarlo.');
			const worker = await Promise.race([navigator.serviceWorker.ready, wait(10_000)]);
			if (!worker) throw new Error('Cierra la aplicación, ábrela de nuevo y vuelve a intentarlo.');
			const raw = Uint8Array.from(atob(this.#key!.replaceAll('-', '+').replaceAll('_', '/')), (one) => one.charCodeAt(0));
			const web = await worker.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: raw });
			// Si ya recibía los de sus bots, siguen como estaban.
			const { previewKey, ...was } = this.#prefs ?? quiet;
			const prefs: Prefs = { ...was, identify: true, previewKey: previewKey ?? (await keysOf(this.environment)).public, plugins: [...new Set([...(was.plugins ?? []), this.#plugin])] };
			await this.#ask('save', { prefs, target: { web: web.toJSON() } });
			this.#prefs = prefs;
			this.state = 'on';
			this.#drawn = '';
			void this.draw();
		});

	turnOff = () =>
		this.#run(async () => {
			const prefs = { ...(this.#prefs ?? quiet), plugins: (this.#prefs?.plugins ?? []).filter((one) => one !== this.#plugin) };
			if (prefs.plugins.length || prefs.ready || prefs.question || prefs.error) await this.#ask('save', { prefs });
			else await this.#ask('off');
			this.#prefs = prefs;
			this.state = 'off';
			await caches.delete(this.#store).catch(() => false);
		});

	try = () =>
		this.#run(async () => {
			this.#keys = undefined;
			const sent = await this.#send('prueba', 'Vendebot Plus', 'Así te llegarán los mensajes de tus clientes.', true);
			if (!sent) throw new Error('No hay ningún equipo con los avisos puestos.');
			this.said = 'Enviado. Debería llegar en unos segundos.';
		});

	// De quién es cada aviso. Por la nube solo pasa una señal que no dice nada: sale de su nombre y de algo que solo sabe este negocio.

	#tags = new Map<string, Promise<string>>();
	#tag(what: string): Promise<string> {
		const salt = crm.data.bell;
		const name = `${salt}:${what}`;
		if (!this.#tags.has(name))
			this.#tags.set(
				name,
				crypto.subtle.digest('SHA-256', new TextEncoder().encode(name)).then((got) => {
					const hex = [...new Uint8Array(got).slice(0, 16)].map((one) => one.toString(16).padStart(2, '0')).join('');
					return hex.replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/, '$1-$2-$3-$4-$5');
				})
			);
		return this.#tags.get(name)!;
	}
	#people = () => [...crm.data.contacts.map((one) => ({ name: one.name, channel: one.channel, contact: one })), ...crm.unopened.map((one) => ({ name: one.name, channel: one.channel, unopened: one }))];
	readonly #of = (channel: Channel, name: string) => `${channel}:${plain(name)}`;

	/** El chat del que habla un aviso. */
	async find(tag: string): Promise<{ con?: string; sin?: string } | undefined> {
		for (const one of this.#people()) if ((await this.#tag(this.#of(one.channel, one.name))) === tag) return 'contact' in one ? { con: one.contact.id } : { sin: one.unopened.id };
	}

	// Mandarlos: lo hace el equipo que lee los canales.

	#keys?: { at: number; all: Promise<string[]> };
	async #send(what: string, title: string, text: string, sure = false): Promise<boolean> {
		if (this.state === 'none' || !this.environment) return false;
		if (!this.#keys || Date.now() - this.#keys.at > 60_000) this.#keys = { at: Date.now(), all: this.#ask('plugin.keys', { plugin: this.#plugin }).then((got) => got.keys ?? []) };
		try {
			const keys = (await this.#keys.all).slice(0, 20);
			if (!keys.length) return false;
			crm.data.bell ??= crypto.randomUUID();
			const tag = await this.#tag(what);
			const path = `conversaciones?aviso=${tag}`;
			const said = JSON.stringify({ title: [...title].slice(0, 60).join(''), text: [...text.replace(/\s+/g, ' ').trim()].slice(0, 140).join('') });
			const purpose = ['botzcore plugin notice v1', this.#plugin, tag, path].join(':');
			const sealed = Object.fromEntries(await Promise.all(keys.map(async (key) => [key, await seal(key, purpose, said)])));
			await this.#ask('plugin.tell', { notice: { plugin: this.#plugin, tag, path, sealed } });
			return true;
		} catch (wrong) {
			this.#keys = undefined;
			if (sure) throw wrong;
			return false;
		}
	}
	/** Lo último que se avisó de cada uno: al abrir su chat se vuelve a oír lo mismo. */
	readonly #last = new Map<string, { text: string; at: number }>();
	/** Alguien escribió. Lo de hace rato no se avisa: es de antes de abrir esto. */
	tell(channel: Channel, name: string, text: string, at: number): void {
		const what = this.#of(channel, name);
		const had = this.#last.get(what);
		if (!text || Date.now() - at > 10 * 60_000 || (had?.text === text && Date.now() - had.at < 10 * 60_000)) return;
		this.#last.set(what, { text, at: Date.now() });
		// Si lo está leyendo aquí mismo, ya lo vio.
		if (this.#open === what && document.hasFocus() && !document.hidden) return;
		void this.#send(what, name, text);
	}

	#open?: string;
	/** El chat que se está leyendo en este equipo: de ese no se le avisa. */
	reading(one: Contact): () => void {
		const what = this.#of(one.channel, one.name);
		this.#open = what;
		const view = crypto.randomUUID();
		let sequence = 0;
		const on = this.state === 'on' && !!crm.data.bell;
		const send = (visible: boolean) => on && void this.#tag(what).then((chat) => this.#ask('focus', { chat, visible, view, sequence: ++sequence }, true)).catch(() => undefined);
		const report = () => send(!document.hidden && document.hasFocus());
		const away = () => send(false);
		report();
		const timer = setInterval(() => !document.hidden && document.hasFocus() && send(true), 6000);
		addEventListener('focus', report);
		addEventListener('blur', away);
		addEventListener('pagehide', away);
		document.addEventListener('visibilitychange', report);
		return () => {
			if (this.#open === what) this.#open = undefined;
			clearInterval(timer);
			removeEventListener('focus', report);
			removeEventListener('blur', away);
			removeEventListener('pagehide', away);
			document.removeEventListener('visibilitychange', report);
			away();
		};
	}

	// Las caras, preparadas en este equipo para cuando llegue el aviso.

	get #store(): string {
		return `botzcore-plugin-icons-v1:${this.#plugin}`;
	}
	#drawn = '';
	async draw(): Promise<void> {
		if (this.state !== 'on' || !crm.data.bell || typeof caches === 'undefined') return;
		const people = this.#people().slice(0, 300).map((one) => ({ ...one, photo: 'contact' in one ? faces.of(one.contact.id) : undefined }));
		const now = people.map((one) => `${one.channel}${one.name}${one.photo?.length ?? 0}`).join('|');
		if (now === this.#drawn) return;
		this.#drawn = now;
		const store = await caches.open(this.#store);
		for (const one of people) {
			const at = `/front/plugin-icon/${await this.#tag(this.#of(one.channel, one.name))}`;
			const from = `${one.photo?.length ?? 0}-${one.photo?.slice(-24).replace(/[^\w]/g, '') ?? ''}`;
			if ((await store.match(at))?.headers.get('x-from') === from) continue;
			await store.put(at, new Response(await portrait(one.name, one.channel, one.photo), { headers: { 'x-from': from } }));
			await wait(0);
		}
	}

	/** Lo que se toca en un aviso, con Plus ya abierto. */
	listen(go: (to: URL) => void): () => void {
		const heard = ({ data }: MessageEvent) => {
			if (data?.plugin !== this.#plugin || typeof data.open !== 'string') return;
			const url = new URL(data.open);
			if (url.origin === location.origin && url.pathname.startsWith(`${route.base}/`)) go(url);
		};
		navigator.serviceWorker?.addEventListener('message', heard);
		return () => navigator.serviceWorker?.removeEventListener('message', heard);
	}
}
export const alerts = new Alerts();
