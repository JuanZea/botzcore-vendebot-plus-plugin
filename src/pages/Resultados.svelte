<script lang="ts">
	import { at as path } from '../shell/route.svelte';
	import { goto } from '$app/navigation';
	import { Button } from '@botzcore/ui';
	import ArrowDown from '@lucide/svelte/icons/arrow-down';
	import ArrowUp from '@lucide/svelte/icons/arrow-up';
	import Equal from '@lucide/svelte/icons/equal';
	import User from '@lucide/svelte/icons/user-round';
	import { crm } from '../crm/crm.svelte';
	import { backOf, buyersOf, monthOf, monthsOf, salesOf } from '../crm/results';
	import { brief, dayOf, plural } from '../crm/said';
	import { placeOf, spentOf, totalOf } from '../crm/types';
	import Face from '../ui/Face.svelte';
	import Panel from '../ui/Panel.svelte';
	import ResultsForm from '../ui/ResultsForm.svelte';
	import '../ui/rows.css';
	import SalesChart from '../ui/SalesChart.svelte';
	import { shell } from '../ui/shell.svelte';
	import Thumb from '../ui/Thumb.svelte';

	// Cómo va el negocio, contestado en palabras para quien lo lleva: si se vende más que el mes pasado, cuántos de los que preguntan
	// compran, cuánto deja cada uno, qué falta por entrar, qué se vende más y si los bots se pagan solos. Se pulsa un mes y todo es de él.
	const sales = $derived(salesOf(crm.data));
	const since = $derived(crm.data.results?.since ?? sales.at(-1)?.at ?? Date.now());
	const all = $derived(monthsOf(sales, since));
	let picked = $state<number>();
	const at = $derived(picked ?? all.months.at(-1)!.at);
	const it = $derived(monthOf(crm.data, sales, at));
	let asking = $state(false);
	let whole = $state(false);

	const month = new Intl.DateTimeFormat('es-CO', { month: 'long' });
	const cap = (text: string) => text.replace(/^./, (first) => first.toUpperCase());
	const named = $derived(month.format(it.at));
	const before = $derived(it.last ? month.format(it.last.at) : '');
	const upto = $derived(it.last && it.going ? `, hasta el ${new Date(it.last.until - 1).getDate()}` : '');

	/** Si se va mejor, igual o peor: menos de un cinco por ciento no es una diferencia. */
	const way = $derived(!it.last ? undefined : it.much > it.last.much * 1.05 ? 'up' : it.much < it.last.much * 0.95 ? 'down' : 'same');
	const verdict = $derived(
		!it.last ? (it.going ? `Esto llevas en ${named}` : `Esto vendiste en ${named}`)
		: it.going ? { up: `Vas mejor que en ${before}`, down: `Vas por debajo de ${before}`, same: `Vas igual que en ${before}` }[way!]
		: { up: `Vendiste más que en ${before}`, down: `Vendiste menos que en ${before}`, same: `Vendiste lo mismo que en ${before}` }[way!]
	);
	const gap = $derived(it.last ? Math.abs(it.much - it.last.much) : 0);

	const buyers = $derived(buyersOf(crm.data, sales));
	/** De cada diez. Con cuatro gatos no dice nada. */
	const often = $derived(buyers.asked >= 5 ? Math.round((buyers.bought / buyers.asked) * 10) : undefined);
	const each = $derived(it.sales.length ? it.much / it.sales.length : 0);
	const eachBefore = $derived(it.last?.many ? it.last.much / it.last.many : 0);
	const owed = $derived(crm.orders.filter(crm.owes));
	const debt = $derived(owed.reduce((sum, one) => sum + totalOf(one.items), 0));
	const closing = $derived(crm.data.deals.filter((one) => one.stage === 'propuesta' || one.stage === 'negociacion'));
	const hoped = $derived(closing.reduce((sum, one) => sum + one.amount, 0));
	const back = $derived(backOf(sales));

	/** Lo que cuestan los bots al mes, y cuánto se vende de más que antes de tenerlos. */
	const cost = $derived(crm.data.results?.cost ?? 0);
	const old = $derived(crm.data.results?.before);
	const more = $derived(old && all.span >= 1 ? all.usual - old : undefined);
	const ads = $derived((crm.data.campaigns ?? []).reduce((sum, one) => sum + spentOf(one, crm.data.ads), 0));
