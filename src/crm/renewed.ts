import type { Data } from './types';

/** Lo guardado por una versión de antes, al día: los canales que iban por la pantalla de cada bot piden entrar otra vez, en la cuenta del negocio. */
export function renewed(data: Data): Data {
	for (const bot of data.bots) for (const link of bot.links ?? []) {
		delete (link as { hold?: boolean }).hold;
		if (link.inside && !link.quick?.on) Object.assign(link, { inside: false, trouble: undefined, pending: undefined, skipped: undefined });
	}
	if (data.chores) data.chores = data.chores.filter((one) => (one.does as string) !== 'entrar');
	return data;
}
