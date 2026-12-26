const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Trae a la vista algo que acaba de salir: en un formulario más alto que la pantalla, un aviso al final no se ve. */
export function shown(node: Element) {
	requestAnimationFrame(() => node.scrollIntoView({ block: 'nearest', behavior: calm() ? 'auto' : 'smooth' }));
}

/** Si un formulario no se puede enviar por un campo que quedó fuera de la vista, lleva a él. */
export function followProblems(event: SubmitEvent) {
	const form = event.target;
	if (form instanceof HTMLFormElement) setTimeout(() => form.isConnected && [...form.querySelectorAll('[role="alert"]')].slice(0, 1).forEach((one) => shown(one.closest('.text-field') ?? one)), 60);
}
