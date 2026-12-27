<script lang="ts">
	import { Avatar, Me, seedOf } from '@botzcore/ui';
	import { mine } from '../crm/account.svelte';
	import { crm } from '../crm/crm.svelte';
	import { faces } from '../crm/faces.svelte';
	import type { Mood } from '../crm/mood';
	import MoodFace from './MoodFace.svelte';
	import { portraitKey, portraitOf, take } from './portraits.svelte';

	// La cara de quien lleva o hizo algo: la de un bot, la de la persona o la del cliente: su foto de perfil, si la tiene, o su inicial. Cómo está el cliente va en la
	// esquina de la suya, y nunca suelto junto a la de un bot: son dos caras, y no se sabría cuál es cuál.
	let { who, of, name = '', size = 24, still = true, live = false, mood }: { who: string; /** Qué cliente es, para ponerle su foto. */ of?: string; name?: string; size?: number; still?: boolean; /** Si se le ve lo que está haciendo: solo donde importa, que moverlos a todos cuesta. */ live?: boolean; /** Cómo está el cliente. */ mood?: Mood } = $props();
	const bot = $derived(crm.bot(who));
	const now = $derived(live && bot ? crm.doingOf(bot.id) : undefined);
	/** Quieta, basta su retrato; y si aún no lo tiene, se le hace con esta. */
	const quiet = $derived(!!bot && still && !now);
	const key = $derived(quiet ? portraitKey(bot!.look, size) : '');
	const portrait = $derived(quiet ? portraitOf(key) : undefined);
	let host = $state<HTMLElement>();
	$effect(() => {
		if (!quiet || portrait || !host) return;
		const [node, its] = [host, key];
		const soon = setTimeout(() => void take(node, its), 60);
		return () => clearTimeout(soon);
	});
	const photo = $derived(of && !bot ? faces.of(of, size) : undefined);
	/** Cada cliente, de un color suyo que sale de su nombre: se le reconoce en la lista antes de leerlo. */
	const hue = $derived([...name].reduce((sum, one) => (sum * 31 + one.codePointAt(0)!) % 360, 7));
</script>

{#if bot}
	<span class="face" bind:this={host} title={now ? `${bot.name}: ${now.words}` : bot.name}>{#if portrait}<img class="portrait" src={portrait} alt="" width={size} height={size} draggable="false" />{:else}<Avatar avatar={bot.look} seed={seedOf(bot.id)} {size} mood={now?.mood ?? 'idle'} still={still && !now} quiet />{/if}</span>
{:else if who === 'yo'}
	<span class="face" title="Tú"><Me email={mine.email} {size} /></span>
{:else}
	<span class="client">
		{#if photo}<img src={photo} alt="" width={size} height={size} draggable="false" />
		{:else}<span class="initial" style:--size="{size}px" style:--hue={hue} aria-hidden="true">{name[0]?.toUpperCase()}</span>{/if}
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
	.portrait {
		user-select: none;
	}
	.client img {
		border-radius: 50%;
		object-fit: cover;
		user-select: none;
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
