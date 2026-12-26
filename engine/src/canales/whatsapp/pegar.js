async (data, name, type, spoken) => {
	// Pone un archivo (en base64) en la caja de escribir del chat abierto, como quien lo pega: WhatsApp Web lo toma y enseña
	// cómo va a quedar antes de mandarlo. No pasa por ningún archivo de la máquina.
	const box = document.querySelector('#main [data-testid="conversation-compose-box-input"]');
	if (!box) return { wrong: 'En ese chat no se puede escribir.' };
	const raw = atob(data);
	let bytes = new Uint8Array(raw.length);
	for (let at = 0; at < raw.length; at++) bytes[at] = raw.charCodeAt(at);
	if (/^audio\//i.test(type)) {
		// Tal como lo graba un navegador, WhatsApp dice que «no es compatible».
		try {
			({ bytes, type } = await spoken(bytes, type));
		} catch {
			return { wrong: 'Ese audio no se pudo preparar para WhatsApp.' };
		}
		name = name.replace(/\.[^.]*$/, '') + (type === 'audio/mpeg' ? '.mp3' : '.ogg');
		if (!box.isConnected) return { wrong: 'En ese chat no se puede escribir.' };
	}
	const carried = new DataTransfer();
	carried.items.add(new File([bytes], name, { type }));
	box.focus();
	box.dispatchEvent(new ClipboardEvent('paste', { clipboardData: carried, bubbles: true, cancelable: true }));
	return { ok: true };
}
