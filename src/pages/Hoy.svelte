<script lang="ts">
	import { at } from '../shell/route.svelte';
	import { ago } from '@botzcore/ui';
	import { eased } from '@botzcore/ui/look';
	import { fade, slide } from 'svelte/transition';
	import { crm } from '../crm/crm.svelte';
	import { brief, daysTo, due, hour, moment, plural, today, firstOf } from '../crm/said';
	import { soldNow } from '../crm/results';
	import { isOpen, outletOf, placeOf, stageName, totalOf, type Proposal as Asked } from '../crm/types';
	import Agenda from '../ui/Agenda.svelte';
	import ChannelMark from '../ui/ChannelMark.svelte';
	import Empty from '../ui/Empty.svelte';
	import Events from '../ui/Events.svelte';
	import Gist from '../ui/Gist.svelte';
	import Face from '../ui/Face.svelte';
	import Panel from '../ui/Panel.svelte';
	import Proposal from '../ui/Proposal.svelte';
	import '../ui/rows.css';
	import { shell } from '../ui/shell.svelte';
	import Stack from '../ui/Stack.svelte';

	// Por donde se empieza el día, en pisos que miden lo mismo de ancho. Lo primero son las tareas de la persona. Después, lo que los
	// bots le proponen: a un lado todo lo que espera, y al otro, lo elegido. Luego, a quién contestar y qué entregar, y al final, lo que
	// hacen los bots. En el teléfono, uno debajo de otro.
	let width = $state(0);
	const wide = $derived(width >= 832);
	/** Cuántas caben en un recuadro sin que se haga más largo que los de su lado. */
	const fits = 4;
	/** Primero, lo de los clientes a los que menos paciencia les queda. */
	const levelOf = (contact?: string) => crm.moodOf(contact)?.level ?? 0;
	const waiting = $derived([...crm.data.proposals].sort((a, b) => levelOf(crm.aboutOf(b)?.id) - levelOf(crm.aboutOf(a)?.id) || b.at - a.at));
	let picked = $state<string>();
	/** La que está abierta: la que se eligió, o la primera. Al decidir una, se abre la siguiente. */
	const shown = $derived((waiting.find((one) => one.id === picked) ?? waiting[0])?.id);

	/** A quién hay que contestar. Los que tienen un mensaje por aprobar ya están entre lo que se decide. */
	const talks = $derived(crm.talks.filter((one) => crm.waits(one) && !crm.draftFor(one.contact)).sort((a, b) => levelOf(b.contact) - levelOf(a.contact)));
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

	const title = $derived(
		soon.length ? `Tienes ${plural(soon.length, 'tarea', 'tareas')} para hoy`
		: waiting.length ? `${plural(waiting.length, 'cosa espera', 'cosas esperan')} tu visto bueno`
		: talks.length ? `${plural(talks.length, 'cliente te espera', 'clientes te esperan')}`
		: 'Todo al día'
	);
	const whatOf = (one: Asked) => (one.does === 'consulta' ? `Preguntar en ${crm.contact(one.group)?.name ?? 'un grupo'}` : one.does === 'mensaje' ? `Mensaje para ${firstOf(crm.aboutOf(one)?.name ?? 'un cliente')}` : one.does === 'mover' ? `Pasar a ${stageName(one.to)}` : one.does === 'pedido' ? `${crm.sayOf(one).fresh}${totalOf(one.items) ? ` por ${brief(totalOf(one.items))}` : ''}` : one.does === 'catalogo' ? `Cambiar ${crm.product(one.product)?.name ?? crm.trade.catalog.title.toLowerCase()}` : one.does === 'negocio' ? `Cambiar «${crm.data.business?.facts.find((fact) => fact.id === one.fact)?.title ?? 'la información'}»` : one.does === 'publicar' ? `Publicar en ${outletOf(one.post.outlet).label}` : one.does === 'anuncios' ? `${one.change.on === false ? 'Pausar' : one.change.on ? 'Encender' : 'Cambiar el gasto de'} un anuncio` : one.does === 'tomar' ? `Llevar el chat con ${crm.aboutOf(one)?.name ?? 'un cliente'}` : one.task);
	const whose = (one: Asked) => (one.does === 'consulta' ? (crm.aboutOf(one) ? `por ${firstOf(crm.aboutOf(one)!.name)}` : 'para el negocio') : one.does === 'catalogo' ? `en ${crm.trade.catalog.title.toLowerCase()}` : one.does === 'negocio' ? 'en la información' : one.does === 'publicar' ? moment(one.post.at).toLowerCase() : one.does === 'anuncios' ? `en ${crm.ad(one.ad)?.site ?? 'tus cuentas'}` : `para ${placeOf(crm.aboutOf(one))}`);
</script>

