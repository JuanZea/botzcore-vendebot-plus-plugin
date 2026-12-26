(most) => {
	// El chat abierto: cómo se llama, si es un grupo, y sus últimos mensajes de texto, cada uno con quién lo dijo. Lo que
	// no es texto (audios, fotos, lo borrado) va sin él: se sabe que está, y nada más.
	const main = document.querySelector('#main');
	if (!main) return null;
	// Lo que dice un mensaje, con sus emojis: WhatsApp los pinta como imágenes, que llevan el suyo escrito.
	const worded = (node) => {
		if (node.nodeType === 3) return node.nodeValue;
		if (node.nodeType !== 1) return '';
		if (node.tagName === 'IMG') return node.getAttribute('alt') ?? '';
		if (node.tagName === 'BR') return '\n';
		return [...node.childNodes].map(worded).join('');
	};
	// Su nombre también puede llevar emojis.
	const title = main.querySelector('[data-testid="conversation-info-header-chat-title"]');
	const name = title ? worded(title).trim() : '';
	const about = main.querySelector('[data-testid="conversation-info-header-button"]')?.getAttribute('aria-label') ?? '';
	const middle = (() => {
		const box = (main.querySelector('[data-testid="conversation-panel-messages"]') ?? main).getBoundingClientRect();
		return box.left + box.width / 2;
	})();
	// Hasta dónde llegó algo propio: salió, le llegó o lo leyó. Lo dice su marca, por su nombre, por cómo se llama el dibujo o, si es la
	// doble, por su color: azul es leído. Sin marca, o aún saliendo, no se sabe.
	const brush = Object.assign(document.createElement('canvas'), { width: 1, height: 1 }).getContext('2d', { willReadFrequently: true });
	const isBlue = (color) => {
		brush.clearRect(0, 0, 1, 1);
		brush.fillStyle = '#000';
		brush.fillStyle = color;
		brush.fillRect(0, 0, 1, 1);
		const [red, green, blue, alpha] = brush.getImageData(0, 0, 1, 1).data;
		return alpha > 40 && blue > 120 && blue > red + 60 && blue > green;
	};
	// La doble es el mismo dibujo si llegó que si se leyó, y a veces con el mismo nombre: lo que dice que se leyó es que sea azul.
	const blued = (icon) => {
		const drawing = icon.closest('svg') ?? icon;
		return [icon.tagName === 'title' ? drawing : icon, drawing, ...drawing.querySelectorAll('*')].some((one) => {
			const { color, fill, stroke, backgroundColor } = getComputedStyle(one);
			return [color, fill, stroke, backgroundColor].some((it) => /^[a-z]+\(/.test(it) && isBlue(it));
		});
	};
	const reached = (box) => {
		for (const icon of box?.querySelectorAll('[data-icon], [data-testid*="check"], [aria-label], svg title') ?? []) {
			const label = (icon.tagName === 'title' ? '' : (icon.getAttribute('aria-label') ?? '')).trim();
			const drawn = `${icon.getAttribute('data-icon') ?? ''} ${icon.getAttribute('data-testid') ?? ''} ${icon.tagName === 'title' ? icon.textContent : ''}`.toLowerCase();
			if (/^(le[ií]do|visto|read|seen|entregado|delivered)$/i.test(label) || /dblcheck|double-?check|check-?double|done-?all|(^|[\s-])(delivered|read)([\s-]|$)/.test(drawn)) return blued(icon) ? 'leido' : 'entregado';
			if (/(status|msg)-check|(^|[\s-])sent([\s-]|$)/.test(drawn) || /^(enviado|sent)$/i.test(label)) return 'enviado';
		}
	};
	const group = /grupo|group|gruppe|groupe/i.test(about);
	// En un grupo, quién lo dijo: va delante de la hora, o encima de su primer mensaje; los que siguen sin decirlo son del mismo.
	let teller = '';
	const tellerOf = (one, out) => {
		if (!group || out) return (teller = '');
		const [, told] = /^\[[^\]]*\]\s*(.+?):\s*$/s.exec(one.querySelector('[data-pre-plain-text]')?.getAttribute('data-pre-plain-text') ?? '') ?? [];
		const above = one.querySelector('[data-testid="author"]');
		return (teller = told || (above ? worded(above).trim() : '') || teller);
	};
	// Los avisos de un grupo (quién entró, quién salió) no los dice nadie.
	const says = (one) => !group || !!one.querySelector('[data-testid="msg-container"], [data-testid="selectable-text"], [data-testid*="sticker" i], img[alt*="sticker" i], img[alt*="pegatina" i]');
	const messages = [...main.querySelectorAll('[data-testid^="conv-msg-"]')].filter(says).slice(-most).map((one) => {
		const bubble = one.querySelector('[data-testid="msg-container"]');
		const sticker = one.querySelector('[data-testid*="sticker" i], [data-icon*="sticker" i], img[alt*="sticker" i], img[alt*="pegatina" i], [aria-label*="sticker" i]');
		const box = (bubble ?? sticker)?.getBoundingClientRect();
		// Lo que cita, si responde a otro mensaje: va en su propia caja, y no es lo que este dice.
		const cites = one.querySelector('[data-testid="quoted-message"], [aria-label="Mensaje citado"], [aria-label="Quoted message"]');
		const said = [...one.querySelectorAll('[data-testid="selectable-text"]')].find((text) => !cites || !cites.contains(text)) ?? null;
		const out = box ? box.left + box.width / 2 > middle : false;
		return {
			who: tellerOf(one, out),
			quoted: cites ? worded(cites).trim() : '',
			id: one.getAttribute('data-testid').slice('conv-msg-'.length),
			// Lo propio va a la derecha, lo del otro a la izquierda: vale en cualquier idioma.
			out,
			text: said ? worded(said).trim() : '',
			got: reached(one),
			// Lo que no es texto, por lo que se ve de ello: una nota de voz o un audio (se reproduce), o una foto o un video.
			kind: one.querySelector('[data-icon*="audio"], [data-icon*="ptt"], [data-testid*="audio"], [data-testid*="ptt"], button[aria-label*="voz" i], button[aria-label*="voice" i]')
				? 'audio'
				: sticker && !said && !cites?.contains(sticker)
					? 'sticker'
					: one.querySelector('[data-testid*="image"], [data-testid*="video"], [data-icon*="video"], img[src^="blob:"]')
						? 'photo'
						: said
							? 'text'
							: 'other',
			at: (one.querySelector('[data-pre-plain-text]')?.getAttribute('data-pre-plain-text') ?? '').replace(/^\[([^\]]*)\].*$/s, '$1')
		};
	});
	// Su foto, si tiene una puesta: dónde está en la cabecera, para sacarla de lo que se ve.
	const face = main.querySelector('[data-testid="conversation-header-avatar"] img')?.getBoundingClientRect();
	const box = main.querySelector('[data-testid="conversation-compose-box-input"]');
	const at = box?.getBoundingClientRect();
	return {
		name,
		group,
		messages,
		face: face && face.width > 8 ? { x: face.left, y: face.top, width: face.width, height: face.height } : null,
		// Dónde se escribe, y lo que tiene escrito.
		box: at ? { x: at.left + Math.min(at.width / 2, 120), y: at.top + at.height / 2, text: box.innerText.replace(/\n$/, '') } : null
	};
}
