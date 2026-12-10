// Where botzcore is, with its last bar: as vendebot's worker writes on the page as it hands it out (worker.ts, the
// `botzcore` meta), or, where nothing says, this address less its first word (vendebot.botzcore.com is under botzcore.com).
export const home = (): string => document.querySelector<HTMLMetaElement>('meta[name="botzcore"]')?.content ?? `${location.protocol}//${location.host.split('.').slice(1).join('.')}/`;

/** The address of somewhere in botzcore, by its path there. */
export const at = (path = ''): string => `${home()}${path.replace(/^\/+/, '')}`;
