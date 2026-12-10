import { getContext, setContext } from 'svelte';
import type { Kit } from '../kit.ts';

// Lo que Vendebot le da al plugin, a mano de cada componente: ir a otra sección (Vendebot lleva la dirección y
// vuelve a montar el plugin con ella) el tema de la página, y los bots y sus conversaciones, que viven en botzcore. Los enlaces tienen su dirección de verdad, para
// abrirlos en otra pestaña.

export type Go = Omit<Kit, 'speaks' | 'plugin'>;

const key = Symbol('go');
export const setGo = (go: Go) => setContext(key, go);
export const getGo = () => getContext<Go>(key);

/** Para el `onclick` de un enlace: un clic normal va por Vendebot; con Ctrl, Cmd o Mayús, el navegador hace lo suyo. */
export function follow(go: Go, path: string) {
	return (event: MouseEvent) => {
		if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
		event.preventDefault();
		go.open(path);
	};
}
