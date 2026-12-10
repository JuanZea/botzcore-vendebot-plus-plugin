import { getContext, setContext } from 'svelte';
import type { Body } from '../kit.ts';
import type { Go } from './go.ts';
import type { Seeing } from './seen.svelte.ts';

// Si los bots pueden responder: si en la máquina donde responden hay un programa (Claude Code, Codex) con su sesión
// iniciada. Se pregunta al conectar con el motor, y otra vez cuando en Ajustes cambia algo. Una vez para todo Plus.

export class Ready {
	bodies = $state<Body[]>();
	#go: Go;

	constructor(go: Go, seeing: Seeing) {
		this.#go = go;
		$effect(() => {
			if (seeing.open) void this.refresh();
		});
	}

	refresh = async () => {
		try {
			this.bodies = await this.#go.machine.bodies();
		} catch {
			// Lo que se sabía, se queda.
		}
	};

	/** Si hay con qué responder: nada, mientras no se sabe. */
	get answers(): boolean | undefined {
		return this.bodies?.some((body) => body.version !== null && ['subscription', 'api', 'other'].includes(body.signed));
	}
}

const key = Symbol('ready');
export const setReady = (ready: Ready) => setContext(key, ready);
export const getReady = () => getContext<Ready>(key);