</script>

<div class="scroll">
	<div class="column">
		<h1 class="page-title">Resultados</h1>

		{#if !sales.length}
			<section class="sheet none">
				<h2 class="part-title">Aquí verás cómo va tu negocio</h2>
				<p class="quiet">En cuanto registres tu primera venta sabrás cuánto llevas este mes, si vas mejor que el pasado y qué te falta por cobrar.</p>
				<Button label={crm.trade.funnel ? 'Ver el embudo' : crm.trade.order.fresh} look="primary" onclick={() => (crm.trade.funnel ? void goto('/embudo') : (shell.order = {}))} />
			</section>
		{:else}
			<section class="sheet main" aria-label="Cuánto vendes">
				<div class="answer">
					<p class="verdict">
						{#if way}<span class={['sign', way]}>{#if way === 'up'}<ArrowUp size={22} strokeWidth={2.5} />{:else if way === 'down'}<ArrowDown size={22} strokeWidth={2.5} />{:else}<Equal size={22} strokeWidth={2.5} />{/if}</span>{/if}
						<span>{verdict}</span>
					</p>
					<strong class="hero">{brief(it.much)}</strong>
					<p class="quiet">vendidos en {named}{it.going ? ', hasta hoy' : ''}. Falta descontar tus gastos.</p>
					{#if it.last}
						{@const top = Math.max(it.much, it.last.much, 1)}
						<dl class="versus">
							<div class="now"><dt>{cap(named)}{it.going ? ', hasta hoy' : ''}</dt><dd><i style:width="{(it.much / top) * 100}%"></i><span class="figures">{brief(it.much)}</span></dd></div>
							<div><dt>{cap(before)}{upto}</dt><dd><i style:width="{(it.last.much / top) * 100}%"></i><span class="figures">{it.last.much ? brief(it.last.much) : 'Nada aún'}</span></dd></div>
						</dl>
						{#if way !== 'same'}<p>Son <strong>{brief(gap)}</strong> {it.much > it.last.much ? 'más' : 'menos'}{it.going ? ' que a estas alturas del mes pasado' : ''}.</p>{/if}
					{:else}
						<p class="quiet">Cuando completes un mes entero, aquí verás si vas mejor o peor que el anterior.</p>
					{/if}
				</div>
				<div class="months">
					<h2 class="part-title">Mes a mes</h2>
					<SalesChart months={all.months} before={old} picked={it.at} onpick={(to) => ((picked = to), (whole = false))} />
				</div>
			</section>

			<div class="keys">
				<section class="sheet">
					<h2>De cada 10 que preguntan, compran</h2>
					{#if often === undefined}
						<strong>Aún es pronto</strong>
						<p class="quiet">Se sabrá cuando te hayan preguntado al menos cinco personas.</p>
					{:else}
						<div class="ten"><strong class="figures">{often}</strong><span aria-hidden="true">{#each { length: 10 } as _, nth (nth)}<User size={17} strokeWidth={nth < often ? 2.25 : 1.5} class={nth < often ? 'yes' : 'no'} fill={nth < often ? 'currentColor' : 'none'} />{/each}</span></div>
						<p class="quiet">{plural(buyers.asked, 'persona preguntó', 'personas preguntaron')} en tres meses y {buyers.bought === 1 ? 'compró 1' : `compraron ${buyers.bought}`}.</p>
					{/if}
				</section>
				<section class="sheet">
					<h2>Cada cliente te compra por</h2>
					<strong class="figures">{it.sales.length ? brief(each) : 'Sin ventas'}</strong>
					<p class="quiet">{it.sales.length ? `En promedio, en ${plural(it.sales.length, 'venta', 'ventas')} de ${named}.` : `En ${named} aún no hay ninguna.`}{eachBefore && it.sales.length ? ` En ${before}, ${brief(eachBefore)}.` : ''}</p>
				</section>
				<section class="sheet">
					<h2>Te deben</h2>
					<strong class={['figures', { late: debt }]}>{debt ? brief(debt) : 'Nada'}</strong>
					<p class="quiet">{debt ? `Ya vendido y sin pagar, de ${plural(new Set(owed.map((one) => one.contact)).size, 'cliente', 'clientes')}.` : 'Todo lo vendido está pagado.'}</p>
					{#if debt}<a class="lead-to" href={path(`/pedidos?ver=cobrar`)}>Ver quién te debe</a>{/if}
				</section>
				{#if crm.trade.funnel}
					<section class="sheet">
						<h2>A punto de cerrar</h2>
						<strong class="figures">{hoped ? brief(hoped) : 'Nada'}</strong>
						<p class="quiet">{hoped ? `${plural(closing.length, 'cliente ya tiene', 'clientes ya tienen')} tu propuesta y no ${closing.length === 1 ? 'ha' : 'han'} dicho que no.` : 'Nadie tiene una propuesta tuya ahora.'}</p>
						{#if hoped}<a class="lead-to" href={path(`/embudo`)}>Ver esas ventas</a>{/if}
					</section>
				{:else}
					<section class="sheet">
						<h2>Clientes que vuelven</h2>
						<strong class="figures">{back.back} de {back.all}</strong>
						<p class="quiet">{back.back ? 'Te han comprado más de una vez.' : 'Todavía nadie ha repetido.'}</p>
						<a class="lead-to" href={path(`/contactos`)}>Ver tus clientes</a>
					</section>
				{/if}
			</div>

			<div class="halves">
				<section class="sheet worth">
					<h2 class="part-title">¿Te sirven tus bots?</h2>
					<p class="say">
						{#if it.bots.much}En {named} atendieron ventas por <strong>{brief(it.bots.much)}</strong>{cost ? '' : '.'}{#if cost}{' '}y pagas <strong>{brief(cost)}</strong> al mes por ellos.{/if}{:else}En {named} no han atendido ninguna venta todavía.{/if}
					</p>
					<ul>
						{#if it.bots.nights}<li><strong class="figures">{it.bots.nights}</strong><span>{it.bots.nights === 1 ? 'venta empezó' : 'ventas empezaron'} con el negocio cerrado, y contestó un bot.</span></li>{/if}
						{#if it.bots.again}<li><strong class="figures">{it.bots.again}</strong><span>{it.bots.again === 1 ? 'cliente se había callado' : 'clientes se habían callado'}, un bot le{it.bots.again === 1 ? '' : 's'} volvió a escribir y compr{it.bots.again === 1 ? 'ó' : 'aron'}.</span></li>{/if}
						{#if more !== undefined}<li><strong class="figures">{more < 0 ? '−' : '+'}{brief(Math.abs(more))}</strong><span>al mes frente a lo que vendías antes de tenerlos{ads ? `. En anuncios has puesto ${brief(ads)} en total` : ''}.</span></li>{/if}
					</ul>
					<p class="quiet foot">
						{#if old === undefined}Dinos cuánto vendías antes y sabrás cuánto te han hecho crecer.{:else if more === undefined}La comparación con antes sale cuando completes un mes.{:else}También cuentan la temporada y lo que haces tú.{/if}
						<button type="button" class="lead-to" onclick={() => (asking = true)}>{old === undefined ? 'Decir cuánto vendía' : 'Cambiar estos datos'}</button>
					</p>
				</section>

				<Panel name="Lo que más vendiste en {named}" silent many={it.top.length} none={it.sales.length ? 'Estas ventas no dicen qué llevaban. Regístralas con lo que se vendió y aquí saldrá.' : 'Nada todavía.'} more={{ href: '/negocio/catalogo', label: `Ver ${crm.trade.catalog.title.toLowerCase()}` }}>
					<ol class="rows best">
						{#each it.top.slice(0, 4) as one (one.name)}
							<li><div>
								{#if crm.pictured}<span class="shot"><Thumb product={crm.product(one.product)} /></span>{/if}
								<span class="what"><strong class="cut">{one.name}</strong><i aria-hidden="true" style:width="{(one.much / it.top[0].much) * 100}%"></i></span>
								<span class="sum figures"><strong>{brief(one.much)}</strong><span class="quiet">{crm.trade.stock ? plural(one.many, 'unidad', 'unidades') : plural(one.many, 'vez', 'veces')}</span></span>
							</div></li>
						{/each}
					</ol>
				</Panel>
			</div>

			<div class="halves all">
			<Panel name="Las ventas de {named}" many={it.sales.length} none="Ninguna venta ese mes.">
				<ul class="rows sales">
					{#each whole ? it.sales : it.sales.slice(0, 5) as one (one.id)}
						{@const who = crm.contact(one.contact)}
						<li>
							<button type="button" onclick={() => shell.show(one.order ? { pedido: one.order } : { venta: one.deal! })}>
								<Face who="cliente" of={who?.id} name={who?.name ?? ''} size={34} />
								<span class="what"><strong class="cut">{placeOf(who)}</strong><span class="quiet cut">{one.by === 'yo' ? 'La atendiste tú' : `La atendió ${crm.nameOf(one.by)}`}</span></span>
								<span class="sum figures"><strong>{brief(one.amount)}</strong><span class="quiet">{dayOf(one.at)}</span></span>
							</button>
						</li>
					{/each}
				</ul>
				{#if it.sales.length > 5}<button type="button" class="lead-to quiet rest" onclick={() => (whole = !whole)}>{whole ? 'Ver menos' : `Ver las ${it.sales.length}`}</button>{/if}
			</Panel>
			</div>
		{/if}
	</div>
</div>

<ResultsForm bind:open={asking} />

<style>
	.scroll {
		height: 100%;
		overflow-y: auto;
		overscroll-behavior: contain;
		container-type: inline-size;
	}
	.column {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: 1rem;
		max-width: 76rem;
		margin-inline: auto;
		padding: 1rem 1.25rem 4rem;
	}
	.none {
		display: grid;
		justify-items: center;
		gap: 0.5rem;
		padding: 3.5rem 1.5rem;
		text-align: center;

		& p {
			max-width: 30rem;
			margin-bottom: 0.75rem;
			text-wrap: balance;
		}
	}
	.main {
		display: grid;
		gap: 2rem 3rem;
		padding: 1.75rem;
	}
	.answer {
		display: flex;
		flex-direction: column;
		font-size: 1rem;
		line-height: 1.5rem;
	}
	.verdict {
		display: flex;
		align-items: center;
		gap: 0.75rem;
		font-size: 1.25rem;
		font-weight: 600;
		line-height: 1.625rem;
		text-wrap: balance;
	}
	.sign {
		display: grid;
		flex: none;
		place-items: center;
		width: 2.25rem;
		height: 2.25rem;
		border-radius: 50%;
		background-color: color-mix(in oklab, var(--color-ink) 12%, transparent);

		&.up {
			background-color: #247044;
			color: #fff;
		}
		&.down {
			background-color: #b8382c;
			color: #fff;
		}
	}
	.hero {
		margin-top: 1rem;
		font-size: clamp(3rem, 7cqi, 4.25rem);
		font-weight: 600;
		letter-spacing: -0.035em;
		line-height: 1.05;
	}
	.answer .quiet {
		font-size: 0.9375rem;
	}
	.versus {
		display: grid;
		gap: 0.875rem;
		margin-block: 1.5rem 0.875rem;

		& dt {
			margin-bottom: 0.25rem;
			font-size: 0.875rem;
			line-height: 1.25rem;
		}
		& dd {
			display: flex;
			align-items: center;
			gap: 0.625rem;
			padding-right: 5rem;
			font-weight: 600;
		}
		& i {
			flex: none;
			min-width: 3px;
			height: 1.25rem;
			border-radius: 0 4px 4px 0;
			background-color: color-mix(in oklab, light-dark(#247044, #3fa06f) 45%, var(--color-card));
			transition: width 420ms var(--ease-fluid);
		}
		& .now i {
			background-color: light-dark(#247044, #3fa06f);
		}
		& span {
			white-space: nowrap;
		}
	}
	.months {
		display: flex;
		flex-direction: column;
		min-width: 0;
	}
	.keys {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(15rem, 1fr));
		gap: 1rem;

		& section {
			display: flex;
			flex-direction: column;
			padding: 1.25rem;
		}
		& h2 {
			font-size: 0.9375rem;
			font-weight: 500;
			line-height: 1.3125rem;
		}
		& strong {
			margin-block: 0.375rem 0.25rem;
			font-size: 1.875rem;
			font-weight: 600;
			letter-spacing: -0.025em;
			line-height: 2.375rem;
		}
		& p {
			font-size: 0.875rem;
			line-height: 1.3125rem;
			text-wrap: pretty;
		}
		& a {
			align-self: flex-start;
			margin-top: auto;
			padding-top: 0.75rem;
		}
	}
	.ten {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0 0.75rem;

		& span {
			display: flex;
			gap: 1px;
		}
		& :global(.yes) {
			color: light-dark(#247044, #3fa06f);
		}
		& :global(.no) {
			opacity: 0.4;
		}
	}
	.worth {
		display: flex;
		flex-direction: column;
		padding: 1rem 1.25rem;

		& .say {
			margin-top: 0.75rem;
			font-size: 1.125rem;
			line-height: 1.625rem;
			text-wrap: pretty;
		}
		& ul {
			margin-block: 0.75rem 1rem;
		}
		& li {
			display: grid;
			grid-template-columns: 5.5rem minmax(0, 1fr);
			align-items: center;
			gap: 0.75rem;
			padding-block: 0.625rem;
			border-top: 1px solid var(--color-line);
			font-size: 0.875rem;
			line-height: 1.3125rem;

			& strong {
				font-size: 1.125rem;
			}
		}
		& strong {
			font-weight: 600;
		}
		& .foot {
			margin-top: auto;
		}
		& .foot button {
			margin-left: 0.25rem;
		}
	}
	.best {
		& li > div {
			display: flex;
			align-items: center;
			gap: 0.875rem;
			padding: 0.625rem 1rem;
		}
		& .shot {
			flex: none;
			width: 2.75rem;
			overflow: hidden;
			border-radius: var(--round-sm);
		}
		& .what {
			display: grid;
			flex: 1;
			gap: 0.375rem;
			min-width: 0;
		}
		& i {
			height: 0.5rem;
			border-radius: 0 4px 4px 0;
			background-color: light-dark(#247044, #3fa06f);
		}
	}
	.sum {
		display: grid;
		flex: none;
		justify-items: end;
		line-height: 1.3125rem;
		white-space: nowrap;
	}
	.all {
		grid-template-columns: minmax(0, 1fr) !important;
	}
	.rest {
		align-self: flex-start;
		margin: 0 1rem 1rem;
	}
	@container (width >= 56rem) {
		.main {
			grid-template-columns: minmax(0, 1fr) minmax(0, 1.15fr);
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.versus i {
			transition: none;
		}
	}
	@media (width < 48rem) {
		.main {
			padding: 1.25rem 1rem;
		}
	}
</style>
