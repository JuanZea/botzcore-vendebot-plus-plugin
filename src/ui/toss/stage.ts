// Es el de botzcore (app/src/ui/bots/stage.ts), con las paredes de Plus.
import type { Ledge } from './flight.ts';
import type { Overhang } from './obstacles.ts';

// The tab compresses on impact. Its resting height stays fixed.
export function tabOf(edge: HTMLElement): Ledge {
	const { left, right } = edge.getBoundingClientRect();
	const round = parseFloat(getComputedStyle(edge).borderTopLeftRadius) || 0;
	return { left, right, height: edge.offsetHeight - 1, round };
}

// Cache until layout changes. The footer grows with a draft, while the
// room occupied by side panels changes the content box of main, even
// when the centred composer keeps the same width.
export function scenery(row: HTMLElement, sizes: ResizeObserver, edge?: () => HTMLElement | undefined) {
	const main = row.closest('main');
	// CRM: la barra de arriba que se ve. Hay más de una en la página, y la primera puede ser la de quien muestra Plus, sin tamaño.
	let header: Element | null | undefined;
	const barOf = () => [...document.querySelectorAll('header')].find((one) => {
		const box = one.getBoundingClientRect();
		return box.height > 0 && box.top <= 1 && box.width >= innerWidth * .6 && box.bottom < innerHeight / 3;
	});
	const footer = row.closest('footer');
	const watched = new WeakSet<Element>();
	function watch<T extends Element>(el: T | null | undefined) {
		if (el && !watched.has(el)) {
			watched.add(el);
			sizes.observe(el);
		}
		return el;
	}
	watch(main);
	watch(footer);
	watch(row);
	let rect: DOMRect | undefined;
	let ceiling: number | undefined;
	let control: HTMLElement | undefined;
	let tab: Ledge | undefined;
	let support: { height: number; round: number } | undefined;
	let panels: Overhang[] | undefined;

	function place() {
		return rect ??= row.getBoundingClientRect();
	}
	function ledge() {
		const current = edge?.();
		if (current !== control) {
			control = current;
			tab = control && tabOf(control);
			support = undefined;
		}
		return tab;
	}
	function shelf() {
		if (!support) {
			const box = watch(footer?.querySelector<HTMLElement>('[data-questions-open] [data-perch], .chat-entry [data-perch]'));
			support = {
				height: box?.offsetHeight ?? 0,
				round: box ? parseFloat(getComputedStyle(box).borderTopLeftRadius) || 0 : 0
			};
		}
		return support;
	}
	function roof() {
		if (ceiling !== undefined) return ceiling;
		header = watch(header?.isConnected ? header : barOf());
		return ceiling = Math.max(0, header?.getBoundingClientRect().bottom ?? 0);
	}
	// Only the fixed chrome around the conversation is solid. Never scan
	// messages, measure individual rows, or displace an interactive control.
	function blocks() {
		if (panels) return panels;
		const box = place();
		const result: Overhang[] = [];
		// CRM: lo que en Plus está a los lados y por delante de los chats. Contra eso rebota: si no, pasaría por debajo y dejaría de verse.
		const dock = watch(document.querySelector('#lateral:not(.over)'));
		if (dock) {
			const panel = dock.getBoundingClientRect();
			if (panel.width && panel.height && panel.right <= box.left + 6) {
				const round = parseFloat(getComputedStyle(dock).borderBottomRightRadius) || 0;
				result.push({ left: -Infinity, outside: panel.left, right: panel.right, top: panel.top, bottom: panel.bottom, round });
			}
		}
		// Y el mini PC que se ve al lado: es una imagen en directo, y dibujar encima obligaría a componerla otra vez.
		const seen = watch(main?.querySelector('[data-wall]'));
		if (seen) {
			const panel = seen.getBoundingClientRect();
			if (panel.width && panel.height && panel.left >= box.right - 6) result.push({ left: panel.left, right: Infinity, outside: panel.right, top: panel.top, bottom: panel.bottom, round: 0 });
		}
		return panels = result;
	}
	function invalidate() {
		rect = control = tab = support = ceiling = panels = undefined;
	}
	return { place, ledge, shelf, roof, blocks, invalidate, edge };
}
