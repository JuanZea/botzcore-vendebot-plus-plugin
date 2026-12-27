<script lang="ts">
	import { at } from '../shell/route.svelte';
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { ago, Avatar, Blank, Button, Dot, seedOf } from '@botzcore/ui';
	import AppWindow from '@lucide/svelte/icons/app-window';
	import Talk from '@lucide/svelte/icons/bot-message-square';
	import CalendarClock from '@lucide/svelte/icons/calendar-clock';
	import Plus from '@lucide/svelte/icons/plus';
	import { crm } from '../crm/crm.svelte';
	import { pending } from '../crm/pending.svelte';
	import { moment } from '../crm/said';
	import { areaOf, areas, isOpen } from '../crm/types';
	import BotSettings from '../ui/BotSettings.svelte';
	import ChannelMark from '../ui/ChannelMark.svelte';
	import BusinessHead from '../ui/BusinessHead.svelte';
	import Face from '../ui/Face.svelte';
	import Faces from '../ui/Faces.svelte';
	import Panel from '../ui/Panel.svelte';
	import { titleOf } from '../ui/rooms';
	import '../ui/rows.css';
	import { shell } from '../ui/shell.svelte';

	// Los bots del negocio, con lo que lleva cada uno ahora mismo. Cada uno abre lo suyo, que va en la dirección.
	const bots = $derived(
		areas.flatMap((area) => crm.data.bots.filter((one) => areaOf(one) === area.value)).map((bot) => ({
			bot,
			next: crm.planned.find((one) => one.bot === bot.id && !one.paused)
		}))
	);
	const rooms = $derived(crm.rooms.filter((one) => one.name));
	const chosen = $derived(crm.data.bots.find((one) => one.id === page.url.searchParams.get('bot')));

	/** A quién se le acerca el dedo o el ratón: se le ve moverse a ese y a los que trabajan. Moverlos a todos siempre gasta la batería. */
	let near = $state<string>();
</script>

