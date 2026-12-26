(() => {
	// Cómo está la vista que WhatsApp Web enseña de un archivo antes de mandarlo: si está abierta, dónde se le escribe el pie, dónde se
	// manda si no lleva pie (un audio), y, si pregunta si se descarta, dónde está el botón que dice que sí.
	const at = (one) => {
		const box = one.getBoundingClientRect();
		return box.width > 0 && box.height > 0 ? { x: box.left + box.width / 2, y: box.top + box.height / 2 } : null;
	};
	const caption = document.querySelector('[data-testid="media-caption-input-container"]');
	// Su botón de mandar: por su dibujo, o por su nombre, que lleva la cuenta («Enviar 1 seleccionado»). El de la caja del chat no es.
	const named = [...document.querySelectorAll('button[aria-label], [role="button"][aria-label]')].filter((one) => /^(enviar|send)( \d+ .*)?$/i.test(one.getAttribute('aria-label').trim()));
	const drawn = [...document.querySelectorAll('[data-testid="send"], [data-icon="send"], [data-icon*="send-filled"], [data-testid*="send-filled"]')].map((one) => one.closest('button, [role="button"]') ?? one);
	const send = [...drawn, ...named].filter((one) => at(one) && !one.closest('#main footer, [data-testid="compose-box"], [data-testid="compose-btn-send"], [role="dialog"]')).at(-1);
	const waits = !!send && (send.disabled === true || send.getAttribute('aria-disabled') === 'true' || send.getAttribute('aria-busy') === 'true');
	const asked = [...document.querySelectorAll('[role="dialog"] button, [data-animate-modal-popup] button')].filter((one) => one.innerText.trim());
	const discard = asked.find((one) => /descartar|discard|verwerfen|ignorer|scarta/i.test(one.innerText)) ?? asked[0];
	return {
		open: !!caption || !!send || !!document.querySelector('[data-testid="media-editor-canvas"]'),
		caption: caption ? at(caption) : null,
		send: send ? at(send) : null,
		// Mientras lo prepara, el botón está pero no hace nada.
		ready: !waits,
		said: document.querySelector('[data-testid="main_toast_container"], [data-testid="toast-body"]')?.innerText.trim().slice(0, 160) || null,
		discard: discard ? at(discard) : null
	};
})()
