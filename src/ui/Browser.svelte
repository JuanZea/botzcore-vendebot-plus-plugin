<script lang="ts">
	import { at } from '../shell/route.svelte';
	import { Button } from '@botzcore/ui';
	import Lock from '@lucide/svelte/icons/lock-keyhole';
	import Plus from '@lucide/svelte/icons/plus';
	import Refresh from '@lucide/svelte/icons/rotate-cw';
	import { untrack, type Snippet } from 'svelte';
	import { shell } from './shell.svelte';
	import { crm } from '../crm/crm.svelte';
	import { quick } from '../crm/quick.svelte';
	import { webs, type Bot, type Web } from '../crm/types';
	import ChannelMark from './ChannelMark.svelte';
	import Drive from './Drive.svelte';
	import { lending } from './lending';
	import Reach from './Reach.svelte';
	import Skipped from './Skipped.svelte';
	import Proposal from './Proposal.svelte';

	// El navegador de un bot: lo que hace en él, en directo, y lo que espera el visto bueno para salir por ahí. La persona lo toma cuando
	// quiere, y es ahí donde entra con la cuenta de cada canal (Drive.svelte).
	let { bot, channel, tabs = false, head, address, children }: { bot: Bot; /** Otra página que no es la de un canal, y lo que se ve en ella. */ address?: string; children?: Snippet; /** El canal que se mira; si no se dice, el que tenga delante el bot. */ channel?: Web; tabs?: boolean; head?: Snippet } = $props();

	const screen = $derived(crm.screenOf(bot.id));
	const web = $derived(webs.find((one) => one.channel === (channel ?? screen?.channel)) ?? webs.find((one) => bot.links?.some((link) => link.channel === one.channel)) ?? webs[0]);
	const link = $derived(bot.links?.find((one) => one.channel === web.channel));
	const mine = $derived(crm.holds(bot.id));
	const looking = $derived(crm.looking(bot.id, web.channel));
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
			if (!link || link.hold || link.trouble || link.late) return;
			const more = had(was.bot, was.channel) - was.had;
			shell.tell(more > 0 ? `${bot.name} trajo ${more === 1 ? 'un mensaje nuevo' : `${more} mensajes nuevos`} de ${web.name}` : `${bot.name} leyó ${web.name} y no había mensajes nuevos`);
		});
	});
	/** Si está trayendo la lista de pendientes: se ve cómo lo hace. */
	const listing = $derived(crm.listing(bot.id, web.channel));
	const reach = $derived(link?.reads?.what === 'nuevos' ? `Abre lo que va llegando${link.reads.chats.length ? ` y ${link.reads.chats.length === 1 ? 'el chat que elegiste' : `los ${link.reads.chats.length} chats que elegiste`}` : ''}.` : link?.reads?.chats.length === 1 ? 'Abre solo un chat.' : `Abre solo ${link?.reads?.chats.length ?? 0} chats.`);
	/** Lo que espera el visto bueno para salir por aquí. */
	const drafts = $derived(crm.data.proposals.filter((one) => one.does === 'mensaje' && one.bot === bot.id && crm.contact(one.contact ?? '')?.channel === web.channel));
</script>

<div class="browser">
	{#if head}<header>{@render head()}</header>{/if}
	{#if tabs}
		<div class="tabs" role="group" aria-label="Pestañas">
			{#each webs.filter((one) => one === web || bot.links?.some((link) => link.channel === one.channel)) as one (one.channel)}
				<button type="button" class={{ current: one === web }} aria-pressed={one === web} onclick={() => one !== web && crm.visit(bot.id, one.channel)}><ChannelMark channel={one.channel} size={16} /><span class="cut">{one.name}</span></button>
			{/each}
			<a class="tool" href={at(`/bots/navegador?bot=${bot.id}`)} aria-label="Conectar otro canal" title="Conectar otro canal"><Plus size={16} strokeWidth={1.75} /></a>
		</div>
	{/if}
	<div class="bar">
		<p class="address"><Lock size={13} strokeWidth={1.75} /><span class="cut">{(address ?? web.url).replace('https://', '').replace('www.', '')}</span></p>
	</div>

	{#if children}{@render children()}
	{:else if !link && web.channel === 'WhatsApp' && quick.able}
		<div class="enter">
			<ChannelMark channel={web.channel} size={56} />
			<h2 class="page-title">{crm.data.seat ? 'WhatsApp ya está conectado' : 'Conecta WhatsApp'}</h2>
			<p>{crm.data.seat ? `${bot.name} usará la misma cuenta del negocio, sin volver a escanear nada.` : 'Escaneas un código una sola vez, y vale para todos tus bots.'} Los mensajes se leen y se envían en segundos.</p>
			<Button look="primary" label={crm.data.seat ? `Conectar a ${bot.name}` : 'Escanear el código'} onclick={() => (shell.joining = bot.id)} />
			<p class="quiet">Al entrar, eliges si empieza desde ahora o qué pendientes trae: hasta entonces no abre ningún chat. Tampoco le responde a nadie sin que tú lo digas.</p>
			<p class="quiet">WhatsApp no permite automatizar WhatsApp Web y puede suspender el número. Empieza con uno que no sea el principal.</p>
		</div>
	{:else if !link}
		<div class="enter">
			<ChannelMark channel={web.channel} size={56} />
			<h2 class="page-title">Conecta {web.name}</h2>
			<p>Se activará el navegador de {bot.name} y se abrirá {web.name}. Ahí entras tú con tu cuenta: la sesión queda guardada en su máquina, y el CRM nunca ve tu contraseña.</p>
			<Button look="primary" label="Abrir {web.name}" onclick={() => crm.link(bot.id, web.channel)} />
			<p class="quiet">{lending(bot.name)}</p>
			<p class="quiet">Al entrar, eliges si empieza desde ahora o qué pendientes trae: hasta entonces no abre ningún chat. Tampoco le responde a nadie sin que tú lo digas.</p>
			{#if web.channel === 'WhatsApp'}<p class="quiet">WhatsApp no permite automatizar WhatsApp Web y puede suspender el número. Empieza con uno que no sea el principal.</p>{/if}
		</div>
	{:else if link.inside && !link.reads && !listing}
		<div class="enter"><Reach {bot} {link} name={web.name} /></div>
	{:else}
		{#key bot.id}<Drive {bot} site={{ name: web.name, url: web.url, enter: web.enter, inside: link.inside, hold: link.hold, seen: link.seen, trouble: link.trouble, looking, check: () => crm.look(bot.id, web.channel, true) }} />{/key}
		{#if drafts[0]}<div class="draft"><Proposal proposal={drafts[0]} inside /></div>{/if}
		{#if link.inside && link.reads}
			<div class="left-out"><Skipped bot={bot.id} /></div>
			<div class="foot">
				<p class="quiet" role="status">{looking ? `${bot.name} está leyendo ${web.name}.${link.quick?.on ? '' : ' Puede tardar un par de minutos.'}` : bot.paused ? `No lee nada: ${bot.name} está en pausa.` : link.hold ? 'La lectura se detuvo. No sigue hasta que pulses «Leer ahora».' : `${reach} ${link.quick?.on ? 'En modo rápido, mira la lista cada pocos segundos' : `Lee cada ${crm.data.pace ?? 5} minutos`} mientras el CRM esté abierto.`}</p>
				<Button size="small" icon={Refresh} label={looking ? 'Leyendo…' : 'Leer ahora'} disabled={looking || mine || bot.paused} onclick={readNow} />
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
