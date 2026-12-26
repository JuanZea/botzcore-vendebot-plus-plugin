import { heart, type Environments, type Joined, type Made } from '../shell/heart.svelte';
import { route } from '../shell/route.svelte';
import type { Kind } from './kinds';

// Los negocios de la persona. Cada uno es un entorno de botzcore: tiene sus propios bots, contactos y ventas, y a él se invita a la
// gente. Los lleva botzcore; aquí se ven, se crean y se pasa de uno a otro.

const nowhere: Environments = { in: '', own: [], joined: [] };
const alone: Made = { id: '', name: 'Mi negocio', since: 0, principal: true, members: [] };
const kindOf = (id: string) => `vendebot-plus:tipo:${id}`;

class Places {
	get known(): Environments {
		return heart.places ?? nowhere;
	}
	/** El negocio en que se está: propio, o de otra persona. */
	get here(): Made | Joined {
		const { in: id, own, joined } = this.known;
		return own.find((one) => one.id === id) ?? joined.find((one) => one.id === id) ?? own[0] ?? alone;
	}
	/** Al que se está pasando, por su nombre. */
	entering = $state('');
	named = (id: string): string => [...this.known.own, ...this.known.joined].find((one) => one.id === id)?.name ?? '';
	/** Lleva la página a otro, que ya se miró que se puede abrir: se hace de nuevo con lo de él. `kind`, a qué se dedica, si es nuevo. */
	arrive(id: string, kind?: Kind): void {
		if (kind) sessionStorage.setItem(kindOf(id), kind);
		heart.tell();
		location.assign(route.base);
	}
	/** A qué se dedica el que se acaba de crear. */
	get kind(): Kind | undefined {
		return (sessionStorage.getItem(kindOf(this.here.id)) as Kind | null) ?? undefined;
	}
	make = (name: string): Promise<string> => heart.found(name);
}

export const places = new Places();
