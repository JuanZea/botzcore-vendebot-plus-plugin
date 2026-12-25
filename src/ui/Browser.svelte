<script lang="ts">
	import { at } from '../shell/route.svelte';
	import { Button } from '@botzcore/ui';
	import Lock from '@lucide/svelte/icons/lock-keyhole';
	import Monitor from '@lucide/svelte/icons/monitor';
	import MousePointer from '@lucide/svelte/icons/mouse-pointer-2';
	import Plus from '@lucide/svelte/icons/plus';
	import Refresh from '@lucide/svelte/icons/rotate-cw';
	import { untrack, type Snippet } from 'svelte';
	import { shell } from './shell.svelte';
	import { crm } from '../crm/crm.svelte';
	import { quick } from '../crm/quick.svelte';
	import { accountOf, webs, type Bot, type Web } from '../crm/types';
	import ChannelMark from './ChannelMark.svelte';
	import Drive from './Drive.svelte';
	import Reach from './Reach.svelte';
	import { Sight } from './seeing.svelte';
	import SightView from './Sight.svelte';
	import Skipped from './Skipped.svelte';
	import Proposal from './Proposal.svelte';

	// Lo que se ve de un canal: la página de la cuenta del negocio, en directo, y lo que espera el visto bueno para salir por ahí. Todos
	// los bots leen y escriben por esa misma. Aparte, cada bot tiene su propia pantalla (Drive.svelte), para publicar y para los anuncios.
	let { bot, channel, own: always = false, tabs = false, head, address, children }: { bot: Bot; /** Otra página que no es la de un canal, y lo que se ve en ella. */ address?: string; children?: Snippet; /** El canal que se mira; si no se dice, el que tenga delante el bot. */ channel?: Web; /** La pantalla propia del bot, y no la de un canal. */ own?: boolean; tabs?: boolean; head?: Snippet } = $props();

	const screen = $derived(crm.screenOf(bot.id));
	const web = $derived(webs.find((one) => one.channel === (channel ?? screen?.channel)) ?? webs.find((one) => bot.links?.some((link) => link.channel === one.channel)) ?? webs[0]);
	const link = $derived(bot.links?.find((one) => one.channel === web.channel));
	/** Entre las pestañas, si se eligió la suya propia. Sin canales, es lo único que hay que ver. */
	let chose = $state(false);
	const own = $derived(always || (tabs && (chose || !bot.links?.length)));
	const account = $derived(accountOf(web.channel));
	const seat = $derived(crm.seatOf(web.channel));
	const ready = $derived(crm.entered(web.channel));
	const looking = $derived(crm.looking(bot.id, web.channel));
	const sight = new Sight();
	/** Lo que se está haciendo ahora en esa cuenta, por el bot que sea: mientras, no se le quita la página de las manos. */
	const busy = $derived(crm.busyIn(account));
	let taking = $state(false);
	async function take() {
		if (!seat || taking) return;
		taking = true;
		try {
			// En reposo no hay página que tomar: se abre primero.
			if (sight.closed) await quick.home($state.snapshot(seat), web.channel);
			sight.take(true);
		} catch (wrong) {
			shell.tell(wrong instanceof Error ? wrong.message : 'No se pudo abrir la página');
		} finally {
			taking = false;
		}
	}
	$effect(() => {
		void [web.channel, bot.id, own];
		return () => sight.take(false);
	});
	/** Se le pidió leer ahora: al terminar se dice qué trajo, también si no había nada. */
	let asked = $state.raw<{ bot: string; channel: Web; had: number }>();
	const had = (id: string, on: Web) => crm.data.talks.reduce((sum, talk) => sum + (talk.via === id && crm.contact(talk.contact)?.channel === on ? talk.said.filter((one) => one.by === 'cliente').length : 0), 0);
	function readNow() {
		asked = { bot: bot.id, channel: web.channel, had: had(bot.id, web.channel) };
		crm.look(bot.id, web.channel);
	}
	$effect(() => {
		if (!asked) return;
		if (asked.bot !== bot.id || asked.channel !== web.channel) return void (asked = undefined);
		if (looking) return;
		const was = asked;
		untrack(() => {
			asked = undefined;
			if (!link || link.trouble) return;
			const more = had(was.bot, was.channel) - was.had;
			shell.tell(more > 0 ? `${more === 1 ? 'Llegó un mensaje nuevo' : `Llegaron ${more} mensajes nuevos`} de ${web.name}` : `No hay mensajes nuevos en ${web.name}`);
		});
	});
	/** Si está trayendo la lista de pendientes. */
	const listing = $derived(crm.listing(bot.id, web.channel));
	const reach = $derived(link?.reads?.what === 'nuevos' ? `Abre lo que va llegando${link.reads.chats.length ? ` y ${link.reads.chats.length === 1 ? 'el chat que elegiste' : `los ${link.reads.chats.length} chats que elegiste`}` : ''}.` : link?.reads?.chats.length === 1 ? 'Abre solo un chat.' : `Abre solo ${link?.reads?.chats.length ?? 0} chats.`);
	/** Lo que espera el visto bueno para salir por aquí. */
	const drafts = $derived(crm.data.proposals.filter((one) => one.does === 'mensaje' && one.bot === bot.id && crm.contact(one.contact ?? '')?.channel === web.channel));