{#snippet feeling(contact?: string)}
	{@const mood = crm.moodOf(contact)}
	{#if mood}<span class="feeling"><span class="quiet figures">{mood.level} %</span><Face who="cliente" of={contact} name={crm.contact(contact)?.name ?? ''} size={30} {mood} /></span>{/if}
{/snippet}

{#if !crm.data.deals.length && !crm.orders.length && !crm.talks.length && !crm.data.tasks.length}<Empty />{:else}
<div class="scroll" bind:clientWidth={width}>
	<div class="column">
		<header class="top">
			<h1 class="page-title">{title}</h1>
			<p class="quiet">{today()}. {#if open.length}{plural(open.length, 'venta abierta', 'ventas abiertas')} por <span class="figures">{brief(open.reduce((sum, one) => sum + one.amount, 0))}</span>.{:else if deliver.length}{plural(deliver.length, crm.trade.order.one, crm.trade.order.many)} para hoy.{/if}{#if sold}{' '}<a class="lead-to" href={at(`/resultados`)}>Este mes has vendido <span class="figures">{brief(sold)}</span></a>.{/if}</p>
		</header>

		<Agenda />

		{#if waiting.length}
			<h2 class="part-title apart">Esperan tu visto bueno <span class="quiet figures">{waiting.length}</span></h2>
			<section class={['decide', { wide: wide && waiting.length > 1 }]} aria-label="Esperan tu visto bueno">
				<ul class={['waiting', { sheet: wide && waiting.length > 1 }]}>
					{#each waiting as proposal (proposal.id)}
						{@const on = proposal.id === shown}
						<li out:slide={eased(260)}>
							{#if on && !(wide && waiting.length > 1)}
								<div in:slide={eased(260)}><Proposal {proposal} /></div>
							{:else}
								<button type="button" class={['folded', { on, sheet: !wide }]} aria-pressed={wide ? on : undefined} aria-expanded={wide ? undefined : false} onclick={() => (picked = proposal.id)}>
									<Face who={proposal.bot} size={34} />
									<span class="what">
										<strong class="cut">{whatOf(proposal)}</strong>
										<span class="quiet cut">{crm.nameOf(proposal.bot)}, {whose(proposal)}</span>
									</span>
									{@render feeling(crm.aboutOf(proposal)?.id)}
									<time class="quiet" datetime={new Date(proposal.at).toISOString()}>{ago(proposal.at, Date.now()).replace('hace ', '')}</time>
								</button>
							{/if}
						</li>
					{/each}
				</ul>
				{#if wide && waiting.length > 1}
					{@const now = waiting.find((one) => one.id === shown)}
					{#if now}{#key now.id}<div class="chosen" in:fade={{ duration: 180 }}><Proposal proposal={now} whole /></div>{/key}{/if}
				{/if}
			</section>
		{/if}

		<div class="halves">
			<Panel name="Contesta tú" many={talks.length} none="Nadie espera tu respuesta." more={{ href: '/conversaciones', label: 'Ver chats' }}>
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
			</Panel>
			<Panel name={crm.trade.order.today} many={deliver.length} none={undated ? `${crm.trade.order.todayNone} Tienes ${plural(undated, crm.trade.order.one, crm.trade.order.many)} sin fecha.` : crm.trade.order.todayNone} more={{ href: '/pedidos', label: `Ver ${crm.trade.order.many}` }}>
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
			</Panel>
		</div>

		<div class="halves">
			<Panel name="Hoy lo hacen tus bots" many={doing.length} none="Tus bots no tienen nada programado para hoy." more={{ href: '/bots/programadas', label: 'Programar' }}>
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
			</Panel>
			<Panel name="Lo último" many={lately.length} silent none="Aquí verás lo que vaya pasando.">
				<div class="lately"><Events events={lately} named /></div>
			</Panel>
		</div>
	</div>
</div>
{/if}

<style>
	.feeling {
		display: flex;
		flex: none;
		align-items: center;
		gap: 0.5rem;
		font-size: 0.75rem;
	}
	.scroll {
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
		margin-bottom: 0.5rem;

		& p {
			margin-top: 0.25rem;
		}
	}
	.waiting:not(.sheet) {
		display: grid;
		gap: 0.625rem;
	}
	/* Las dos mitades miden lo mismo, haya las que haya y se elija la que se elija. */
	.decide.wide {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 1rem;
		height: 23.5rem;

		& .waiting {
			min-height: 0;
			padding: 0.375rem;
			overflow-y: auto;
			overscroll-behavior: contain;
			scrollbar-width: none;
		}
		& .chosen {
			min-height: 0;
		}
	}
	.apart {
		margin: 0.75rem 0 -0.375rem;
	}
	.folded {
		display: flex;
		align-items: center;
		gap: 0.75rem;
		width: 100%;
		min-height: 3.5rem;
		padding: 0.5rem 0.75rem;
		border-radius: var(--round-md);
		text-align: left;
		cursor: pointer;
		transition: background-color 180ms var(--ease-fluid);

		&:hover {
			background-color: color-mix(in oklab, var(--color-ink) 4%, transparent);
		}
		&.on {
			background-color: color-mix(in oklab, var(--color-ink) 8%, transparent);
		}
		&.sheet {
			border-radius: var(--radius);
		}
		&:focus-visible {
			outline: 2px solid var(--color-ink);
			outline-offset: -2px;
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
		.folded {
			min-height: 4rem;
		}
		.folded .feeling .figures {
			display: none;
		}
	}
</style>
