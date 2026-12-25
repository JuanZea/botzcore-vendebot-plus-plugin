/**
 * En el teléfono, que se porte como una aplicación y no como una página: que no se acerque ni se aleje con dos dedos o con dos
 * toques, y que no se mueva entera al llegar a un borde. Lo del dedo lo pone phone.css (`touch-action`, `overscroll-behavior`); aquí, lo que no
 * se puede decir en estilos. Lo devuelve todo a como estaba al irse. La letra sigue la medida que se eligió en el teléfono.
 */
export function still(): () => void {
	const view = document.querySelector<HTMLMetaElement>('meta[name="viewport"]');
	const was = view?.content;
	if (view) view.content = `${was!.replace(/,?\s*(maximum-scale|user-scalable)\s*=[^,]*/g, '')}, maximum-scale=1, user-scalable=no`;
	// Safari no hace caso de lo anterior: ahí se para el gesto.
	const halt = (event: Event) => event.preventDefault();
	const gestures = ['gesturestart', 'gesturechange'];
	for (const one of gestures) document.addEventListener(one, halt, { passive: false });
	return () => {
		if (view) view.content = was!;
		for (const one of gestures) document.removeEventListener(one, halt);
	};
}
