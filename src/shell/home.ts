// Where botzcore is, with its last bar: as vendebot's worker writes on the page as it hands it out (its worker.ts, the
// `botzcore` meta). Where nothing says: this very address, where the page is botzcore's own (a plugin has a page there
// too, `/plugin/<id>`); or this address less its first word, where it is an app's under botzcore's name
// (vendebot.botzcore.com is under botzcore.com).
export const home = (): string => {
	const said = document.querySelector<HTMLMetaElement>('meta[name="botzcore"]')?.content;
	if (said) return said;
	const [first, ...rest] = location.host.split('.');
	return first === 'vendebot' && rest.length ? `${location.protocol}//${rest.join('.')}/` : `${location.origin}/`;
};

/** The address of somewhere in botzcore, by its path there. */
export const at = (path = ''): string => `${home()}${path.replace(/^\/+/, '')}`;
