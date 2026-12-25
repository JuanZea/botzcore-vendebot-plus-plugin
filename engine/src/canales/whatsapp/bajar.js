(to) => {
	// Mueve la lista de chats, que solo pinta los que se ven: al principio (`top`), o una pantalla más abajo. Dice si aún se movió.
	const pane = document.querySelector('#pane-side');
	if (!pane) return false;
	let box = pane;
	if (box.scrollHeight <= box.clientHeight + 4) box = [...pane.querySelectorAll('div')].find((one) => one.scrollHeight > one.clientHeight + 200 && /auto|scroll/.test(getComputedStyle(one).overflowY)) ?? pane;
	const was = box.scrollTop;
	box.scrollTop = to === 'top' ? 0 : was + box.clientHeight * 0.8;
	return Math.abs(box.scrollTop - was) > 2;
}
