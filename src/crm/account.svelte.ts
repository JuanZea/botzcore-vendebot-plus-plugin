import type { AccountPasskey, AccountSession } from '@botzcore/ui';
import { heart } from '../shell/heart.svelte';

// La cuenta de botzcore con que se entró. Es la misma allí y aquí: lo que se cambie vale en los dos.

class Mine {
	since = $state<number>();
	passkeys = $state.raw<AccountPasskey[]>();
	sessions = $state.raw<AccountSession[]>();
	/** La sesión es de hace rato, y botzcore pide entrar otra vez para enseñar o cambiar esto. */
	stale = $state(false);
	problem = $state('');

	get email(): string {
		return heart.account?.email ?? '';
	}
	get owner(): boolean {
		return !!heart.account?.owner;
	}
	get canAdd(): boolean {
		return !!heart.client?.addPasskey && heart.client.canMakePasskeys?.() !== false;
	}

	/** La lee. Cada cosa por su lado: que falle una no deja sin las otras. */
	load = async (): Promise<void> => {
		const client = heart.client;
		if (!client) return;
		this.problem = '';
		this.stale = false;
		const missed = (wrong: unknown) => {
			if (client.Stale && wrong instanceof client.Stale) this.stale = true;
			else this.problem = 'botzcore no dio todos los datos de tu cuenta.';
		};
		await Promise.all([
			client.self?.().then((got) => (this.since = got.since), () => undefined),
			client.passkeys?.().then((got) => (this.passkeys = got), missed),
			client.openSessions?.().then((got) => (this.sessions = got), missed)
		]);
	};
	addPasskey = async (): Promise<void> => {
		await heart.client?.addPasskey?.();
		await this.load();
	};
	removePasskey = async (id: string): Promise<void> => {
		await heart.client?.removePasskey?.(id);
		await this.load();
	};
	close = async (token: string): Promise<void> => {
		await heart.client?.closeSession?.(token);
		await this.load();
	};
	closeOthers = async (): Promise<void> => {
		await heart.client?.closeOthers?.();
		await this.load();
	};
	declined = (wrong: unknown): boolean => !!heart.client?.declined?.(wrong);
}

export const mine = new Mine();
