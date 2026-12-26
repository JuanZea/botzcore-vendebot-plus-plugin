(() => {
	// Los chats que se ven en la lista de WhatsApp Web, de arriba abajo: cómo se llama cada uno, cuántos mensajes tiene
	// sin leer, y lo que hace falta para saber si es de los que se atienden (silenciado, fijado, de cuándo es lo último).
	const rows = [...document.querySelectorAll('#pane-side [role="row"]')];
	// Lo último que dice la fila, como una huella y no su texto: cambia cuando llega algo, aunque el chat esté abierto aquí y
	// por eso no salga como sin leer. Va sin el nombre, la hora ni la cuenta, que cambian por otras cosas.
	const apart = '[data-testid="cell-frame-title"], [data-testid="chat-list-timestamp"], [data-testid="icon-unread-count"]';
	const said = (node) => (node.nodeType === 3 ? node.nodeValue : node.nodeType !== 1 || node.matches(apart) || node.tagName === 'svg' ? '' : node.tagName === 'IMG' ? (node.getAttribute('alt') ?? '') : [...node.childNodes].map(said).join(' '));
	const mark = (text) => ([...text].reduce((n, char) => Math.imul(n ^ char.codePointAt(0), 16777619), 2166136261) >>> 0).toString(36);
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
	return rows
		.map((row) => {
			const got = reached(row);
			const name = row.querySelector('[data-testid="cell-frame-title"] span[title]')?.getAttribute('title') ?? '';
			const badge = row.querySelector('[data-testid="icon-unread-count"]');
			const told = badge?.getAttribute('aria-label') ?? '';
			const last = said(row).replace(/\s+/g, ' ').trim();
			const count = badge ? Number((told.match(/\d+/) ?? [badge.textContent?.trim() || '1'])[0]) || 1 : 0;
			return {
				name,
				unread: count,
				muted: !!row.querySelector('[data-testid^="mute-notifications"]'),
				// Si tiene una foto puesta, y no el dibujo de quien no tiene.
				photo: !!row.querySelector('[data-testid="cell-frame-container"] > div:first-child img'),
				...(last && { tail: mark(last), said: [...last].slice(0, 160).join('') }),
				...(/(escribiendo|grabando audio|typing|recording audio)\s*(\.{3}|…)$/i.test(last) && { typing: true }),
				...(got && { got }),
				// Sin marca de leído, cómo se llaman los dibujos de la fila: si WhatsApp los cambia de nombre, aquí se ve. Nada de lo que dice.
				...(got !== 'leido' && { icons: [...row.querySelectorAll('[data-icon], svg title')].map((one) => (one.getAttribute('data-icon') ?? one.textContent ?? '').trim()).filter((one) => /^[a-z][a-z0-9-]{2,40}$/.test(one)).slice(0, 8) }),
				time: row.querySelector('[data-testid="chat-list-timestamp"]')?.textContent?.trim() ?? ''
			};
		})
		.filter((one) => one.name);
})()
