<script lang="ts">
	import { Button } from '@botzcore/ui';
	import Via from './Via.svelte';
	import TalkActivity from './TalkActivity.svelte';
	import { shown } from '../shown.svelte.ts';
	import { Tabs } from '@ark-ui/svelte/tabs';
	import Plus from '@lucide/svelte/icons/plus';
	import Settings from '@lucide/svelte/icons/settings';
	import Trash from '@lucide/svelte/icons/trash-2';
	import X from '@lucide/svelte/icons/x';
	import ScrollText from '@lucide/svelte/icons/scroll-text';
	import Pencil from '@lucide/svelte/icons/pencil';
	import BotFace from '#lib/components/BotFace.svelte';
	import { getGo } from '#lib/go.ts';
	import type { Mood } from '@botzcore/ui';
	import Tuning from '#lib/components/Tuning.svelte';
	import PluginPlace from '#lib/components/PluginPlace.svelte';
	import { getPlugging } from '#lib/plugged.svelte.ts';
	import { lastAt, when } from '#lib/seen.svelte.ts';
	import type { Bot, Talk } from '../../kit.ts';

	// El panel de un bot, a la derecha de su conversación: su cara y su nombre, la rueda que abre sus ajustes (los de
	// botzcore: perfil, aspecto, reglas, papelera y eliminarlo) y dos pestañas: lo que hace (sus conversaciones) y con
	// qué responde. Se cierra con la X.
	type Props = {
		bot: Bot;
		/** Sus conversaciones, la última en que se habló primero. */
		talks: Talk[];
		/** La que está abierta en el centro. */
		open: string | undefined;
		answering: boolean;
		compact?: boolean;
		onpick: (session: string) => void;
		onbegin: () => void;
		onsettings: () => void;
		onclose: () => void;
		/** Que lo que se ve en él pide más sitio, o ya no. */
		onwide?: (wide: boolean) => void;
	};
	let { bot, talks, open, answering, compact = false, onpick, onbegin, onsettings, onclose, onwide }: Props = $props();
	const go = getGo();
	// Los plugins encendidos que tienen algo para un bot: cada uno, una pestaña más.
	const plugging = getPlugging();

	// La pestaña a la vista, y las de plugins que pidieron más sitio (uno que enseña una página entera, como un
	// navegador): mientras se ve una de esas, el panel es ancho y su cabecera, mínima.
	let tab = $state('activity');
	let roomy = $state<string[]>([]);
	const wide = $derived(roomy.includes(tab));
	$effect(() => onwide?.(wide));
	$effect(() => () => onwide?.(false));
	// Un plugin pide enseñar lo suyo de este bot (su navegador, cuando el bot se pone a usarlo): se va a su pestaña.
	$effect(() => {
		const asked = shown.asked;
		if (shown.fresh(asked, bot.id) && plugging.at('bot').some((plugin) => plugin.id === asked.plugin)) tab = `plugin-${asked.plugin}`;
	});
	// Un plugin que se apaga se lleva su pestaña: se vuelve a la primera.
	$effect(() => {
		if (tab.startsWith('plugin-') && !plugging.at('bot').some((plugin) => `plugin-${plugin.id}` === tab)) tab = 'activity';
	});

	// Sus pestañas son las suyas y una por plugin: cuando no caben todas, la tira se desplaza, y la elegida queda a la vista.
	let panel = $state<HTMLElement>();
	$effect(() => {
		void tab;
		void wide;
		const strip = panel?.querySelector<HTMLElement>('[role="tablist"]');
		const chosen = strip?.querySelector<HTMLElement>('[data-selected]');
		if (!strip || !chosen || strip.scrollWidth <= strip.clientWidth) return;
		const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
		strip.scrollTo({ left: chosen.offsetLeft - (strip.clientWidth - chosen.offsetWidth) / 2, behavior: calm ? 'auto' : 'smooth' });
	});

	// Lo que la cara actúa por lo que se mira en sus ajustes: nada, y hace lo suyo.
	let reaction = $state<Mood>();
	let ending = $state<string>();
	let problem = $state('');
	async function end(session: string) {
		problem = '';
		try {
			await go.talks.end(bot.id, session);
		} catch (wrong) {
			problem = wrong instanceof Error ? wrong.message : 'No se pudo terminar.';
		}
		ending = undefined;
	}


	const gist = $derived(bot.rules.trim().split('\n').filter(Boolean).slice(0, 3));
