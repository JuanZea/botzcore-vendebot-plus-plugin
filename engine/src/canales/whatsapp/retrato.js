() => {
	// La ficha del chat abierto, que es donde WhatsApp enseña la foto de perfil en grande: dónde se pulsa para abrirla, dónde está la
	// foto cuando ya se ve, y dónde se cierra.
	const main = document.querySelector('#main');
	const side = document.querySelector('#pane-side');
	const middle = (one) => {
		const box = one?.getBoundingClientRect();
		return box && box.width > 0 ? { x: box.left + box.width / 2, y: box.top + box.height / 2 } : null;
	};
	const outside = (one) => !main?.contains(one) && !side?.contains(one);
	// La suya es redonda: así no se toma por ella una de las fotos que se han mandado, que salen más abajo.
	const round = (one) => {
		for (let at = one, up = 0; at && up < 4; at = at.parentElement, up++) {
			const { borderTopLeftRadius: edge } = getComputedStyle(at);
			if (edge.endsWith('%') ? parseFloat(edge) >= 45 : parseFloat(edge) >= one.getBoundingClientRect().width * 0.45) return true;
		}
		return false;
	};
	const photo = [...document.querySelectorAll('img')].find((one) => {
		const box = one.getBoundingClientRect();
		return outside(one) && box.width >= 100 && Math.abs(box.width - box.height) < 4 && box.top >= 0 && box.bottom <= innerHeight && one.complete && round(one);
	});
	const box = photo?.getBoundingClientRect();
	const close = [...document.querySelectorAll('button, [role="button"]')].find((one) => outside(one) && one.getClientRects().length > 0 && (/^(cerrar|close)$/i.test((one.getAttribute('aria-label') ?? '').trim()) || one.querySelector('[data-icon="x"], [data-icon^="close"]')));
	return {
		open: middle(main?.querySelector('[data-testid="conversation-info-header-button"]')),
		photo: box ? { x: box.left, y: box.top, width: box.width, height: box.height, whole: photo.naturalWidth } : null,
		close: middle(close)
	};
}
