// Lo que botzcore le da a la parte de página de cualquier plugin (botzcore: app/src/ui/plugins/kit.ts), en lo que usa
// Vendebot Plus.
export type BotzcoreKit = {
	speaks: number;
	plugin: { id: string; name: string; version: string };
	/** Lo que el plugin guarda del negocio, por un nombre (`a-z`, cifras, `-`): hasta 16.000 letras cada uno. */
	kept: {
		get(name: string): Promise<string | undefined>;
		put(name: string, value: string): Promise<void>;
		drop(name: string): Promise<void>;
	};
	/** Va a su propia página, en esa ruta. */
	open(path?: string): void;
};
