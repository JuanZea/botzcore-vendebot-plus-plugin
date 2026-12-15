import { givable } from '../botzcore/vault/named.ts';
import { cannotSave, type VaultAccess, type VaultResult, type VaultSecret } from '#lib/vault.ts';
import type { Engine } from './botzcore';
import { heart } from './heart.svelte.ts';

const disconnected = 'Conecta el equipo que guarda tus datos y vuelve a intentarlo.';
const unavailable = 'Este equipo todavía no puede abrir la bóveda. Actualiza botzcore.';

function refused(why: string, otherwise: string): { problem: string } {
	switch (why) {
		case 'denied': return { problem: 'Solo la persona dueña de este negocio puede usar su bóveda.' };
		case 'missing': return { problem: 'El secreto o el bot ya no está disponible. Vuelve a abrir esta sección.' };
		case 'taken': return { problem: 'Ya hay un secreto con ese nombre.' };
		case 'unnamed': return { problem: 'El nombre del secreto no es válido.' };
		case 'unfit': return { problem: 'El secreto supera un límite de la bóveda o el dato no es válido.' };
		case 'unsaid': return { problem: 'El bot ya tiene el máximo de secretos o hay un nombre que no se le puede prestar.' };
		case 'away':
		case 'unvaulted':
		case 'elsewhere': return { problem: disconnected };
		case 'moving': return { problem: 'Tus datos se están mudando. Prueba cuando termine.' };
		default: return { problem: otherwise };
	}
}

// El cliente de botzcore comparte un lugar para la respuesta de vault.look, vault.keep y vault.remove. Pedirlas por turno evita confundir sus listas.
let pending = Promise.resolve();
function inOrder<T>(work: () => Promise<VaultResult<T>>, otherwise: string): Promise<VaultResult<T>> {
	const result = pending.then(work).catch(() => ({ problem: otherwise }));
	pending = result.then(() => {});
	return result;
}

async function metadata(work: ReturnType<Engine['secrets']>, otherwise: string): Promise<VaultResult<VaultSecret[]>> {
	const result = await work;
	if ('refused' in result) return refused(result.refused, otherwise);
	return { given: result.given.map(({ name, note }) => ({ name, note })) };
}

export function makeVault(): () => VaultAccess | undefined {
	const access = $derived.by((): VaultAccess | undefined => {
		// En botzcore, Engines.vault devuelve Engines.data. Usamos la misma conexión para leer, guardar y prestar.
		const engine = heart.engine;
		if (engine?.link !== 'open') return undefined;
		const sealing = engine.sealing;
		const current = () => heart.engine === engine && engine.link === 'open' && engine.sealing === sealing;
		const reading = 'No se pudo leer la bóveda.';
		const saving = 'No se pudo guardar el secreto.';
		const removing = 'No se pudo eliminar el secreto.';
		const lending = 'No se pudo cambiar el permiso del bot.';
		return {
			sealing,
			list: () => inOrder(async () => {
				if (!current()) return { problem: disconnected };
				return typeof engine.secrets === 'function' ? metadata(engine.secrets(), reading) : { problem: unavailable };
			}, reading),
			keep: (change) => inOrder(async () => {
				if (!sealing || !engine.sealing) return { problem: cannotSave };
				if (!current()) return { problem: disconnected };
				return typeof engine.keepSecret === 'function' ? metadata(engine.keepSecret(change), saving) : { problem: unavailable };
			}, saving),
			drop: (name) => inOrder(async () => {
				if (!current()) return { problem: disconnected };
				return typeof engine.dropSecret === 'function' ? metadata(engine.dropSecret(name), removing) : { problem: unavailable };
			}, removing),
			lend: (bot, name, on) => inOrder(async () => {
				if (!current()) return { problem: disconnected };
				const known = engine.bots.find((one) => one.id === bot);
				if (!known) return refused('missing', lending);
				if (on && !givable(name)) return refused('unsaid', lending);
				// El motor recibe la lista entera. Partimos de la última que anunció para no pisar otros cambios de esta página.
				const before = known.secrets ?? [];
				if (before.includes(name) === on) return { given: undefined };
				const secrets = on ? [...before, name] : before.filter((one) => one !== name);
				const why = await engine.ask({ ask: 'bot.secrets', bot, secrets });
				return why ? refused(why, lending) : { given: undefined };
			}, lending)
		};
	});
	return () => access;
}