</script>

<div class="browser">
	{#if head}<header>{@render head()}</header>{/if}
	{#if tabs}
		<div class="tabs" role="group" aria-label="Pestañas">
			{#each webs.filter((one) => bot.links?.some((link) => link.channel === one.channel)) as one (one.channel)}
				<button type="button" class={{ current: !own && one === web }} aria-pressed={!own && one === web} onclick={() => ((chose = false), one !== web && crm.visit(bot.id, one.channel))}><ChannelMark channel={one.channel} size={16} /><span class="cut">{one.name}</span></button>
			{/each}
			<button type="button" class={{ current: own }} aria-pressed={own} onclick={() => (chose = true)}><Monitor size={16} strokeWidth={1.75} /><span class="cut">Su pantalla</span></button>
			<a class="tool" href={at(`/bots/navegador?bot=${bot.id}`)} aria-label="Conectar otro canal" title="Conectar otro canal"><Plus size={16} strokeWidth={1.75} /></a>
		</div>
	{/if}
	<div class="bar">
		<p class="address"><Lock size={13} strokeWidth={1.75} /><span class="cut">{own ? `Pantalla de ${bot.name}` : (address ?? web.url).replace('https://', '').replace('www.', '')}</span></p>
	</div>

	{#if children}{@render children()}
	{:else if own}
		{#key bot.id}<Drive {bot} site={{ name: 'su pantalla', url: 'https://www.google.com', enter: '', inside: true, looking: false, check: () => {} }} />{/key}
	{:else if !link?.inside}
		<div class="enter">
			<ChannelMark channel={web.channel} size={56} />
			<h2 class="page-title">{ready ? `${account} ya está conectado` : link ? `Vuelve a entrar en ${account}` : `Conecta ${web.name}`}</h2>
			{#if link?.trouble}<p class="trouble" role="alert">{link.trouble}.</p>{/if}
			{#if !quick.able}
				<p>Hace falta un botzcore más nuevo en tu equipo. Actualízalo y vuelve aquí.</p>
			{:else}
				<p>{ready ? `${bot.name} usará la misma cuenta del negocio: no hay que volver a entrar.` : `${account === 'WhatsApp' ? 'Escaneas un código' : `Entras con la cuenta de ${account} del negocio`} una sola vez, y vale para todos tus bots${web.channel === 'Marketplace' ? ' y también para Messenger' : web.channel === 'Messenger' ? ' y también para Marketplace' : ''}.`} Los mensajes se leen y se envían en segundos.</p>
				<Button look="primary" label={ready ? `Conectar a ${bot.name}` : account === 'WhatsApp' ? 'Escanear el código' : `Entrar en ${account}`} onclick={() => (shell.joining = { bot: bot.id, channel: web.channel })} />
				<p class="quiet">Al entrar, eliges si empieza desde ahora o qué pendientes trae: hasta entonces no abre ningún chat. Tampoco le responde a nadie sin que tú lo digas.</p>
				{#if !ready}<p class="quiet">{account} no permite automatizar cuentas personales y puede {account === 'WhatsApp' ? 'suspender el número. Empieza con uno que no sea el principal' : 'limitar la cuenta. Empieza con una que no sea la tuya de siempre'}.</p>{/if}
			{/if}
		</div>
	{:else if !link.reads && !listing}
		<div class="enter"><Reach {bot} {link} name={web.name} /></div>
	{:else}
		<div class="status">
			<p role="status">{sight.mine ? 'La manejas tú. Mientras, nadie lee ni envía por aquí.' : link.trouble ? `${link.trouble}.` : busy ? `${busy}…` : `Cuenta del negocio en ${account}, en directo.`}</p>
			{#if sight.mine}<Button size="small" look="primary" label="Devolver" onclick={() => sight.take(false)} />
			{:else}<Button size="small" look="bordered" icon={MousePointer} label={taking ? 'Abriendo…' : 'Tomar el control'} disabled={taking || !!busy || !!sight.trouble} onclick={() => void take()} />{/if}
		</div>
		{#if seat}<div class="screen"><SightView {seat} {sight} label="Página de {account}" waiting="Abriendo {account}…" /></div>{/if}
		{#if drafts[0]}<div class="draft"><Proposal proposal={drafts[0]} inside /></div>{/if}
		{#if link.reads}
			<div class="left-out"><Skipped bot={bot.id} channel={web.channel} /></div>
			<div class="foot">
				<p class="quiet" role="status">{looking ? `Leyendo ${web.name}…` : bot.paused ? `No lee nada: ${bot.name} está en pausa.` : `${reach} Mira la lista cada pocos segundos mientras Plus esté abierto.`}</p>
				<Button size="small" icon={Refresh} label={looking ? 'Leyendo…' : 'Leer ahora'} disabled={looking || sight.mine || bot.paused} onclick={readNow} />
			</div>
		{/if}
	{/if}
</div>

<style>
	.browser {
		display: flex;
		flex-direction: column;
		height: 100%;
		min-width: 0;
		container: navegador / inline-size;
		view-transition-name: navegador;
	}
	header {
		display: flex;
		flex: none;
		align-items: center;
		gap: 0.5rem;
		height: 3.75rem;
		padding-inline: 0.875rem 0.625rem;
		border-bottom: 1px solid var(--color-line);
	}
	@media (width < 48rem) {
		header {
			height: calc(env(safe-area-inset-top) + 3.75rem);
			padding-top: env(safe-area-inset-top);
		}
	}
	.tabs {
		display: flex;
		flex: none;
		align-items: center;
		gap: 0.25rem;
		padding: 0.375rem 0.5rem 0;
		overflow-x: auto;
		scrollbar-width: none;

		& button {
			display: flex;
			align-items: center;
			gap: 0.5rem;
			min-width: 0;
			height: 2rem;
			padding-inline: 0.625rem 0.75rem;
			border-radius: var(--round-md);
			color: var(--color-muted);
			font-size: 0.8125rem;
			font-weight: 500;
			white-space: nowrap;
			cursor: pointer;
			outline-offset: -2px;

			&:hover:enabled {
				background-color: color-mix(in oklab, var(--color-ink) 5%, transparent);
			}
			&:disabled {
				cursor: default;
			}
			&.current {
				background-color: color-mix(in oklab, var(--color-ink) 9%, transparent);
				color: var(--color-ink);
			}
			&:focus-visible {
				outline: 2px solid var(--color-ink);
			}
		}
	}
	.bar {
		display: flex;
		flex: none;
		align-items: center;
		gap: 0.125rem;
		height: 2.75rem;
		padding-inline: 0.5rem;
	}
	.address {
		display: flex;
		flex: 1;
		align-items: center;
		gap: 0.5rem;
		min-width: 0;
		height: 1.875rem;
		margin-left: 0.375rem;
		padding-inline: 0.75rem;
		border-radius: 999px;
		background-color: color-mix(in oklab, var(--color-ink) 6%, transparent);
		color: var(--color-muted);
		font-size: 0.8125rem;
	}

	.enter {
		display: grid;
		flex: 1;
		justify-items: center;
		align-content: safe center;
		gap: 0.75rem;
		min-height: 0;
		padding: 2rem max(1.25rem, 50% - 13.5rem);
		border-top: 1px solid var(--color-line);
		overflow-y: auto;
		text-align: center;
		text-wrap: pretty;
	}
	.trouble {
		color: var(--color-problem);
	}
	.status {
		display: flex;
		flex: none;
		align-items: center;
		justify-content: space-between;
		gap: 0.75rem;
		min-height: 2.75rem;
		padding: 0.375rem 0.625rem 0.375rem 1rem;
		border-top: 1px solid var(--color-line);
		font-size: 0.8125rem;
		text-wrap: pretty;
	}
	.screen {
		container-type: size;
		display: flex;
		flex: 1;
		min-height: 9rem;
		overflow: hidden;
		border-top: 1px solid var(--color-line);
	}

	.draft {
		flex: none;
		max-height: 45%;
		padding: 0.75rem;
		border-top: 1px solid var(--color-line);
		overflow-y: auto;
	}
	.left-out {
		flex: none;
		border-top: 1px solid var(--color-line);

		&:empty {
			display: none;
		}
	}
	.foot {
		display: flex;
		flex: none;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: 0.25rem 0.75rem;
		padding: 0.5rem 0.625rem 0.5rem 1rem;
		border-top: 1px solid var(--color-line);

		& p {
			flex: 1 1 16rem;
		}
	}
</style>
