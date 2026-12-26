async (step, id, from) => {
	// El sonido de una nota de voz del chat abierto. WhatsApp Web no lo tiene hasta que se pulsa su botón: se le pulsa, se toma lo que
	// pone a sonar y se para. `step`: 'arm', atento a lo que suene; 'button', dónde está su botón; 'take', lo que sonó, si ya está;
	// 'piece', un trozo de ello desde `from`; 'done', se deja todo como estaba.
	const each = 600_000;
	const now = window.__plusSonido;
	if (step === 'arm') {
		now?.undo();
		const made = new Map();
		const played = [];
		const { play } = HTMLMediaElement.prototype;
		const make = URL.createObjectURL;
		HTMLMediaElement.prototype.play = function (...all) {
			played.push(this);
			return play.apply(this, all);
		};
		URL.createObjectURL = (it) => {
			const url = make.call(URL, it);
			if (it instanceof Blob) made.set(url, it);
			return url;
		};
		window.__plusSonido = {
			made,
			played,
			undo() {
				HTMLMediaElement.prototype.play = play;
				URL.createObjectURL = make;
			}
		};
		return true;
	}
	if (step === 'button') {
		const one = [...document.querySelectorAll('#main [data-testid^="conv-msg-"]')].find((it) => it.getAttribute('data-testid') === 'conv-msg-' + id);
		const named = (it, how) => how.test(`${it.getAttribute('aria-label') ?? ''} ${it.getAttribute('data-icon') ?? ''} ${it.getAttribute('data-testid') ?? ''}`);
		const all = [...(one?.querySelectorAll('button, [role="button"], [data-icon], [data-testid]') ?? [])].filter((it) => it.getBoundingClientRect().width > 0 && !it.matches('[data-testid="msg-container"]'));
		// Primero, sonar. Si aún no está descargada, bajarla.
		const it = all.find((it) => named(it, /reproducir|\bplay\b|audio-play/i)) ?? all.find((it) => named(it, /descargar|download/i));
		const box = (it?.closest('button, [role="button"]') ?? it)?.getBoundingClientRect();
		return box ? { x: box.left + box.width / 2, y: box.top + box.height / 2 } : null;
	}
	if (step === 'take') {
		const player = now?.played.at(-1);
		const url = player?.currentSrc || player?.src;
		if (!url) return null;
		const sound = now.made.get(url) ?? (await fetch(url).then((got) => got.blob()).catch(() => undefined));
		player.pause();
		if (!sound?.size) return null;
		if (sound.size > 9_000_000) return { wrong: 'Esa nota de voz es demasiado larga para traerla: óyela en su chat.' };
		now.data = await new Promise((done) => {
			const reader = new FileReader();
			reader.onload = () => done(String(reader.result).split(',')[1] ?? '');
			reader.readAsDataURL(sound);
		});
		now.id = id;
		return { type: sound.type || 'audio/ogg', size: now.data.length, data: now.data.slice(0, each) };
	}
	if (step === 'piece') return now?.id === id && now.data ? { data: now.data.slice(from, from + each) } : null;
	now?.undo();
	for (const one of now?.played ?? []) one.pause();
	return true;
}
