import { theme } from '@botzcore/ui/look';
import { speaks, type Data, type Kit } from '../kit.ts';
import { kept } from './data.svelte.ts';
import { closures } from './closures.ts';
import { leave, who } from './door.ts';
import { heart } from './heart.svelte.ts';
import { at } from './home.ts';
import { inbox } from './inbox.svelte.ts';
import { attend, kitOf, place } from './placing.svelte.ts';
import type { BotzcoreKit } from './plugin.ts';
import { route } from './route.svelte.ts';
import { makeVault } from './vault.svelte.ts';

// Todo lo que las piezas de Vendebot Plus usan de Vendebot (kit.ts), hecho aquí mismo: Plus es un plugin de botzcore
// como cualquier otro, y de quien lo muestra solo recibe lo que botzcore le da a cada plugin (su kit). Lo demás lo
// trae él: habla con los motores de la persona con lo que botzcore da a sus apps (heart.svelte.ts), lleva su propia
// dirección (route.svelte.ts), coloca los demás plugins de la persona (placing.svelte.ts) y atiende sus canales
// (inbox.svelte.ts).

/** Lo que usan las piezas de Plus, a partir de lo que botzcore le dio a este plugin. */
export function made(kit: BotzcoreKit): Kit {
	// Él mismo sale en la lista de plugins de la persona: no se enseña ni se coloca dentro de sí.
	heart.self = kit.plugin.id;
	const resolved = closures(kit.kept);
	inbox.closures = resolved;
	return {
		speaks,
		plugin: kit.plugin,
		href: (to) => route.href(to),
		open: (to) => route.open(to),
		// Dicha al cambiar: Plus se pinta una vez, y la sigue.
		where: (heard) =>
			$effect.root(() => {
				$effect(() => heard(route.path));
			}),
		// Dónde está botzcore lo escribe en la página el worker de Vendebot (home.ts).
		botzcore: (to = '') => at(to),
		theme: {
			worn: theme.worn,
			wear: (to, from) => (from ? theme.spread(to, from) : theme.wear(to))
		},
		bots: {
			watch: (heard) => {
				void heart.start();
				return $effect.root(() => {
					$effect(() =>
						heard({
							standing: heart.standing,
							bots: heart.bots.map(({ id, name, created, rules, model, effort, look, body, secrets }) => ({ id, name, created, rules, model, effort, look: look ?? null, body: body ?? null, secrets: [...(secrets ?? [])] })),
							// Copiado entero, para que lo que cada pieza guarda no cambie bajo ella.
							talks: heart.talks.map(({ spoken, ...talk }) => ({ ...talk, spoken: spoken.map((said) => ({ ...said })), via: inbox.via({ ...talk, spoken }, kitOf) }))
						})
					);
				});
			},
			create: (name) => heart.create(name),
			// Pedida de nuevo, el worker manda a quien no ha entrado a donde se entra en botzcore, y de vuelta aquí.
			enter: () => location.assign(route.root),
			allow: () => heart.allow(),
			rename: (bot, name) => heart.rename(bot, name),
			body: (bot, body) => heart.body(bot, body),
			rules: (bot, rules) => heart.rule(bot, rules),
			model: (bot, model) => heart.model(bot, model),
			effort: (bot, effort) => heart.effort(bot, effort),
			look: (bot, look) => heart.look(bot, look),
			remove: (bot) => heart.remove(bot)
		},
		talks: {
			closures: resolved,
			prepare: async (bot, session, instruction) => {
				const talk = heart.talks.find((one) => one.bot === bot && one.session === session);
				const via = talk && inbox.via(talk, kitOf);
				const channel = via && kitOf(via.plugin);
				if (!via || !channel) throw new Error('El canal de la conversación no está disponible.');
				await inbox.say(via.plugin, channel, bot, session, instruction, true);
			},
			begin: (bot) => heart.converse(bot),
			say: (bot, session, text) => heart.say(bot, session, text),
			stop: (bot, session) => heart.stop(bot, session),
			end: (bot, session) => heart.end(bot, session),
			reach: (bot, session, how) => {
				const talk = heart.talks.find((one) => one.bot === bot && one.session === session);
				return talk ? inbox.act(talk, kitOf, how) : Promise.reject(new Error('Esa conversación ya no está.'));
			},
			binned: (bot) => heart.binned(bot),
			restore: (bot, session) => heart.restore(bot, session),
			purge: (bot, session) => heart.purge(bot, session)
		},
		door: {
			watch: (heard) => {
				void heart.start();
				return $effect.root(() => {
					$effect(() => {
						const door = heart.door;
						if (door) heard(door);
					});
				});
			}
		},
		account: { leave: () => leave(), who: () => who() },
		logo: { get: (place) => kit.kept.get(`logo-${place}`), put: (place, picture) => kit.kept.put(`logo-${place}`, picture), drop: (place) => kit.kept.drop(`logo-${place}`) },
		main: { get: () => kit.kept.get('main-bot'), put: (bot) => kit.kept.put('main-bot', bot) },
		vault: makeVault(),
		places: {
			watch: (heard) =>
				$effect.root(() => {
					$effect(() => {
						const known = heart.places();
						if (known) heard({ account: known.account, here: known.in, own: known.own.map(({ id, name }) => ({ id, name })), joined: known.joined.map(({ id, name, ownerName, owner }) => ({ id, name, owner: ownerName || owner })) });
					});
				}),
			enter: (id) => heart.enter(id),
			make: (name) => heart.found(name),
			rename: (id, name) => heart.retitle(id, name)
		},
		plugins: {
			watch: (heard) => {
				void heart.start();
				// Lo que cada plugin hace mientras Vendebot está abierto empieza con él.
				attend();
				return $effect.root(() => {
					$effect(() => heard(heart.plugins.map(({ id, name, description, version, official, on, places, at, suggested, added }) => ({ id, name, description, version, official, on, places, at, suggested, added }))));
				});
			},
			turn: (id, on) => heart.turn(id, on),
			add: (link) => heart.add(link),
			remove: (id) => heart.unplug(id),
			place
		},
		machine: {
			watch: (heard) =>
				$effect.root(() => {
					$effect(() => heard(heart.machines()));
				}),
			gauge: () => heart.gauge(),
			look: () => heart.machine(),
			bodies: () => heart.bodies(),
			embody: (name, harness) => heart.embody(name, harness),
			disembody: (body) => heart.disembody(body),
			login: (body, keyed) => heart.login(body, keyed),
			paste: (body, code) => heart.paste(body, code),
			unlogin: (body) => heart.unlogin(body),
			key: (body, key) => heart.key(body, key),
			logout: (body) => heart.logout(body),
			logged: (heard) =>
				$effect.root(() => {
					$effect(() => {
						const ended = heart.logged;
						if (ended) heard({ ...ended });
					});
				}),
			models: (body) => heart.models(body),
			offered: (body) => heart.offered(body),
			hidden: () => heart.hidden(),
			hide: (hidden) => heart.hide(hidden)
		},
		data: {
			watch: (heard) => {
				kept.begin();
				return $effect.root(() => {
					// Copiado entero, para que lo que cada pieza guarda no cambie bajo ella.
					$effect(() => heard($state.snapshot(kept.seen) as Data));
				});
			},
			copy: () => kept.copy(),
			restore: (shelf, name) => kept.restore(shelf, name),
			uncopy: (shelf, name) => kept.uncopy(shelf, name),
			reveal: (shelf) => kept.reveal(shelf),
			clear: () => kept.clear()
		}
	};
}
