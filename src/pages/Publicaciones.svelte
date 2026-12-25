<script lang="ts">
	import { Button } from '@botzcore/ui';
	import Plus from '@lucide/svelte/icons/plus';
	import { crm } from '../crm/crm.svelte';
	import { brief, date, hour } from '../crm/said';
	import { areaOf, outletOf } from '../crm/types';
	import BusinessHead from '../ui/BusinessHead.svelte';
	import ChannelMark from '../ui/ChannelMark.svelte';
	import { shell } from '../ui/shell.svelte';
	import Thumb from '../ui/Thumb.svelte';
	import Week from '../ui/Week.svelte';

	// Lo que sale cada día de la semana, y lo que los bots proponen que salga.
	const bots = $derived(crm.data.bots.filter((one) => areaOf(one) === 'marketing'));

	const posts = $derived(
		[
			...(crm.data.posts ?? []).map((one) => ({ ...one, asked: '' })),
			...crm.data.proposals.flatMap((one) => (one.does === 'publicar' ? [{ ...one.post, id: one.id, by: one.bot, done: false, asked: one.id }] : []))
		].sort((a, b) => a.at - b.at)
	);
	/** Una publicación nueva en un día: a las diez, o dentro de una hora si las diez ya pasaron. */
	const on = (day: number) => (shell.post = { at: Math.max(day + 10 * 3_600_000, Date.now() + 3_600_000) });
	/** Las que ya salieron, con lo que trajeron: primero las que más. */
	const out = $derived(
		(crm.data.posts ?? [])
			.filter((one) => one.done)
			.map((one) => ({ ...one, got: crm.broughtByPost(one.id) }))
			.sort((a, b) => b.got.people.length - a.got.people.length || b.at - a.at)
	);
	const stopped = (id?: string) => !!id && crm.campaign(id)?.phase !== 'marcha';
</script>

