<script lang="ts">
	import { at } from '../shell/route.svelte';
	import { ago } from '@botzcore/ui';
		import { crm } from '../crm/crm.svelte';
	import { pending } from '../crm/pending.svelte';
	import { brief, daysTo, due, hour, moment, plural, today, firstOf } from '../crm/said';
	import { soldNow } from '../crm/results';
	import { isOpen, outletOf, placeOf } from '../crm/types';
	import Agenda from '../ui/Agenda.svelte';
	import ChannelMark from '../ui/ChannelMark.svelte';
	import Empty from '../ui/Empty.svelte';
	import Events from '../ui/Events.svelte';
	import Gist from '../ui/Gist.svelte';
	import Face from '../ui/Face.svelte';
	import Panel from '../ui/Panel.svelte';
	import '../ui/rows.css';
	import Kanban from '@lucide/svelte/icons/square-kanban';
	import TrendingUp from '@lucide/svelte/icons/trending-up';
	import { shell } from '../ui/shell.svelte';
	import Stack from '../ui/Stack.svelte';

	// Por donde se empieza el día, en pisos que miden lo mismo de ancho. Lo primero son las tareas de la persona. Después, lo que los
	// bots le proponen: a un lado todo lo que espera, y al otro, lo elegido. Luego, a quién contestar y qué entregar, y al final, lo que
	// hacen los bots. En el teléfono, uno debajo de otro.
	let width = $state(0);
	const wide = $derived(width >= 832);
	/** Cuántas caben en un recuadro sin que se haga más largo que los de su lado. */
	const fits = 4;
	const levelOf = (contact?: string) => crm.moodOf(contact)?.level ?? 0;
	/** Lo que esperan los bots. Las tareas propias ya están aquí debajo. */
	const asks = $derived(pending.items.filter((one) => one.kind !== 'tarea' && !one.offer));
	const askers = $derived([...new Set(asks.flatMap((one) => one.bot ?? []))].slice(0, 3));

	/** A quién hay que contestar. Los que tienen un mensaje por aprobar ya están entre lo que se decide. */
	const talks = $derived(!crm.chatting ? [] : crm.talks.filter((one) => crm.waits(one) && !crm.draftFor(one.contact)).sort((a, b) => levelOf(b.contact) - levelOf(a.contact)));
	const open = $derived(crm.data.deals.filter(isOpen));
	const sold = $derived(soldNow(crm.data));
	const soon = $derived(crm.soon);
	/** Los pedidos que hay que entregar ya, o que se pasaron. */
	const deliver = $derived(crm.orders.filter((one) => one.due && daysTo(one.due) <= (crm.trade.timed ? 0 : 1) && crm.going(one)).sort((a, b) => a.due! - b.due!));
	/** Los que están en curso sin día puesto: no caen en ninguno, y aquí se recuerdan. */
	const undated = $derived(crm.trade.timed ? 0 : crm.orders.filter((one) => !one.due && crm.going(one)).length);
	const jobs = $derived(crm.planned.filter((one) => !one.paused && !crm.bot(one.bot)?.paused && daysTo(one.at) === 0));
	const posts = $derived((crm.data.posts ?? []).filter((one) => !one.done && daysTo(one.at) === 0));
	/** Lo que hacen hoy los bots: sus tareas y lo que publican, por hora. */
	const doing = $derived(
		[
			...jobs.map((one) => ({ id: one.id, who: one.bot, at: one.at, text: one.task, href: '/bots/programadas' })),
			...posts.map((one) => ({ id: one.id, who: one.by, at: one.at, text: `Publicar en ${outletOf(one.outlet).label}: ${one.text}`, href: '/marketing' }))
		].sort((a, b) => a.at - b.at)
	);
	const lately = $derived(crm.lately(4));
</script>

