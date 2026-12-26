// Esperar, sin que el navegador lo frene. A una pestaña que no se ve, Chrome le deja un temporizador por minuto; a un trabajador
// (Worker) no. Con Plus en segundo plano, lo que llega se registra igual de rápido.

let worker: Worker | undefined;
let tried = false;
let last = 0;
const waits = new Map<number, () => void>();

function ticking(): Worker | undefined {
	if (tried) return worker;
	tried = true;
	try {
		const url = URL.createObjectURL(new Blob(['onmessage = ({ data: [id, ms] }) => setTimeout(() => postMessage(id), ms)'], { type: 'text/javascript' }));
		worker = new Worker(url);
		worker.onmessage = ({ data }: MessageEvent<number>) => {
			waits.get(data)?.();
			waits.delete(data);
		};
		// Donde no se deje, se espera como siempre: lo que estuviera esperando sigue ya.
		worker.onerror = () => {
			worker = undefined;
			for (const done of waits.values()) done();
			waits.clear();
		};
	} catch {
		worker = undefined;
	}
	return worker;
}
export const pause = (ms: number): Promise<void> =>
	new Promise((done) => {
		if (typeof document === 'undefined') return void setTimeout(done, ms);
		const by = document.hidden ? ticking() : undefined;
		if (!by) {
			// Si se esconde a mitad de la espera, que no se quede esperando el minuto entero.
			const over = () => {
				clearTimeout(late);
				document.removeEventListener('visibilitychange', over);
				done();
			};
			const late = setTimeout(over, ms);
			document.addEventListener('visibilitychange', over);
			return;
		}
		const id = ++last;
		waits.set(id, done);
		by.postMessage([id, ms]);
	});
