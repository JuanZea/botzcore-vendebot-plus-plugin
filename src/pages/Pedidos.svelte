<script lang="ts">
	import { page } from '$app/state';
	import { Blank, Button, SearchField } from '@botzcore/ui';
	import Plus from '@lucide/svelte/icons/plus';
	import { crm } from '../crm/crm.svelte';
	import { brief, daysTo, due, hour, moment, money, plural } from '../crm/said';
	import { totalOf, type Order, type Step } from '../crm/types';
	import Face from '../ui/Face.svelte';
	import Week from '../ui/Week.svelte';
	import { near } from '../ui/near';
	import { plain } from '../ui/plain';
	import { shell } from '../ui/shell.svelte';
	import Stack from '../ui/Stack.svelte';

	// Lo vendido, hasta que se entrega y se cobra. Lo que aún no se ha vendido está en el embudo.
	// Cada tipo de negocio lo ve a su manera: por pasos lo que se prepara, por días las citas y las reservas, y en lista lo que se renueva.
	const words = $derived(crm.trade.order);
	const going = crm.going;
	const owed = crm.owes;
	const kinds = $derived([
		{ value: 'curso', label: words.open, has: (one: Order) => going(one) && !one.seats, none: words.none },
		...(crm.trade.value === 'restaurante' ? [{ value: 'mesas', label: 'Reservas', has: (one: Order) => going(one) && !!one.seats, none: 'No hay reservas' }] : []),
		{ value: 'cobrar', label: 'Por cobrar', has: owed, none: 'Nadie te debe nada' },
		{ value: 'todos', label: 'Todos', has: () => true, none: `Aún no hay ${words.many}` }
	]);
	let width = $state(0);
	/** Se puede llegar ya con unos elegidos: `?ver=cobrar`. */
	let which = $state(page.url.searchParams.get('ver') ?? 'curso');
	let asked = $state('');
	let shown = $state(40);
	const kind = $derived(kinds.find((one) => one.value === which) ?? kinds[0]);
	const weekly = $derived(which === 'mesas' || (which === 'curso' && crm.trade.view === 'semana'));
	/** Lo de unos días, con lo ya atendido: la semana se ve entera. */
	const within = (from: number, to: number) => crm.orders.filter((one) => one.step !== 'cancelado' && !!one.seats === (which === 'mesas') && one.due && one.due >= from && one.due < to).map((one) => ({ ...one, at: one.due! })).sort((a, b) => a.at - b.at);
	/** Lo que entra cada mes por las suscripciones activas. */
	const monthly = $derived(crm.trade.value === 'suscripcion' ? crm.orders.filter((one) => one.step === 'preparando').reduce((sum, one) => sum + totalOf(one.items), 0) : 0);
	const open = $derived(crm.orders.filter((one) => going(one) && !one.seats).length);
	const today = $derived(crm.orders.filter((one) => going(one) && one.due && daysTo(one.due) === 0).length);
	const whenOf = (one: Order) => (!one.due ? 'Sin fecha' : daysTo(one.due) < 0 ? due(one.due) : `${crm.trade.value === 'suscripcion' && one.step === 'nuevo' ? 'La prueba acaba' : crm.sayOf(one).when}: ${(crm.trade.timed ? moment(one.due) : due(one.due)).toLowerCase()}`);
	const holds = (one: Order) => [one.seats && plural(one.seats, 'persona', 'personas'), ...one.items.map((item) => (item.many === 1 && !crm.trade.stock ? item.name : `${item.many} × ${item.name}`))].filter(Boolean).join(', ');
	const lead = $derived(
		monthly ? `${brief(monthly)} al mes`
		: crm.trade.view === 'semana' ? (today ? `${plural(today, words.one, words.many)} por atender hoy` : 'Nada más por hoy')
		: open ? `${plural(open, words.one, words.many)} en curso` : 'Todo entregado'
	);
	const listed = $derived.by(() => {
		const wanted = plain(asked).split(/\s+/).filter(Boolean);
		const fit = crm.orders.filter((one) => {
			if (!kind.has(one)) return false;
			if (!wanted.length) return true;
			const who = crm.contact(one.contact);
			const said = plain(`${one.number} ${who?.name} ${who?.company} ${one.items.map((item) => item.name).join(' ')}`);
			return wanted.every((word) => said.includes(word));
		});
		// Por entregar, el que antes toca, antes.
		return which === 'curso' ? fit.sort((a, b) => (a.due ?? Infinity) - (b.due ?? Infinity)) : fit;
	});
	const debt = $derived(crm.orders.filter(owed).reduce((sum, one) => sum + totalOf(one.items), 0));
</script>