</script>

{#snippet sections()}
	<Tabs.List class="tabs">
		<Tabs.Trigger value="activity" class="tab">Actividad</Tabs.Trigger>
		<Tabs.Trigger value="answers" class="tab">Ajustes</Tabs.Trigger>
		{#each plugging.at('bot') as plugin (plugin.id)}<Tabs.Trigger value={`plugin-${plugin.id}`} class="tab" title={plugin.name}>{plugin.name}</Tabs.Trigger>{/each}
	</Tabs.List>
{/snippet}

<aside class="panel" bind:this={panel}>
	<!-- Solo se pinta la pestaña que se ve: lo de un plugin no corre mientras no se mira. -->
	<Tabs.Root value={tab} onValueChange={(to) => (tab = to.value)} lazyMount unmountOnExit class="flex min-h-0 flex-1 flex-col">
		{#if wide || compact}
			<!-- La cabecera compacta deja más espacio para el contenido del panel. -->
			<div class="strip">
				<button class="who" onclick={onsettings} title="Editar {bot.name}">
					<BotFace {bot} size={22} mood={answering ? 'talking' : 'idle'} />
					<span class="truncate font-semibold tracking-tight">{bot.name}</span>
				</button>
				{@render sections()}
				<button class="icon-btn justify-self-end" onclick={onclose} aria-label="Cerrar el panel" title="Cerrar"><X class="size-4" /></button>
			</div>
		{:else}
			<div class="flex items-center justify-between gap-2 px-3 pt-3">
				<button class="icon-btn" onclick={onsettings} aria-label="Ajustes de {bot.name}" title="Ajustes del bot"><Settings class="size-4" /></button>
				<button class="icon-btn" onclick={onclose} aria-label="Cerrar el panel" title="Cerrar"><X class="size-4" /></button>
			</div>
			<button class="mx-auto flex max-w-full shrink-0 flex-col items-center gap-2 px-4 pt-1 pb-4" onclick={onsettings} title="Editar {bot.name}">
				<!-- Actúa lo que se mira o se elige en sus ajustes (Tuning); si no, lo que hace. -->
				<BotFace {bot} size={84} mood={reaction ?? (answering ? 'talking' : 'idle')} />
				<span class="max-w-full wrap-anywhere text-lg font-semibold tracking-tight">{bot.name}</span>
			</button>
			{@render sections()}
		{/if}

		<!-- Lo que hace: sus conversaciones. -->
		<Tabs.Content value="activity" class="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto px-3 pt-3 pb-3">
			<Button look="bordered" icon={Plus} label="Nueva conversación" class="w-full justify-center" onclick={onbegin} />
			{#if problem}<p class="text-xs text-problem" role="alert">{problem}</p>{/if}
			<ul class="flex flex-col gap-1">
				{#each talks as t (t.session)}
					{@const said = t.spoken.at(-1)}
					<li class="group relative">
						<!-- Lo último que se dijo es lo que la distingue; su nombre, si lo tiene, y cuándo, debajo. -->
						<!-- A su derecha queda el sitio de su papelera: lo dicho se corta antes de ella, y no debajo. -->
						<button class={['tile acted relative w-full text-left', t.session === open && 'current']} onclick={() => onpick(t.session)}>
							{#if t.replying !== undefined}
								<TalkActivity {bot} writing={!!t.replying} place="panel" />
								<span class="block truncate text-sm font-medium">{t.replying ? 'Escribiendo…' : 'Pensando…'}</span>
							{:else}
								<span class={['block truncate text-sm', said ? 'text-ink' : 'text-muted']}>
									{said ? `${said.by === 'person' ? 'Tú: ' : ''}${said.text}` : 'Sin mensajes'}
								</span>
							{/if}
							<span class="block truncate text-xs text-muted">{#if t.via}<Via via={t.via} />{' · '}{t.via.name}{' · '}{:else if t.name}{t.name}{' · '}{/if}{when(lastAt(t))}</span>
						</button>
						{#if ending === t.session}
							<div class="flex flex-wrap items-center justify-end gap-2 px-2 py-1.5">
								<span class="mr-auto min-w-0 text-xs text-muted">¿Terminarla?</span>
								<Button look="bordered" label="No" onclick={() => (ending = undefined)} />
								<Button look="bordered" tone="danger" label="Terminar" onclick={() => end(t.session)} />
							</div>
						{:else if t.replying === undefined}
							<button class="icon-btn absolute top-1.5 right-1.5 pointer-fine:opacity-0 pointer-fine:group-hover:opacity-100 focus:opacity-100" onclick={() => (ending = t.session)} aria-label="Terminar conversación" title="Terminar (va a la papelera 30 días)"><Trash class="size-3.5" /></button>
						{/if}
					</li>
				{/each}
			</ul>
		</Tabs.Content>

		<!-- Con qué responde y cómo vende; lo demás, en sus ajustes. -->
		<Tabs.Content value="answers" class="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-3 pt-3 pb-3">
			{#key bot.id}<Tuning {bot} onmood={(mood) => (reaction = mood)} />{/key}
			<section class="flex flex-col gap-1.5">
				<h4 class="label">Cómo vende</h4>
				{#if gist.length}
					<!-- Sus primeras reglas, para reconocerlo; pulsadas, se editan. -->
					<button class="tile rules text-left" onclick={onsettings} title="Editar cómo vende">
						{#each gist as line, at (at)}<span class="block truncate text-sm">{line}</span>{/each}
						<Pencil class="edit size-3.5" />
					</button>
				{:else}
					<Button look="bordered" icon={ScrollText} label="Escribir cómo vende" class="w-full justify-center" onclick={onsettings} />
				{/if}
			</section>
		</Tabs.Content>
		{#each plugging.at('bot') as plugin (plugin.id)}
			<Tabs.Content value={`plugin-${plugin.id}`} class="min-h-0 flex-1 overflow-y-auto">
				{#key bot.id}
					<PluginPlace
						id={plugin.id}
						place="bot"
						path={bot.id}
						onroom={(asked) => {
							const value = `plugin-${plugin.id}`;
							roomy = asked ? [...roomy.filter((one) => one !== value), value] : roomy.filter((one) => one !== value);
						}}
					/>
				{/key}
			</Tabs.Content>
		{/each}
	</Tabs.Root>
</aside>

<style>
	.panel {
		display: flex;
		flex-direction: column;
		height: 100%;
		min-width: 0;
		min-height: 0;
		border-radius: var(--radius);
		background: var(--color-card);
		box-shadow: var(--paper);
		/* Nada de lo de dentro se sale de él, tampoco lo que un plugin pinte. */
		overflow: clip;
	}

	/*
	 * Sus pestañas, como las de la app: centradas, la elegida resaltada. Son las suyas y una por plugin encendido: si no
	 * caben, la tira se desplaza (con la rueda, el dedo o las flechas), y sus bordes se desvanecen hacia donde hay más.
	 */
	.panel :global(.tabs) {
		display: flex;
		flex: none;
		justify-content: safe center;
		gap: 0.125rem;
		padding: 0.125rem 0.5rem;
		overflow-x: auto;
		overscroll-behavior-x: contain;
		scrollbar-width: none;
	}

	/* Ancho: el bot a un lado, sus pestañas en el centro del panel y cerrar al otro, en una línea. */
	.strip {
		display: grid;
		flex: none;
		grid-template-columns: minmax(0, 1fr) minmax(0, auto) minmax(0, 1fr);
		align-items: center;
		gap: 0.5rem;
		padding: 0.375rem 0.5rem 0.375rem 0.75rem;
	}

	.who {
		display: flex;
		align-items: center;
		justify-self: start;
		gap: 0.5rem;
		min-width: 0;
		max-width: 100%;
		padding: 0.125rem 0.5rem 0.125rem 0.125rem;
		border-radius: 999px;
		cursor: pointer;
		transition: background-color 180ms var(--ease-fluid);
	}

	.who:hover {
		background: color-mix(in oklab, var(--color-ink) 6%, transparent);
	}

	.strip :global(.tabs) {
		padding-inline: 0;
	}

	.panel :global(.tabs)::before,
	.panel :global(.tabs)::after {
		content: '';
		position: sticky;
		z-index: 1;
		flex: none;
		width: 1.5rem;
		opacity: 0;
		pointer-events: none;
	}

	.panel :global(.tabs)::before {
		left: 0;
		margin: 0 -1rem 0 -0.5rem;
		background: linear-gradient(90deg, var(--color-card) 25%, transparent);
	}

	.panel :global(.tabs)::after {
		right: 0;
		margin: 0 -0.5rem 0 -1rem;
		background: linear-gradient(270deg, var(--color-card) 25%, transparent);
	}

	/* Cada borde, solo mientras queda algo por ese lado: lo dice por dónde va el desplazamiento. */
	@supports (animation-timeline: scroll()) {
		.panel :global(.tabs)::before {
			animation: fade-in linear both;
			animation-timeline: scroll(nearest inline);
			animation-range: 0 1.5rem;
		}

		.panel :global(.tabs)::after {
			animation: fade-out linear both;
			animation-timeline: scroll(nearest inline);
			animation-range: calc(100% - 1.5rem) 100%;
		}
	}

	@keyframes fade-in {
		from {
			opacity: 0;
		}
		to {
			opacity: 1;
		}
	}

	@keyframes fade-out {
		from {
			opacity: 1;
		}
		to {
			opacity: 0;
		}
	}

	.panel :global(.tab) {
		flex: none;
		padding: 0.25rem 0.5rem;
		white-space: nowrap;
		border-radius: 999px;
		color: var(--color-muted);
		font-size: 0.875rem;
		cursor: pointer;
		transition: color 180ms var(--ease-fluid), background-color 180ms var(--ease-fluid);
	}

	.panel :global(.tab[data-selected]) {
		background: color-mix(in oklab, var(--color-ink) 8%, transparent);
		color: var(--color-ink);
		font-weight: 500;
	}

	/* Cada cosa del panel, una tarjeta tenue sobre él. */
	.tile {
		display: block;
		padding: 0.5rem 0.75rem;
		border-radius: calc(var(--radius) - 0.25rem);
		box-shadow: inset 0 0 0 1px var(--color-line);
		transition: background-color 180ms var(--ease-fluid);
	}

	/* Con algo que hacerle a su derecha (su papelera): lo dicho se corta antes. */
	.tile.acted {
		padding-right: 2.25rem;
	}

	@media (width < 64rem), (pointer: coarse) {
		.tile.acted {
			min-height: 54px;
			padding-right: 54px;
		}

		.panel :global(.tab) {
			min-height: 44px;
		}
	}

	@media (width < 72rem) {
		.strip {
			grid-template-columns: minmax(0, 1fr) auto;
		}

		.strip :global(.tabs) {
			grid-area: 2 / 1 / auto / -1;
		}

		.strip :global(.tab) {
			max-width: min(18rem, 70vw);
			overflow: hidden;
			text-overflow: ellipsis;
		}
	}

	button.tile:hover,
	.tile.current {
		background: color-mix(in oklab, var(--color-ink) 5%, transparent);
	}

	.tile.current {
		box-shadow: inset 0 0 0 1px var(--color-line-strong);
	}

	/* Cada apartado se nombra igual que los de Tuning: pequeño y tenue. */
	.label {
		color: var(--color-muted);
		font-size: 0.75rem;
		font-weight: 500;
	}

	/* Sus reglas, con el lápiz que dice que se editan: tenue, y claro al pasar. */
	.rules {
		position: relative;
		padding-right: 2rem;
	}

	.rules :global(.edit) {
		position: absolute;
		top: 0.625rem;
		right: 0.75rem;
		color: var(--color-muted);
		opacity: 0.6;
		transition: opacity 180ms var(--ease-fluid);
	}

	.rules:hover :global(.edit),
	.rules:focus-visible :global(.edit) {
		opacity: 1;
	}
</style>