<div class="scroll">
	<div class="column">
		<BusinessHead area="marketing" deed="publicar" {bots}><Button size="small" look="primary" icon={Plus} label="Nueva publicación" onclick={() => (shell.post = {})} /></BusinessHead>
		<Week within={(from, to) => posts.filter((one) => one.at >= from && one.at < to)} onadd={on} adds="Publicar algo">
			{#snippet item(post)}
				<button type="button" class={['post', { asked: post.asked, done: post.done }]} onclick={() => (shell.post = post.asked ? { proposal: post.asked } : { id: post.id })}>
					<span class="when"><ChannelMark channel={outletOf(post.outlet).mark} size={16} /><span class="figures">{hour(post.at)}</span></span>
					{#if post.photo}<span class="photo"><Thumb photo={post.photo} /></span>{/if}
					<span class="text">{post.text}</span>
					{#if post.asked}<span class="state">Por aprobar</span>{:else if post.done}<span class="state quiet">Publicada</span>{:else if stopped(post.campaign)}<span class="state quiet">Espera a su campaña</span>{/if}
				</button>
			{/snippet}
		</Week>
		{#if out.length}
			<section class="sheet out" aria-label="Lo que ya publicaste">
				<div class="row head"><h2 class="part-title">Lo que ya publicaste</h2><span class="end">Personas</span><span class="end">Ventas abiertas</span><span class="end">Vendido</span></div>
				<ul>
					{#each out as one (one.id)}
						<li>
							<button type="button" class="row" onclick={() => (shell.post = { id: one.id })}>
								<span class="shot"><Thumb photo={one.photo} /></span>
								<span class="name"><strong class="cut">{one.text}</strong><span class="quiet cut"><ChannelMark channel={outletOf(one.outlet).mark} size={14} /> {outletOf(one.outlet).label}, {date(one.at)}. {crm.campaign(one.campaign)?.name ?? 'Suelta'}</span></span>
								<span class="end got"><b class="figures">{one.got.people.length}</b><i>{one.got.people.length === 1 ? 'persona' : 'personas'}</i></span>
								<span class="end got"><b class="figures">{one.got.open.length}</b><i>{one.got.open.length === 1 ? 'venta abierta' : 'ventas abiertas'}</i></span>
								<span class="end got"><b class="figures">{brief(one.got.won)}</b><i>vendido</i></span>
							</button>
						</li>
					{/each}
				</ul>
			</section>
			<p class="quiet">Quien escribe desde Marketplace queda anotado en su publicación. En lo demás, puedes decirlo en la ficha del contacto, en «Llegó por».</p>
		{/if}
	</div>
</div>

<style>
	.scroll {
		height: 100%;
		overflow-y: auto;
		overscroll-behavior: contain;
		container-type: inline-size;
	}
	.column {
		--tall: 24rem;
		display: flex;
		flex-direction: column;
		max-width: 76rem;
		margin-inline: auto;
		padding: 1rem 1.25rem 4rem;
	}
	.column > .quiet {
		max-width: 46rem;
		margin-top: 0.75rem;
	}
	.out {
		margin-top: 1rem;
		overflow: hidden;

		& li {
			border-top: 1px solid var(--color-line);
		}
		& strong {
			font-size: 0.875rem;
			font-weight: 600;
		}
		& .shot {
			overflow: hidden;
			border-radius: var(--round-sm);
		}
		& .name {
			display: grid;
			min-width: 0;
			line-height: 1.3125rem;

			& :global(span[role='img']) {
				display: inline-grid;
				vertical-align: -0.125rem;
			}
		}
		& .end {
			text-align: right;
		}
		& b {
			font-weight: 600;
			white-space: nowrap;
		}
		& i {
			display: none;
			color: var(--color-muted);
			font-size: 0.75rem;
			font-style: normal;
			line-height: 1.125rem;
		}
	}
	.row {
		display: grid;
		grid-template-columns: 2.5rem minmax(0, 1fr) 5rem 7rem 7rem;
		align-items: center;
		gap: 0.25rem 1rem;
		width: 100%;
		min-height: 4rem;
		padding: 0.625rem 1.25rem;
		font-size: 0.875rem;
		line-height: 1.25rem;
		text-align: left;

		&.head {
			min-height: 3rem;
			color: var(--color-muted);
			font-size: 0.75rem;
			font-weight: 500;

			& h2 {
				grid-column: 1 / 3;
				color: var(--color-ink);
			}
		}
	}
	button.row {
		cursor: pointer;
		outline-offset: -2px;
		transition: background-color 180ms var(--ease-fluid);

		&:hover {
			background-color: color-mix(in oklab, var(--color-ink) 4%, transparent);
		}
		&:focus-visible {
			outline: 2px solid var(--color-ink);
		}
	}
	@container (width < 48rem) {
		.row {
			grid-template-columns: 2.5rem repeat(2, minmax(0, 1fr)) auto;
			gap: 0.625rem 0.75rem;
			padding: 0.875rem 1rem;

			&.head .end {
				display: none;
			}
			&.head h2 {
				grid-column: 1 / -1;
			}
			& .name {
				grid-column: 2 / -1;
			}
			& .got {
				display: grid;
				text-align: left;

				& i {
					display: block;
				}
				&:nth-child(3) {
					grid-column: 2;
				}
			}
		}
	}
	.post {
		display: grid;
		gap: 0.375rem;
		padding: 0.5rem;
		border-radius: var(--round-md);
		background-color: color-mix(in oklab, var(--color-ink) 5%, transparent);
		font-size: 0.8125rem;
		line-height: 1.125rem;
		text-align: left;
		cursor: pointer;
		transition: background-color 180ms var(--ease-fluid);

		&:hover {
			background-color: color-mix(in oklab, var(--color-ink) 9%, transparent);
		}
		&:focus-visible {
			outline: 2px solid var(--color-ink);
			outline-offset: 1px;
		}
		&.asked {
			background-color: transparent;
			outline: 1.5px dashed color-mix(in oklab, var(--accent) 65%, transparent);
			outline-offset: -1.5px;
		}
		& .photo {
			overflow: hidden;
			border-radius: var(--round-sm);
		}
	}
	.when {
		display: flex;
		align-items: center;
		gap: 0.375rem;
		font-size: 0.75rem;
		white-space: nowrap;
	}
	.text {
		display: -webkit-box;
		overflow: hidden;
		line-clamp: 3;
		-webkit-box-orient: vertical;
		-webkit-line-clamp: 3;
	}
	.state {
		font-size: 0.75rem;
	}
	.asked .state {
		color: var(--accent);
		font-weight: 600;
	}
	.done :is(.photo, .text) {
		opacity: 0.6;
	}
	@container (width < 56rem) {
		.post {
			grid-template-columns: 3.5rem minmax(0, 1fr);
			align-items: center;
			column-gap: 0.75rem;
			margin-bottom: 0.25rem;

			& > * {
				grid-column: 2;
			}
			& .photo {
				grid-row: 1 / span 3;
				grid-column: 1;
			}
			&:not(:has(.photo)) > * {
				grid-column: 1 / -1;
			}
		}
		.text {
			font-size: 0.875rem;
			line-clamp: 2;
			-webkit-line-clamp: 2;
		}
	}
</style>
