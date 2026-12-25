<script lang="ts">
	import { Avatar, Me, seedOf } from '@botzcore/ui';
	import { mine } from '../crm/account.svelte';
	import { crm } from '../crm/crm.svelte';
	import type { Mood } from '../crm/mood';
	import MoodFace from './MoodFace.svelte';

	// La cara de quien lleva o hizo algo: la de un bot, la de la persona o la inicial del cliente. Cómo está el cliente va en la
	// esquina de la suya, y nunca suelto junto a la de un bot: son dos caras, y no se sabría cuál es cuál.
	let { who, name = '', size = 24, still = true, live = false, mood }: { who: string; name?: string; size?: number; still?: boolean; /** Si se le ve lo que está haciendo: solo donde importa, que moverlos a todos cuesta. */ live?: boolean; /** Cómo está el cliente. */ mood?: Mood } = $props();
	const bot = $derived(crm.bot(who));
	const now = $derived(live && bot ? crm.doingOf(bot.id) : undefined);
	/** Cada cliente, de un color suyo que sale de su nombre: se le reconoce en la lista antes de leerlo. */
	const hue = $derived([...name].reduce((sum, one) => (sum * 31 + one.codePointAt(0)!) % 360, 7));
</script>

{#if bot}
	<span class="face" title={now ? `${bot.name}: ${now.words}` : bot.name}><Avatar avatar={bot.look} seed={seedOf(bot.id)} {size} mood={now?.mood ?? 'idle'} still={still && !now} quiet /></span>
{:else if who === 'yo'}
	<span class="face" title="Tú"><Me email={mine.email} {size} /></span>
{:else}
	<span class="client">
		<span class="initial" style:--size="{size}px" style:--hue={hue} aria-hidden="true">{name[0]?.toUpperCase()}</span>
		{#if mood}<span class="mood" title="{mood.name}, {mood.level} %. {mood.why}"><MoodFace level={mood.level} size={Math.max(15, Math.round(size * 0.42))} /></span>{/if}
	</span>
{/if}

<style>
	.face {
		display: grid;
		flex: none;
		place-items: center;
	}
	.client {
		position: relative;
		display: grid;
		flex: none;
	}
	.mood {
		position: absolute;
		top: -5px;
		right: -5px;
		display: grid;
		border: 2px solid var(--surface, var(--color-card));
		border-radius: 50%;
		background-color: var(--surface, var(--color-card));
	}
	.initial {
		display: grid;
		flex: none;
		place-items: center;
		width: var(--size);
		height: var(--size);
		border-radius: 50%;
		background-color: light-dark(oklch(0.89 0.06 var(--hue)), oklch(0.37 0.065 var(--hue)));
		color: light-dark(oklch(0.4 0.1 var(--hue)), oklch(0.88 0.08 var(--hue)));
		font-size: calc(var(--size) * 0.4);
		font-weight: 600;
		line-height: 1;
		user-select: none;
	}
</style>