<div class="scroll" bind:clientWidth={width}>
	<div class="column">
		<header>
			<div class="names">
				<h1 class="page-title">{words.title}</h1>
				{#if crm.orders.length}<p class="quiet">{lead}{debt ? `, y ${brief(debt)} por cobrar` : ''}.</p>{/if}
			</div>
			{#if crm.orders.length}
				<div class="find"><SearchField bind:value={asked} label="Buscar {words.many}" placeholder="Número, cliente o {crm.trade.catalog.one}" /></div>
				<span class="by-top"><Button look="primary" size="small" icon={Plus} label={which === 'mesas' ? 'Nueva reserva' : words.fresh} onclick={() => (shell.order = { table: which === 'mesas' })} /></span>
			{/if}
		</header>

		{#if crm.orders.length}
			<div class="kinds" role="group" aria-label="Cuáles se ven">
				{#each kinds as one (one.value)}
					{@const many = one.value === 'todos' ? 0 : crm.orders.filter(one.has).length}
					<button type="button" class="chip" aria-pressed={which === one.value} onclick={() => (which = one.value)}>{one.label}{#if many}<span class="figures">{many}</span>{/if}</button>
				{/each}
			</div>
			{#if weekly && !asked.trim()}
				<Week {within} onadd={(day) => (shell.order = { at: Math.max(day + 10 * 3_600_000, Math.ceil(Date.now() / 1_800_000) * 1_800_000), table: which === 'mesas' })} adds={which === 'mesas' ? 'Nueva reserva' : words.fresh}>
					{#snippet item(one)}
						{@const who = crm.contact(one.contact)}
						<button type="button" class={['slot', one.step, { current: shell.sold === one.id }]} onclick={() => shell.show({ pedido: one.id })}>
							<strong class="figures">{hour(one.at)}</strong>
							<span class="whom"><Face who="cliente" of={who?.id} name={who?.name ?? ''} size={20} /><span class="cut">{who?.name}</span></span>
							<span class="quiet">{holds(one)}{one.with ? `, con ${one.with}` : ''}</span>
							{#if one.step !== 'preparando'}<span class="step">{crm.stepOf(one)}</span>{/if}
						</button>
					{/snippet}
				</Week>
			{:else if listed.length && which === 'curso' && crm.trade.view === 'pasos' && width >= 832}
				<!-- Lo que hay que entregar, según por dónde va. -->
				<div class="board">
					{#each ['nuevo', 'preparando', 'camino'] as Step[] as step (step)}
						{@const here = listed.filter((one) => one.step === step)}
						<section class="stage" aria-label={words.steps[step]}>
							<h2 class="part-title">{words.steps[step]} <span class="quiet figures">{here.length}</span></h2>
							<ul>
								{#each here.slice(0, shown) as one (one.id)}
									{@const who = crm.contact(one.contact)}
									{@const late = one.due !== undefined && daysTo(one.due) < 0}
									<li class="sheet">
										<button type="button" class={['card', { current: shell.sold === one.id }]} onclick={() => shell.show({ pedido: one.id })}>
											{#if one.items.some((item) => crm.product(item.product)?.photos.length)}<Stack items={one.items} />{:else}<Face who="cliente" of={who?.id} name={who?.name ?? ''} size={44} />{/if}
											<span class="what"><strong class="cut">{who?.company || who?.name}</strong><span class="quiet cut">{crm.titleOf(one)}</span></span>
											<span class="things">{holds(one)}</span>
											<span class={['quiet', { late }]}>{whenOf(one)}</span>
											<span class="sum"><strong class="figures">{brief(totalOf(one.items))}</strong> <span class={['quiet', { late: owed(one) }]}>{crm.payOf(one)}</span></span>
										</button>
									</li>
								{:else}<li class="empty quiet">Nada aquí</li>{/each}
							</ul>
						</section>
					{/each}
				</div>
			{:else if listed.length}
				<ul class="sheet list">
					{#each listed.slice(0, shown) as one (one.id)}
						{@const who = crm.contact(one.contact)}
						{@const late = going(one) && one.due !== undefined && daysTo(one.due) < 0}
						<li>
							<button type="button" class={{ current: shell.sold === one.id }} onclick={() => shell.show({ pedido: one.id })}>
								{#if one.items.some((item) => crm.product(item.product)?.photos.length)}<Stack items={one.items} />{:else}<Face who="cliente" of={who?.id} name={who?.name ?? ''} size={44} />{/if}
								<span class="what">
									<strong class="cut">{who?.company || who?.name}</strong>
									<span class="quiet cut">{holds(one)}</span>
								</span>
								<span class="state">
									<span>{crm.stepOf(one)}</span>
									{#if going(one) && one.due}<span class={['quiet', { late }]}>{whenOf(one)}</span>{/if}
								</span>
								<span class="much">
									<span class="figures">{money(totalOf(one.items))}</span>
									<span class={['quiet', { late: owed(one) }]}>{one.step === 'cancelado' || !one.items.length ? '' : crm.payOf(one)}</span>
								</span>
							</button>
						</li>
					{/each}
				</ul>
				{#if shown < listed.length}{#key shown}<div {@attach near(() => (shown += 40))}></div>{/key}{/if}
			{:else}
				<Blank small title={asked.trim() ? `Nada con «${asked.trim()}»` : kind.none}>{asked.trim() ? 'Prueba con el número o con el nombre del cliente.' : 'En «Todos» están los demás.'}</Blank>
			{/if}
		{:else}
			<Blank title="Aún no hay {words.many}">
				Aquí verás lo que tienes en curso y lo que falta por cobrar. Lo registras tú, o lo hacen tus bots desde el chat.
				{#snippet actions()}<Button look="primary" icon={Plus} label={words.fresh} onclick={() => (shell.order = {})} />{/snippet}
			</Blank>
		{/if}
	</div>
</div>

<style>
	.slot {
		display: grid;
		gap: 0.125rem;
		width: 100%;
		padding: 0.5rem 0.625rem;
		border-radius: var(--round-md);
		background-color: color-mix(in oklab, var(--color-ink) 5%, transparent);
		font-size: 0.8125rem;
		line-height: 1.1875rem;
		text-align: left;
		cursor: pointer;
		transition: background-color 180ms var(--ease-fluid);

		&:is(:hover, .current) {
			background-color: color-mix(in oklab, var(--color-ink) 10%, transparent);
		}
		&:focus-visible {
			outline: 2px solid var(--color-ink);
			outline-offset: 1px;
		}
		&.nuevo {
			background-color: transparent;
			outline: 1.5px dashed color-mix(in oklab, var(--color-ink) 35%, transparent);
			outline-offset: -1.5px;
		}
		&.entregado {
			opacity: 0.6;
		}
	}
	.whom {
		display: flex;
		align-items: center;
		gap: 0.375rem;
		min-width: 0;
		font-weight: 500;
	}
	.step {
		font-weight: 600;
	}
	.scroll {
		height: 100%;
		overflow-y: auto;
		overscroll-behavior: contain;
		container-type: inline-size;
	}
	.column {
		max-width: 76rem;
		margin-inline: auto;
		padding: 1rem 1.25rem 5rem;
	}
	header {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.75rem 1rem;
		margin-bottom: 1rem;
	}
	.names {
		margin-right: auto;
	}
	.find {
		flex: 0 1 17rem;
	}
	.kinds {
		display: flex;
		gap: 0.375rem;
		margin-bottom: 0.875rem;
	}
	.list {
		overflow: hidden;
	}
	.list li + li {
		border-top: 1px solid var(--color-line);
	}
	.board {
		display: grid;
		grid-template-columns: repeat(3, minmax(0, 1fr));
		align-items: stretch;
		gap: 1rem;
	}
	.stage {
		min-height: 24rem;
		padding: 0.75rem;
		border-radius: var(--radius);
		background-color: color-mix(in oklab, var(--color-ink) 4%, transparent);

		& h2 {
			padding: 0 0.25rem 0.625rem;
		}
		& ul {
			display: grid;
			gap: 0.625rem;
		}
	}
	.card {
		display: grid;
		grid-template-columns: 3rem minmax(0, 1fr);
		align-items: center;
		gap: 0.5rem 0.75rem;
		width: 100%;
		padding: 0.875rem;
		border-radius: var(--radius);
		font-size: 0.8125rem;
		line-height: 1.25rem;
		text-align: left;
		cursor: pointer;
		transition: background-color 180ms var(--ease-fluid);

		&:is(:hover, .current) {
			background-color: color-mix(in oklab, var(--color-ink) 4%, transparent);
		}
		&:focus-visible {
			outline: 2px solid var(--color-ink);
			outline-offset: 2px;
		}
		& > :nth-child(n + 3) {
			grid-column: 1 / -1;
		}
	}
	.things {
		font-size: 0.875rem;
	}
	.sum {
		display: flex;
		align-items: baseline;
		justify-content: space-between;
		padding-top: 0.5rem;
		border-top: 1px solid var(--color-line);
	}
	.empty {
		padding: 1.5rem 0.5rem;
		text-align: center;
	}
	.list button {
		display: grid;
		grid-template-columns: 3rem minmax(0, 1fr) 10rem 8.5rem;
		align-items: center;
		gap: 0.25rem 1rem;
		width: 100%;
		min-height: 4.25rem;
		padding: 0.625rem 1rem;
		font-size: 0.875rem;
		line-height: 1.375rem;
		text-align: left;
		cursor: pointer;
		outline-offset: -2px;
		transition: background-color 180ms var(--ease-fluid);

		&:is(:hover, .current) {
			background-color: color-mix(in oklab, var(--color-ink) 4%, transparent);
		}
		&:focus-visible {
			outline: 2px solid var(--color-ink);
		}
	}
	.what,
	.state,
	.much {
		display: grid;
		min-width: 0;
	}
	.much {
		text-align: right;
	}
	strong {
		font-size: 0.9375rem;
		font-weight: 600;
	}
	/* Estrecho: el nombre con su total, y debajo, qué es con cómo va. */
	@container (width < 46rem) {
		.find {
			order: 1;
			flex: 1 1 100%;
		}
		.list button {
			grid-template-columns: 3rem minmax(0, 1fr) auto;
		}
		.state {
			display: flex;
			flex-wrap: wrap;
			gap: 0 0.5rem;
			grid-row: 2;
			grid-column: 2 / -1;
			font-size: 0.8125rem;
		}
	}
	@media (width < 48rem) {
		.list button {
			font-size: 0.9375rem;
		}
		strong {
			font-size: 1rem;
		}
	}
</style>
