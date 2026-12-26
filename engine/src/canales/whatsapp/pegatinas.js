(most) => {
	// Los últimos stickers del chat abierto, pequeños, cada uno con el mensaje en que va. Solo lo que ya está pintado.
	const signs = '[data-testid*="sticker" i], [data-icon*="sticker" i], img[alt*="sticker" i], img[alt*="pegatina" i], [aria-label*="sticker" i]';
	const out = {};
	for (const one of [...document.querySelectorAll('#main [data-testid^="conv-msg-"]')].filter((one) => one.querySelector(signs)).slice(-most)) {
		const picture = [...one.querySelectorAll('img')].filter((img) => img.complete && img.naturalWidth > 40).sort((a, b) => b.naturalWidth - a.naturalWidth)[0];
		if (!picture) continue;
		const scale = Math.min(1, 256 / Math.max(picture.naturalWidth, picture.naturalHeight));
		const canvas = Object.assign(document.createElement('canvas'), { width: Math.round(picture.naturalWidth * scale), height: Math.round(picture.naturalHeight * scale) });
		try {
			canvas.getContext('2d').drawImage(picture, 0, 0, canvas.width, canvas.height);
			out[one.getAttribute('data-testid').slice('conv-msg-'.length)] = canvas.toDataURL('image/webp', 0.8);
		} catch {
			// Una imagen que la página no deja copiar: se dice que es un sticker, sin enseñarlo.
		}
	}
	return out;
}
