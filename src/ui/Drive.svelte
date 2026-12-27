<script lang="ts">
	import { ago, Button } from '@botzcore/ui';
	import MousePointer from '@lucide/svelte/icons/mouse-pointer-2';
	import { onDestroy } from 'svelte';
	import { crm } from '../crm/crm.svelte';
	import type { Bot } from '../crm/types';
	import type { Which } from '../shell/heart.svelte';
	import Live from './Live.svelte';
	import { shell } from './shell.svelte';
	import Veil from './Veil.svelte';

	// La pantalla de un bot con lo que se hace con ella: ver en qué está, tomarla y devolverla; y si falta entrar con la cuenta en la página
	// que lleva, hacerlo ahí mismo.
	type Site = { name: string; url: string; /** Cómo se entra. */ enter: string; /** Si ya se entró. */ inside: boolean; seen?: number; trouble?: string; looking: boolean; /** Mira si ya se entró. */ check: () => void };
	let { bot, site, which = 'browser', glance = false, control = $bindable('view') }: { bot: Bot; control?: 'view' | 'pending' | 'mine'; /** Solo se mira, sin nada alrededor. */ glance?: boolean; site: Site; /** Cuál de sus dos sitios, donde los tiene. */ which?: Which } = $props();

	let live = $state<ReturnType<typeof Live>>();
	const mine = $derived(control === 'mine');
	const doing = $derived(crm.doingOf(bot.id));
	/** Lo que está haciendo en esta pantalla. Mientras tanto no se le toca. */
	const working = $derived(crm.working(bot.id));

	const status = $derived.by(() => {
		if (mine) return `La manejas tú. ${bot.name} espera a que se la devuelvas.`;
		// Lo que hace ya se dice encima de la pantalla.
		if (working) return `${bot.name} tiene la pantalla. Podrás tomarla cuando termine.`;
		if (doing) return `${doing.words}…`;
		if (bot.paused) return `${bot.name} está en pausa.`;
		if (site.trouble) return `No pudo leer ${site.name}: ${site.trouble}`;
		return site.seen && site.inside ? `Leyó ${site.name} ${ago(site.seen, crm.now)}.` : 'Sin nada que hacer por ahora.';
	});

	function take(url?: string) {
		if (!live) return;
		if (doing || live.taken()) return shell.tell(`${bot.name} la está usando. Espera a que termine`);
		crm.take(bot.id);
		void live.take(url, (why) => {
			crm.take(bot.id, false);
			shell.tell(why || `No se pudo tomar la pantalla de ${bot.name}. Inténtalo otra vez`);
		});
	}
	/** La toma o la devuelve, para quien pone el botón en otro sitio. */
	export const grab = () => (mine ? live?.release() : take());
	// Al devolverla, por el botón, con Escape o al irse, el bot sigue.
	let had = false;
	$effect(() => {
		if (mine) had = true;
		else if (had && control === 'view') {
			had = false;
			crm.take(bot.id, false);
		}
	});
	onDestroy(() => had && crm.take(bot.id, false));
	function entered() {
		live?.release();
		crm.take(bot.id, false);
		site.check();
	}
</script>

{#if !glance}<div class="status">
	<span class={['dot', { working: doing && !mine, mine }]}></span>
	<p role="status">{status}</p>
	{#if mine}<Button size="small" look={site.inside ? 'primary' : 'bordered'} label="Devolver" onclick={() => live?.release()} />
	{:else if working}
	{:else}<Button size="small" look="bordered" icon={MousePointer} label="Tomar el control" disabled={control === 'pending'} onclick={() => take(live?.isBlank() ? site.url || undefined : undefined)} />{/if}
</div>{/if}
{#if !site.inside}
	<div class="login">
		<div>
			<strong>{site.looking && !mine ? `Mirando ${site.name}…` : mine ? `Entra en ${site.name} aquí abajo` : `Falta que entres en ${site.name}`}</strong>
			<p class="quiet">{site.looking && !mine ? `${bot.name} está comprobando si ya hay una cuenta abierta.` : mine ? `${site.enter} Cuando termines, pulsa «Ya entré».` : `Entras tú con tu cuenta, en la pantalla de ${bot.name}. Tu contraseña no pasa por el CRM.`}</p>
		</div>
		<div class="steps">
			{#if !mine}<Button size="small" look="bordered" label="Entrar" disabled={site.looking || control === 'pending'} onclick={() => take(site.url)} />{/if}
			<Button size="small" look="primary" label="Ya entré" disabled={site.looking} onclick={entered} />
		</div>
	</div>
{/if}
<div class={['screen', { glance }]}>
	<Live bind:this={live} bind:control {bot} {which} working={site.looking || !!doing} />
	{#if working && !mine}{#key working.since}<Veil {bot} now={working} />{/key}{/if}
</div>

<style>
	.status {
		display: flex;
		flex: none;
		align-items: center;
		gap: 0.625rem;
		min-height: 2.75rem;
		padding: 0.375rem 0.625rem 0.375rem 1rem;
		border-block: 1px solid var(--color-line);
		font-size: 0.8125rem;

		& p {
			flex: 1;
			min-width: 0;
		}
	}
	.screen {
		position: relative;
		display: flex;
		flex: 1;
		flex-direction: column;
		min-height: 13rem;
	}
	.screen.glance {
		min-height: 0;
	}
	.dot {
		flex: none;
		width: 0.5rem;
		height: 0.5rem;
		border-radius: 50%;
		background-color: var(--color-muted);

		&.working,
		&.mine {
			background-color: var(--accent);
		}
		&.working {
			animation: beat 1.4s ease-in-out infinite;
		}
	}
	@keyframes beat {
		50% {
			opacity: 0.35;
		}
	}
	.login {
		display: flex;
		flex: none;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: 0.75rem 1rem;
		padding: 0.75rem 1rem;
		border-bottom: 1px solid var(--color-line);

		& > div:first-child {
			flex: 1 1 16rem;
			text-wrap: pretty;
		}
	}
	strong {
		font-size: 0.875rem;
		font-weight: 600;
	}
	.steps {
		display: flex;
		gap: 0.5rem;
	}
	@media (prefers-reduced-motion: reduce) {
		.dot.working {
			animation: none;
		}
	}
</style>
