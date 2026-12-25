// Lo que da de sí este equipo. Donde no llega, se quita lo que más cuesta y menos se nota: el desenfoque del cristal y la nitidez
// de la pintura. Se sabe por la memoria que dice tener, y sobre todo midiendo: si un vuelo va a tirones, el siguiente ya no.
const kept = 'vendebot-plus:lento';
const root = document.documentElement;
export const pace = { slow: false };
function slowDown() {
	pace.slow = true;
	root.dataset.lento = '';
}
try {
	if (((navigator as { deviceMemory?: number }).deviceMemory ?? 8) <= 2 || sessionStorage.getItem(kept)) slowDown();
} catch {}

/** Cuenta las imágenes de un vuelo. Devuelve cómo dejar de contar. */
export function watchPace() {
	if (pace.slow) return () => {};
	const took: number[] = [];
	let last = 0;
	let frame = requestAnimationFrame(function look(now) {
		if (last) took.push(now - last);
		last = now;
		frame = requestAnimationFrame(look);
	});
	return () => {
		cancelAnimationFrame(frame);
		const half = took.sort((a, b) => a - b)[took.length >> 1];
		// Menos de cuarenta por segundo, y no por dos imágenes sueltas.
		if (took.length < 20 || half < 25) return;
		slowDown();
		try {
			sessionStorage.setItem(kept, 'si');
		} catch {}
	};
}
