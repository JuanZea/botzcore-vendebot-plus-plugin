(() => {
	// Cómo está la vista que WhatsApp Web enseña de un archivo antes de mandarlo: si está abierta, dónde se le escribe el pie, dónde se
	// manda si no lleva pie (un audio), y, si pregunta si se descarta, dónde está el botón que dice que sí.
	const at = (one) => {
		const box = one.getBoundingClientRect();
		return box.width > 0 && box.height > 0 ? { x: box.left + box.width / 2, y: box.top + box.height / 2 } : null;
	};
	const caption = document.querySelector('[data-testid="media-caption-input-container"]');
	const composer = document.querySelector('#main [data-testid="conversation-compose-box-input"]');
	// Con la caja del chat vacía, un botón de mandar solo puede ser el de la vista.
	const sends = [...document.querySelectorAll('[data-testid="send"], [data-icon="send"], [data-icon*="send-filled"], button[aria-label="Enviar"], button[aria-label="Send"], [role="button"][aria-label="Enviar"], [role="button"][aria-label="Send"]')].filter(at);
	const send = !composer || !composer.innerText.trim() ? sends.at(-1) : undefined;
	const asked = [...document.querySelectorAll('[role="dialog"] button, [data-animate-modal-popup] button')].filter((one) => one.innerText.trim());
	const discard = asked.find((one) => /descartar|discard|verwerfen|ignorer|scarta/i.test(one.innerText)) ?? asked[0];
	return {
		open: !!caption || !!send || !!document.querySelector('[data-testid="media-editor-canvas"]'),
		caption: caption ? at(caption) : null,
		send: send ? at(send) : null,
		discard: discard ? at(discard) : null
	};
})()
