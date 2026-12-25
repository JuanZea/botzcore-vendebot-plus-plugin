// Los sonidos de una llamada, hechos aquí mismo: no hay ningún archivo que cargar. El tono es el de los teléfonos de por aquí:
// uno de 425 Hz que suena un segundo y calla cuatro.

let sound: AudioContext | undefined;
/** Suena una nota: cuándo, desde ahora, y cuánto, en segundos. */
function note(pitch: number, from: number, long: number, loud: number) {
	const at = sound!.currentTime + from;
	const [voice, gain] = [sound!.createOscillator(), sound!.createGain()];
	voice.frequency.value = pitch;
	// Entra y sale en unos milisegundos: de golpe, chasquea.
	gain.gain.setValueAtTime(0, at);
	gain.gain.linearRampToValueAtTime(loud, at + 0.02);
	gain.gain.setValueAtTime(loud, at + long - 0.04);
	gain.gain.linearRampToValueAtTime(0, at + long);
	voice.connect(gain).connect(sound!.destination);
	voice.start(at);
	voice.stop(at + long);
}
function ready() {
	try {
		sound ??= new AudioContext();
		void sound.resume();
		return true;
	} catch {
		return false;
	}
}

/** Da tono hasta que se le diga que pare. */
export function ring(): () => void {
	if (!ready()) return () => {};
	const once = () => note(425, 0, 1, 0.07);
	once();
	const beat = setInterval(once, 5000);
	return () => clearInterval(beat);
}
/** Alguien contesta. */
export function picked() {
	if (!ready()) return;
	note(523, 0, 0.09, 0.06);
	note(784, 0.1, 0.14, 0.06);
}
/** Se cuelga. */
export function hung() {
	if (!ready()) return;
	for (const nth of [0, 1, 2]) note(425, nth * 0.28, 0.16, 0.06);
}
