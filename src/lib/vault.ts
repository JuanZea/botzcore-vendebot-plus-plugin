import type { Ask } from '../shell/botzcore';

export type VaultSecret = { name: string; note: string };
export type VaultChange = Omit<Extract<Ask, { ask: 'vault.keep' }>, 'ask'>;
export type VaultResult<T> = { given: T } | { problem: string };

/** Una conexión concreta con la bóveda, para que un formulario escriba donde leyó. */
export type VaultAccess = {
	sealing?: string;
	list(): Promise<VaultResult<VaultSecret[]>>;
	keep(change: VaultChange): Promise<VaultResult<VaultSecret[]>>;
	drop(name: string): Promise<VaultResult<VaultSecret[]>>;
	lend(bot: string, name: string, on: boolean): Promise<VaultResult<void>>;
};

export const cannotSave = 'Este equipo todavía no puede guardar secretos. Actualiza el motor de botzcore.';
