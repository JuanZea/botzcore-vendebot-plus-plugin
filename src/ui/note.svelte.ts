// Una nota de voz que se está grabando. En qué se graba depende de quién la va a oír: a un cliente le llega como un archivo, y lo que
// abren todos los teléfonos es MP4; los bots oyen los tres.

const kinds = {
	cliente: [['audio/mp4;codecs=mp4a.40.2', 'm4a'], ['audio/mp4', 'm4a'], ['audio/ogg;codecs=opus', 'ogg'], ['audio/webm;codecs=opus', 'webm']],
	bot: [['audio/ogg;codecs=opus', 'ogg'], ['audio/webm;codecs=opus', 'webm'], ['audio/mp4', 'm4a']]
} as const;
export type Hearer = keyof typeof kinds;
/** Lo más que dura una, en segundos. */
export const longest = 10 * 60;
export const records = () => typeof MediaRecorder !== 'undefined' && !!navigator.mediaDevices?.getUserMedia;

function refusal(wrong: unknown): string {
	const name = wrong instanceof Error ? wrong.name : '';
	if (name === 'NotAllowedError' || name === 'SecurityError') return 'No hay permiso para usar el micrófono: dáselo en los ajustes del sitio';
	if (name === 'NotFoundError' || name === 'OverconstrainedError') return 'No se encontró ningún micrófono';
	if (name === 'NotReadableError') return 'Otra aplicación está usando el micrófono';
	return 'No se pudo grabar la nota de voz';
}

export class Note {
	state = $state<'idle' | 'asking' | 'going'>('idle');
	seconds = $state(0);
	/** Lo fuerte que ha sonado, de 0 a 1, lo último al final. */
	waves = $state.raw<number[]>([]);
	/** Al llegar a lo más que dura. */
	onfull?: () => void;
	#turn = 0;
	#recorder?: MediaRecorder;
	#stream?: MediaStream;
	#ear?: AudioContext;
	#timer?: ReturnType<typeof setInterval>;
	#parts: Blob[] = [];
	#began = 0;
	#ending = '';

	/** Pide el micrófono y empieza. Nada si lo hizo o si se soltó antes; si no, por qué no. */
	async start(hearer: Hearer): Promise<string | undefined> {
		if (this.state !== 'idle') return;
		const kind = records() ? kinds[hearer].find(([type]) => MediaRecorder.isTypeSupported(type)) : undefined;
		if (!kind) return 'Este navegador no puede grabar notas de voz';
		const turn = ++this.#turn;
		this.state = 'asking';
		try {
			const stream = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true } });
			if (turn !== this.#turn) return void stream.getTracks().forEach((one) => one.stop());
			this.#stream = stream;
			const recorder = new MediaRecorder(stream, { mimeType: kind[0], audioBitsPerSecond: 32_000 });
			this.#parts = [];
			recorder.ondataavailable = ({ data }) => void (turn === this.#turn && data.size && this.#parts.push(data));
			recorder.start(500);
			[this.#recorder, this.#ending, this.#began] = [recorder, kind[1], performance.now()];
			this.seconds = 0;
			this.state = 'going';
			this.#listen(stream);
		} catch (wrong) {
			if (turn !== this.#turn) return;
			this.#rest();
			return refusal(wrong);
		}
	}
	#listen(stream: MediaStream) {
		const ear = (this.#ear = new AudioContext());
		const meter = ear.createAnalyser();
		meter.fftSize = 1024;
		ear.createMediaStreamSource(stream).connect(meter);
		void ear.resume().catch(() => undefined);
		const heard = new Float32Array(meter.fftSize);
		this.#timer = setInterval(() => {
			meter.getFloatTimeDomainData(heard);
			let sum = 0;
			for (const one of heard) sum += one * one;
			this.waves = [...this.waves.slice(-119), Math.min(1, Math.sqrt(Math.max(0, Math.sqrt(sum / heard.length) - 0.004) * 5))];
			this.seconds = (performance.now() - this.#began) / 1000;
			if (this.seconds >= longest) this.onfull?.();
		}, 80);
	}
	/** La termina. El archivo, si algo se grabó. */
	async finish(): Promise<File | undefined> {
		const [recorder, turn, ending] = [this.#recorder, this.#turn, this.#ending];
		if (this.state !== 'going' || !recorder) return void this.drop();
		if (recorder.state !== 'inactive')
			await new Promise<void>((done) => {
				recorder.addEventListener('stop', () => done(), { once: true });
				recorder.stop();
			});
		if (turn !== this.#turn) return;
		const parts = this.#parts;
		this.#rest();
		const file = new File(parts, `Nota de voz.${ending}`, { type: recorder.mimeType.split(';')[0] });
		return file.size ? file : undefined;
	}
	/** La suelta: no queda nada. */
	drop() {
		const recorder = this.#recorder;
		this.#rest();
		if (recorder && recorder.state !== 'inactive') recorder.stop();
	}
	#rest() {
		this.#turn++;
		clearInterval(this.#timer);
		void this.#ear?.close().catch(() => undefined);
		this.#stream?.getTracks().forEach((one) => one.stop());
		[this.#recorder, this.#stream, this.#ear, this.#parts] = [undefined, undefined, undefined, []];
		[this.state, this.seconds, this.waves] = ['idle', 0, []];
	}
}
