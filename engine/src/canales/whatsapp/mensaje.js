(id, step, emoji) => {
	// Un mensaje del chat abierto, y lo que sale al pasarle el ratón por encima: dónde está cada cosa, para pulsarla de verdad.
	// `step`: 'place', dónde está el mensaje; 'react', el botón de reaccionar; 'emoji', esa reacción en la barra; 'menu', la flecha de su
	// menú; 'reply', «Responder» en ese menú; 'cited', si la caja ya cita algo.
	const at = (one) => {
		const box = one?.getBoundingClientRect();
		return box && box.width > 0 && box.height > 0 ? { x: box.left + box.width / 2, y: box.top + box.height / 2 } : null;
	};
	const one = [...document.querySelectorAll('#main [data-testid^="conv-msg-"]')].find((it) => it.getAttribute('data-testid') === 'conv-msg-' + id);
	if (!one) return null;
	const bubble = one.querySelector('[data-testid="msg-container"]') ?? one;
	const said = (it) => `${it.getAttribute('aria-label') ?? ''} ${it.getAttribute('title') ?? ''} ${it.innerText ?? ''}`.trim();
	const press = (it) => it?.closest('button, [role="button"]') ?? it;
	if (step === 'place') {
		bubble.scrollIntoView({ block: 'center' });
		return at(bubble);
	}
	if (step === 'react') return at(press([...one.querySelectorAll('button, [role="button"], [data-icon], [data-testid]')].find((it) => /^(reaccionar|react)\b/i.test(said(it)) || /react/i.test(it.getAttribute('data-icon') ?? '') || /reaction-(entry|button)/i.test(it.getAttribute('data-testid') ?? ''))));
	if (step === 'menu') return at(press([...one.querySelectorAll('button, [role="button"], [data-icon]')].find((it) => /men[uú] contextual|context menu/i.test(said(it)) || /down-context|chevron-down/i.test(it.getAttribute('data-icon') ?? ''))));
	if (step === 'reply') return at([...document.querySelectorAll('[role="menuitem"], [role="menu"] li, [role="application"] li, [role="application"] [role="button"]')].find((it) => /^(responder|reply)$/i.test((it.innerText || said(it)).trim())));
	if (step === 'emoji') {
		// WhatsApp pinta los emojis como imágenes, que llevan el suyo escrito. El selector de variación (\ufe0f) no siempre va.
		const bare = (text) => (text ?? '').replace(/\ufe0f/g, '').trim();
		const all = [...document.querySelectorAll('[role="dialog"] *, [role="menu"] *, [data-testid*="reaction"] *, [data-animate-dropdown-item] *')].filter((it) => !one.contains(it) || /reaction/i.test(it.closest('[data-testid]')?.getAttribute('data-testid') ?? ''));
		return at(press(all.find((it) => [it.getAttribute('alt'), it.getAttribute('data-emoji'), it.children.length ? '' : it.textContent].some((text) => bare(text) === bare(emoji)))));
	}
	return document.querySelector('#main footer [data-testid*="quoted"], #main [data-testid*="compose"] [data-testid*="quoted"], #main footer [aria-label="Mensaje citado"], #main footer [aria-label="Quoted message"]') ? { x: 0, y: 0 } : null;
}