{#snippet theirs()}
	{#if doing.length}<Panel name="Lo hacen tus bots" many={doing.length} none="Tus bots no tienen nada programado para hoy." more={{ href: '/bots/programadas', label: 'Programar' }}>
		<ul class="rows">
			{#each doing.slice(0, fits) as one (one.id)}
				<li>
					<a href={at(one.href)}>
						<Face who={one.who} size={28} />
						<span class="task">{one.text}</span>
						<time class="quiet figures" datetime={new Date(one.at).toISOString()}>{hour(one.at)}</time>
					</a>
				</li>
			{/each}
		</ul>
	</Panel>{/if}
	{#if lately.length}<Panel name="Lo último" many={lately.length} silent none="Aquí verás lo que vaya pasando.">
		<div class="lately"><Events events={lately} named /></div>
	</Panel>{/if}
{/snippet}

{#if !asks.length && !crm.data.deals.length && !crm.orders.length && !crm.talks.length && !crm.data.tasks.length}<Empty />{:else}
<div class="scroll" bind:clientWidth={width}>
	<div class="column">
		<header class="top">
			<div><h1 class="page-title">Hoy</h1><p class="quiet">{today()}</p></div>
			{#if sold}<a class="sum" href={at('/resultados')} title="Vendido este mes"><TrendingUp size={17} strokeWidth={2} /><span class="figures">{brief(sold)}</span></a>{/if}
			{#if open.length}<a class="sum" href={at('/embudo')} title={plural(open.length, 'venta abierta', 'ventas abiertas')}><Kanban size={17} strokeWidth={2} /><span class="figures">{brief(open.reduce((sum, one) => sum + one.amount, 0))}</span></a>{/if}
		</header>

		{#if asks.length}
			<a class="asks sheet" href={at(`/pendientes`)}>
				<span class="faces">{#each askers as id (id)}<Face who={id} size={36} />{/each}</span>
				<strong class="what">{plural(asks.length, 'pendiente', 'pendientes')}</strong>
				<span class="solve">Resolver</span>
			</a>
		{/if}

		<Agenda />

		<!-- Solo lo que tiene algo: un recuadro para decir que no hay nada también se lee. -->
		<div class="halves">
			{#if talks.length}<Panel name="Contesta tú" many={talks.length} none="Nadie espera tu respuesta." more={{ href: '/conversaciones', label: 'Ver chats' }}>
				<ul class="rows">
					{#each talks.slice(0, fits) as talk (talk.contact)}
						{@const who = crm.contact(talk.contact)}
						{@const last = talk.said.at(-1)}
						{#if who && last}
							<li>
								<a href={at(`/conversaciones?con=${who.id}`)}>
									<span class="who"><Face who="cliente" of={who.id} name={who.name} size={36} mood={crm.moodOf(who.id)} /><span class="from"><ChannelMark channel={who.channel} size={15} /></span></span>
									<span class="what"><strong class="cut">{who.name}</strong><span class="quiet cut"><Gist one={last} /></span></span>
									<time class="quiet" datetime={new Date(last.at).toISOString()}>{ago(last.at, Date.now()).replace('hace ', '')}</time>
								</a>
							</li>
						{/if}
					{/each}
				</ul>
			</Panel>{/if}
			{#if deliver.length || undated}<Panel name={crm.trade.order.today} many={deliver.length} none={undated ? `${crm.trade.order.todayNone} Tienes ${plural(undated, crm.trade.order.one, crm.trade.order.many)} sin fecha.` : crm.trade.order.todayNone} more={{ href: '/pedidos', label: `Ver ${crm.trade.order.many}` }}>
				<ul class="rows">
					{#each deliver.slice(0, fits) as one (one.id)}
						<li>
							<button type="button" onclick={() => shell.show({ pedido: one.id })}>
								{#if one.items.some((item) => crm.product(item.product)?.photos.length)}<Stack items={one.items} size={36} />{:else}<Face who="cliente" of={one.contact} name={crm.contact(one.contact)?.name ?? ''} size={36} />{/if}
								<span class="what"><strong class="cut">{placeOf(crm.contact(one.contact))}</strong><span class="quiet cut">{[one.seats && plural(one.seats, 'persona', 'personas'), one.items.length && !crm.trade.stock && one.items.map((item) => item.name).join(', '), one.with, crm.stepOf(one)].filter(Boolean).join(', ')}</span></span>
								<span class={['when quiet', { late: daysTo(one.due!) < 0 }]}>{crm.trade.timed && daysTo(one.due!) === 0 ? hour(one.due!) : due(one.due!)}</span>
							</button>
						</li>
					{/each}
				</ul>
			</Panel>{/if}
			{@render theirs()}
		</div>
	</div>
</div>
{/if}

<style>
	.scroll {
		container: hoy / inline-size;
		height: 100%;
		overflow-y: auto;
		overscroll-behavior: contain;
	}
	.column {
		display: grid;
		gap: 1rem;
		max-width: 72rem;
		margin-inline: auto;
		padding: 1.5rem 1.5rem 4rem;
	}
	.top {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.5rem;
		margin-bottom: 0.25rem;

		& > div {
			flex: 1;
		}

		& p {
			margin-top: 0.25rem;
		}
	}
	.halves {
		grid-template-columns: repeat(auto-fit, minmax(min(100%, 20rem), 1fr));

		&:empty {
			display: none;
		}
	}
	.sum {
		display: flex;
		align-items: center;
		gap: 0.4375rem;
		height: 2.25rem;
		padding-inline: 0.875rem;
		border-radius: 999px;
		background-color: color-mix(in oklab, var(--color-ink) 6%, transparent);
		font-size: 0.9375rem;
		font-weight: 600;

		&:focus-visible {
			outline: 2px solid var(--color-ink);
			outline-offset: 2px;
		}
	}
	.asks {
		display: flex;
		align-items: center;
		gap: 0.875rem;
		padding: 0.875rem 1rem;
		background: linear-gradient(color-mix(in oklab, var(--accent) 14%, transparent), color-mix(in oklab, var(--accent) 14%, transparent)), var(--surface, var(--color-card));
		cursor: pointer;

		& .faces {
			display: flex;
			flex: none;

			& > :global(* + *) {
				margin-left: -0.625rem;
			}
		}
		& strong {
			font-size: 1rem;
		}
		& .solve {
			flex: none;
			padding: 0.4375rem 1rem;
			border-radius: 999px;
			background-color: var(--accent);
			color: light-dark(#fff, var(--color-page));
			font-size: 0.875rem;
			font-weight: 600;
		}
		&:focus-visible {
			outline: 2px solid var(--color-ink);
			outline-offset: 2px;
		}
	}
	.what {
		display: grid;
		flex: 1;
		min-width: 0;
		line-height: 1.3125rem;
	}
	strong {
		font-size: 0.875rem;
		font-weight: 600;
	}
	time {
		flex: none;
		font-size: 0.75rem;
	}
	.lately {
		padding: 0.25rem 1rem 1rem;
	}
	@media (width < 48rem) {
		.column {
			gap: 0.875rem;
		}
		strong {
			font-size: 1rem;
		}
	}
</style>
