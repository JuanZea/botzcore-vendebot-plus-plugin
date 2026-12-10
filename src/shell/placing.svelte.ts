import { untrack } from 'svelte';
import type { Place } from '../kit.ts';
import { heart } from './heart.svelte.ts';
import { at } from './home.ts';
import { inbox } from './inbox.svelte.ts';
import { speaks, type PluginKit } from './plugin.ts';
import { route } from './route.svelte.ts';

// Has a plugin of the person's draw one of its parts in a box (plugin.ts): given what botzcore gives every plugin, which
// botzcore makes (client.js, `kitOf`), and what only vendebot has. Where the box is, whoever draws vendebot says (kit.ts,
// `plugins.place`). What goes wrong in it stays in it.

/** Where what one plugin hands another waits, until that one's page takes it: on this tab, and no longer than it. */
const waiting = (plugin: string) => `vendebot-handed-${plugin}`;

/** What a plugin is given: for one of its parts, drawn in that box; or with no box, for what it does while vendebot is open. */
export function kitOf(id: string, into?: HTMLElement): PluginKit | undefined {
	/** Its own page, which is where the address is its name, within Vendebot Plus's own. */
	const within = (to = '') => `${id}${to.replace(/^\/+/, '') ? `/${to.replace(/^\/+/, '')}` : ''}`;
	const href = (to = '') => route.href(within(to));
	const botzcore = heart.kit(id, {
		open: (to) => route.open(within(to)),
		close: () => route.open(''),
		// Where botzcore is, the worker writes on the page as it hands it out (botzcore/home.ts).
		go: (to) => location.assign(at(to)),
		changed: () => void heart.list()
	});
	if (!botzcore) return undefined;

	// What it has a bot know is marked as its own by what its person calls it.
	const { name } = botzcore.plugin;
	const kit: PluginKit = {
		...botzcore,
		vendebot: {
			speaks,
			href,
			bots: {
				// A plugin has a way of its own to draw, which hears nothing of this one's: it is told each change.
				watch: (heard) =>
					$effect.root(() => {
						$effect(() => heard(heart.bots.map(({ id, name, look }) => ({ id, name, look: look ?? null }))));
					}),
				taught: (bot) => heart.taught(name, bot),
				teach: (bot, lines) => heart.teach(name, bot, lines)
			},
			talks: {
				// Kept under the plugin's name and its own: how it is told whose it is (inbox.svelte.ts).
				begin: async (bot, called) => {
					const name = inbox.called(botzcore.plugin.name, called);
					return heart.talks.find((talk) => talk.bot === bot && talk.name === name)?.session ?? heart.converse(bot, name);
				},
				say: (bot, session, text) => inbox.say(id, kit, bot, session, text),
				sent: (bot, session, text) => inbox.sent(id, kit, bot, session, text),
				about: (_bot, session, who) => inbox.about(session, who)
			},
			hand: (to, what) => {
				if (!heart.plugins.some((one) => one.id === to && one.on && one.places.includes('page'))) return false;
				try {
					sessionStorage.setItem(waiting(to), JSON.stringify({ from: id, what }));
				} catch {
					return false;
				}
				route.open(to);
				return true;
			},
			// Said on its box, for whoever draws vendebot to hear (kit.ts, `plugins.place`).
			room: (wide) => void into?.dispatchEvent(new CustomEvent('vendebot-room', { detail: wide, bubbles: true, composed: true })),
			// Said to the whole page, for whoever draws vendebot to hear: it knows where that bot is on show.
			show: (bot) => void window.dispatchEvent(new CustomEvent('vendebot-show', { detail: { plugin: id, bot } })),
			handed: () => {
				try {
					const found = sessionStorage.getItem(waiting(id));
					if (!found) return undefined;
					sessionStorage.removeItem(waiting(id));
					return JSON.parse(found) as { from: string; what: unknown };
				} catch {
					return undefined;
				}
			}
		}
	};
	return kit;
}

export function place(id: string, where: Place, into: HTMLElement, path: string): () => void {
	const draw = heart.parts(id)?.[where];
	const kit = kitOf(id, into);
	if (!draw || !kit) return () => {};

	let undo: void | (() => void);
	try {
		undo = draw(into, kit, path);
	} catch (wrong) {
		console.error(`The plugin «${id}» could not be shown:`, wrong);
		into.textContent = 'Este plugin no se pudo mostrar.';
	}
	return () => {
		try {
			undo?.();
		} catch (wrong) {
			console.error(`The plugin «${id}» could not be taken away:`, wrong);
		}
		into.replaceChildren();
	};
}

let attended = false;
/**
 * Has every plugin that is on do what it does while vendebot is open (plugin.ts, `watch`), from the first time it is
 * asked for as long as the page lasts: each begun once its part is fetched, and ended once it is off or another of it came.
 */
export function attend(): void {
	if (attended) return;
	attended = true;
	const running = new Map<string, { ui?: string; stop: void | (() => void) }>();
	const end = (id: string) => {
		try {
			running.get(id)?.stop?.();
		} catch (wrong) {
			console.error(`The plugin «${id}» could not be stopped:`, wrong);
		}
		running.delete(id);
	};
	$effect.root(() => {
		$effect(() => {
			const on = heart.plugins.filter((one) => one.on);
			for (const id of [...running.keys()]) if (!on.some((one) => one.id === id && one.ui === running.get(id)?.ui)) end(id);
			for (const plugin of on) {
				if (running.has(plugin.id)) continue;
				const watch = heart.parts(plugin.id)?.watch;
				if (typeof watch !== 'function') continue;
				untrack(() => {
					const kit = kitOf(plugin.id);
					if (!kit) return;
					try {
						running.set(plugin.id, { ui: plugin.ui, stop: watch(kit) });
					} catch (wrong) {
						console.error(`The plugin «${plugin.id}» could not begin:`, wrong);
					}
				});
			}
		});
	});
}
