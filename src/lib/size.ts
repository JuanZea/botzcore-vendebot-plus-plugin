// Qué tan grande se ve Vendebot Plus: sus botones, menús y letras, todos a una. Cada medida de Plus sale de un tamaño
// base (--plus-rem, ui.ts), así que basta cambiarlo: se pone en el elemento que lo contiene, y se recuerda en este
// navegador, como lo demás de Apariencia.
const kept = 'vendebot-plus-size';
export const sizes = [
	{ value: '13', label: 'Compacto' },
	{ value: '14', label: 'Normal' },
	{ value: '15', label: 'Grande' },
	{ value: '16', label: 'Muy grande' }
] as const;
const usual = '14';

let host: HTMLElement | undefined;

export const sizeNow = () => {
	const said = localStorage.getItem(kept);
	return sizes.some((one) => one.value === said) ? (said as string) : usual;
};

/** Lo pone en lo que contiene a Plus, al pintarlo. */
export function sized(into: HTMLElement) {
	host = into;
	host.style.setProperty('--plus-size', `${sizeNow()}px`);
}

export function resize(to: string) {
	if (to === usual) localStorage.removeItem(kept);
	else localStorage.setItem(kept, to);
	host?.style.setProperty('--plus-size', `${sizeNow()}px`);
}
