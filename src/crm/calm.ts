/** Hace algo cuando la página ya se pintó y el navegador tiene un respiro. Donde eso no se sabe, enseguida. */
export const calm = (does: () => void): void =>
	typeof requestIdleCallback === 'function' ? void requestAnimationFrame(() => requestIdleCallback(does, { timeout: 1200 })) : void setTimeout(does, 300);
