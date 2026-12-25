import { crm } from '../crm/crm.svelte.ts';
import { heart } from './heart.svelte.ts';

// Poner la última versión de Plus sin salir de él. botzcore lee cada plugin de su enlace una vez por hora; aquí se le pide que lo lea ya. Lo
// nuevo entra al recargar la página, que en la aplicación instalada no tiene botón: por eso lo hace este.

const mark = 'vendebot-plus:renovado';

class Renew {
	/** La versión que hay, si no es la que se está usando. */
	newer = $state('');
	state = $state<'' | 'looking' | 'same' | 'renewing'>('');
	trouble = $state('');
	#mine = { id: '', version: '' };

	/** Con qué versión se abrió. Dice cuál es, si se acaba de renovar. */
	begin(id: string, version: string): string | undefined {
		this.#mine = { id, version };
		const was = sessionStorage.getItem(mark);
		sessionStorage.removeItem(mark);
		return was && was !== version ? version : undefined;
	}
	get version(): string {
		return this.#mine.version;
	}

	/** Mira si hay otra. Con `now`, preguntando a su enlace en este momento; si no, lo que botzcore ya sabe. */
	async look(now = true): Promise<void> {
		if (this.state === 'looking' || this.state === 'renewing') return;
		if (now) [this.state, this.trouble] = ['looking', ''];
		try {
			const there = await heart.versionOf(this.#mine.id, now);
			this.newer = there && there !== this.#mine.version ? there : '';
			if (now) this.state = this.newer ? '' : 'same';
		} catch (wrong) {
			if (now) [this.state, this.trouble] = ['', wrong instanceof Error ? wrong.message : 'No se pudo mirar ahora.'];
		}
	}

	/** Guarda lo pendiente y vuelve a abrir Plus, ya con la nueva. */
	async wear(): Promise<void> {
		if (this.state === 'renewing') return;
		this.trouble = '';
		// Recargar a medio envío dejaría sin saber si el mensaje salió.
		const sending = crm.data.chores?.find((one) => one.since && !['revisar', 'leer', 'entrar', 'listar', 'historial'].includes(one.does));
		if (sending) return void (this.trouble = `${crm.nameOf(sending.bot)} está haciendo algo que no conviene cortar. Espera a que termine y vuelve a intentarlo.`);
		this.state = 'renewing';
		crm.save();
		crm.flush();
		await Promise.race([crm.settled(), new Promise((done) => setTimeout(done, 6000))]);
		sessionStorage.setItem(mark, this.#mine.version);
		location.reload();
	}
}

export const renew = new Renew();