<div class="scroll">
	{#if !bots.length}
		<div class="nothing">
			<Blank title="Aún no hay bots">
				Un bot responde los chats, hace seguimiento y te propone lo siguiente en cada venta.
				{#snippet actions()}<Button look="primary" icon={Plus} label="Crear el primero" onclick={() => (shell.making = 'bot')} />{/snippet}
			</Blank>
		</div>
	{:else}
		<div class="page">
			<BusinessHead area="bots"><Button size="small" look="primary" icon={Plus} label="Nuevo bot" onclick={() => (shell.making = 'bot')} /></BusinessHead>
			<ul class="bots" style:--cols={bots.length === 1 || bots.length === 2 || bots.length === 4 ? 2 : 3}>
				{#each bots as { bot, next } (bot.id)}
					<li class="sheet">
						<a class="bot" href={at(`/bots?bot=${bot.id}`)}>
							<span class={['face', { away: bot.paused }]} role="presentation" onpointerenter={() => (near = bot.id)} onpointerleave={() => near === bot.id && (near = undefined)}><Avatar avatar={bot.look} seed={seedOf(bot.id)} size={64} mood={crm.doingOf(bot.id)?.mood ?? 'idle'} quiet still={bot.paused || (near !== bot.id && !crm.doingOf(bot.id))} /></span>
							<span class="who">
								<strong class="cut">{bot.name}</strong>
								{#if bot.does}<span class="quiet cut">{bot.does}</span>{/if}
								<span class="state quiet"><Dot tone={bot.paused ? undefined : 'good'} />{bot.paused ? 'En pausa' : 'Activo'}</span>
							</span>
							{#if pending.of(bot.id)}<span class="waits figures" title="Esperan tu respuesta">{pending.of(bot.id)}</span>{/if}
						</a>
						{#if next}<a class="more" href={at(`/bots/programadas`)}><CalendarClock size={15} strokeWidth={1.75} /><span class="cut">{next.task}</span><span class="quiet figures">{moment(next.at)}</span></a>{/if}
						{#if !crm.chatting}<a class="more" href={at(`/equipo?con=${bot.id}`)}><Talk size={15} strokeWidth={1.75} /><span class="cut">Hablar</span></a>
						{:else}<a class="more" href={at(`/bots/navegador?bot=${bot.id}`)}>
							<AppWindow size={15} strokeWidth={1.75} />
							<span class="cut">Canales</span>
							{#if bot.links?.some((one) => !one.inside)}<span class="late">Falta entrar</span>{/if}
							{#each bot.links ?? [] as link (link.channel)}
								<span class={['mark', { shut: !link.inside }]} title={link.inside ? [link.channel, link.account].filter(Boolean).join(': ') : `${link.channel}: falta entrar`}><ChannelMark channel={link.channel} size={20} /></span>
							{:else}<span class="quiet">Sin conectar todavía</span>{/each}
						</a>{/if}
					</li>
				{/each}
			</ul>
			<div class="halves">
				{#if crm.planned.length}<Panel name="Lo próximo que harán" many={crm.planned.length} none="No tienen nada programado." more={{ href: '/bots/programadas', label: 'Ver todas' }}>
					<ul class="rows">
						{#each crm.planned.slice(0, 4) as job (job.id)}
							<li><button type="button" onclick={() => (shell.job = { id: job.id })}><Face who={job.bot} size={28} /><span class="task">{job.task}</span><time class="quiet" datetime={new Date(job.at).toISOString()}>{job.paused ? 'En pausa' : moment(job.at)}</time></button></li>
						{/each}
					</ul>
				</Panel>{/if}
				{#if rooms.length}<Panel name="Grupos" many={rooms.length} none="Junta a varios para que se pongan de acuerdo entre ellos." more={{ href: '/equipo', label: 'Ir a Equipo' }}>
					<ul class="rows">
						{#each rooms.slice(0, 4) as room (room.id)}
							<li><a href={at(`/equipo?con=${room.id}`)}><Faces {room} size={36} /><span class="what"><strong class="cut">{titleOf(room)}</strong><span class="quiet cut">{room.bots.map(crm.nameOf).join(', ')}</span></span>{#if room.said.length}<time class="quiet" datetime={new Date(room.said.at(-1)!.at).toISOString()}>{ago(room.said.at(-1)!.at, Date.now()).replace('hace ', '')}</time>{/if}</a></li>
						{/each}
					</ul>
				</Panel>{/if}
			</div>
		</div>
	{/if}
</div>

<BotSettings bot={chosen} onclose={() => void goto('/bots', { reset: false })} />

<style>
	.scroll {
		height: 100%;
		overflow-y: auto;
		overscroll-behavior: contain;
	}
	.nothing {
		display: grid;
		place-items: center;
		height: 100%;
	}
	.page {
		max-width: 76rem;
		margin-inline: auto;
		padding: 1rem 1.25rem 4rem;
	}
	.bots {
		display: grid;
		grid-template-columns: repeat(var(--cols), minmax(0, 1fr));
		gap: 1rem;
		margin-bottom: 1rem;

		& li {
			display: flex;
			flex-direction: column;
			overflow: hidden;
		}
		@media (width < 80rem) {
			grid-template-columns: repeat(auto-fit, minmax(min(100%, 20rem), 1fr));
		}
	}
	a {
		transition: background-color 180ms var(--ease-fluid);

		&:hover {
			background-color: color-mix(in oklab, var(--color-ink) 4%, transparent);
		}
		&:focus-visible {
			outline: 2px solid var(--color-ink);
			outline-offset: -2px;
		}
	}
	.bot {
		display: grid;
		flex: 1;
		grid-template-columns: 4rem minmax(0, 1fr) auto;
		align-items: center;
		gap: 1rem;
		padding: 1.125rem 1.125rem 1rem;
	}
	.face {
		transition: opacity 220ms var(--ease-fluid);

		&.away {
			opacity: 0.45;
		}
	}
	.who {
		display: grid;
	}
	.who strong {
		font-size: 1.0625rem;
		font-weight: 600;
		line-height: 1.5rem;
	}
	.state {
		display: flex;
		align-items: center;
		gap: 0.375rem;
	}
	.waits {
		margin-left: auto;
		min-width: 1.75rem;
		padding-inline: 0.5rem;
		border-radius: 999px;
		background-color: var(--accent);
		color: light-dark(#fff, var(--color-page));
		font-size: 0.875rem;
		font-weight: 600;
		line-height: 1.75rem;
		text-align: center;
	}
	.more {
		display: flex;
		align-items: center;
		gap: 0.5rem;
		min-height: 2.75rem;
		padding-inline: 1.125rem;
		border-top: 1px solid var(--color-line);
		font-size: 0.8125rem;

		& > :global(svg) {
			flex: none;
			color: var(--color-muted);
		}
		& > .cut {
			flex: 1;
		}
		& > .quiet,
		& > .late {
			flex: none;
		}
	}
	.mark {
		display: flex;
	}
	.shut {
		filter: grayscale(1);
		opacity: 0.5;
	}
	@media (width < 48rem) {
		.more {
			min-height: 3.25rem;
			font-size: 0.9375rem;
		}
	}
</style>
