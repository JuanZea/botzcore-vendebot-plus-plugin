<script lang="ts" module>
	import { SvelteMap } from 'svelte/reactivity';
	/** Dónde se dejó a cada uno sobre el campo, por conversación: ahí sigue al volver a ella. */
	const seats = new SvelteMap<string, number>();
</script>

<script lang="ts">
	import { Companion, companionSound, seedOf, type Presence } from '@botzcore/ui';
	import type { ComponentProps } from 'svelte';
	import { crm } from '../crm/crm.svelte';
	import type { Bot, Room } from '../crm/types';
	import { watchPace } from './pace';
	import { Crowd } from './toss/crowd';
	import { steady } from './toss/steady';
	import { InkPlay } from './toss/inkPlay';
	import { toss } from './toss/toss';

	// Los bots de la conversación, sentados sobre el campo donde se les escribe, como en botzcore: miran lo que se escribe, se
	// les acaricia, y se les puede coger y lanzar por toda la pantalla, donde rebotan, manchan y chocan entre ellos hasta que vuelven a su sitio.
	let { room, presence }: { room: Room; presence: Presence } = $props();
	const bots = $derived(room.bots.map(crm.bot).filter((one) => one !== undefined));
	const alone = $derived(bots.length === 1);
	const step = $derived(Math.min(0.15, 0.9 / Math.max(1, bots.length - 1)));

	/**
	 * Con varios, todos atienden a lo mismo, pero cada uno trabaja cuando le toca: ese piensa y los demás siguen a lo suyo.
	 * Lo que va diciendo se dice en la conversación, porque a su lado taparía al siguiente.
	 */
	const shared = $derived(new Map(bots.map((bot) => [bot.id, alone ? presence : own(bot)])));
	const own = (bot: Bot) =>
		new Proxy(presence, {
			get(all, key) {
				if (key === 'working') return false;
				if (key === 'mood') return crm.doingOf(bot.id)?.mood ?? all.mood;
				const value = Reflect.get(all, key, all);
				return typeof value === 'function' ? value.bind(all) : value;
			}
		});

	/** Sentados, y el mismo objeto mientras no cambien de aspecto: uno nuevo cada vez que llega algo haría dibujar la cara otra vez, también en pleno vuelo. */
	const looks = new Map<string, { of: string; look: Bot['look'] & { perched: true } }>();
	const lookOf = (bot: Bot) => {
		const of = JSON.stringify(bot.look);
		let kept = looks.get(bot.id);
		if (kept?.of !== of) looks.set(bot.id, (kept = { of, look: { ...bot.look, perched: true } }));
		return kept!.look;
	};

	/** Los de esta conversación, para que choquen entre ellos. */
	const crowd = new Crowd();
	let aloft = 0;
	let rested = () => {};
	const lifted = new Set<Element>();
	type Transport = NonNullable<ComponentProps<typeof Companion>['transport']>;
	const thrown =
		(bot: Bot, inkPlay: InkPlay): Transport =>
		(seat, hooks) =>
			{
				let loosen: (() => void) | undefined;
				return toss(seat, {
				...hooks,
				crowd,
				inkPlay,
				onflight(flying) {
					loosen?.();
					loosen = flying ? steady(seat) : undefined;
					hooks.onflight(flying);
					// Solo los suyos, y solo al salir y al llegar: preguntarlo con :has() costaba en cada imagen.
					aloft += flying ? 1 : -1;
					if (flying && aloft === 1) rested = watchPace();
					else if (!aloft) rested();
					if (flying) for (let up = seat.parentElement; up; up = up.parentElement) if (up.matches('.wall, .talking, .open, .window')) lifted.add(up);
					for (const one of lifted) one.classList.toggle('above', aloft > 0);
					if (!aloft) lifted.clear();
					document.documentElement.toggleAttribute('data-aloft', aloft > 0);
				},
				inkSound(notes, loud) {
					if (bot.look.heard && !bot.look.hushed.includes(loud ? 'surprised' : 'happy')) companionSound(notes, 2 ** (((seedOf(bot.id) % 9) - 4) / 12));
				}
				});
			};
</script>

<div class="buddies">
	{#each bots as bot, index (bot.id)}
		{@const key = `${room.id}:${bot.id}`}
		{@const inkPlay = new InkPlay()}
		<Companion
			presence={shared.get(bot.id) ?? presence}
			look={lookOf(bot)}
			seed={seedOf(bot.id)}
			transport={thrown(bot, inkPlay)}
			{inkPlay}
			bind:at={() => seats.get(key) ?? index * step, (at) => seats.set(key, at)}
		/>
	{/each}
</div>

<style>
	/* Cada uno tiene la línea entera para él: van todas en el mismo sitio, y solo se tocan los bots. */
	.buddies {
		display: grid;
		-webkit-touch-callout: none;
		user-select: none;

		& > :global(*) {
			grid-area: 1 / 1;
		}
		& :global(.perch .seat) {
			z-index: 1;
		}
		& :global(.seat .shade) {
			opacity: var(--skin-light, 1);
			transition: opacity 110ms ease-out;
		}
		& :global([data-flying]) {
			z-index: 10;
		}
		& :global([data-flying] .seat) {
			pointer-events: none;
		}
		& :global([data-flying] .figure) {
			pointer-events: auto;
			will-change: transform;
		}
	}
	/* Mientras vuela, nada lo recorta ni le pasa por delante, salvo lo que siempre está encima de todo. */
	:global(:is(.wall, .talking, .open, .window).above) {
		position: relative;
		z-index: 5;
		overflow: visible !important;
	}
</style>
