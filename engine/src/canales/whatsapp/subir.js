(() => {
	// Sube al principio de lo que se ve del chat abierto, para que traiga lo anterior. Dice cuántos mensajes hay ya.
	const all = document.querySelectorAll('#main [data-testid^="conv-msg-"]');
	if (!all.length) return 0;
	let box = all[0].parentElement;
	while (box && box.id !== 'main' && box.scrollHeight <= box.clientHeight + 4) box = box.parentElement;
	if (box) {
		box.scrollTop = 0;
		// Si ya estaba arriba, no se movió nada: se le avisa igual.
		box.dispatchEvent(new Event('scroll'));
	}
	all[0].scrollIntoView({ block: 'start' });
	return all.length;
})()
