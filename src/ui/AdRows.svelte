<script lang="ts">
	import { crm } from '../crm/crm.svelte';
	import { brief, money } from '../crm/said';
	import type { Ad } from '../crm/types';
	import ChannelMark from './ChannelMark.svelte';
	import Thumb from './Thumb.svelte';

	// Los anuncios pagados, uno por renglón: si está encendido, lo que gasta y lo que trajo de verdad, que es quién escribió y qué
	// compró. Se enciende, se pausa y se le cambia el gasto aquí mismo.
	let { ads, sites = true }: { ads: Ad[]; /** Si se dice en qué sitio está cada uno. */ sites?: boolean } = $props();
	const many = new Intl.NumberFormat('es-CO');
	function spend(ad: Ad, field: HTMLInputElement) {
		const daily = Number(field.value.replace(/\D/g, ''));
		if (daily && daily !== ad.daily) crm.tune(ad.id, { daily });
		field.value = money(ad.daily);
	}
</script>

<div class="box">
	<div class="row head" aria-hidden="true"><span></span><span>Anuncio</span><span class="end">Lo vieron</span><span class="end">Escribieron</span><span class="end">Costó cada uno</span><span class="end">Vendido</span><span class="end">Gastado</span><span class="end">Al día</span><span></span></div>
	<ul>
		{#each ads as ad (ad.id)}
			{@const got = crm.broughtByAd(ad.id)}
			{@const live = crm.adAccount(ad.site)?.inside}
			<li class={['row', { off: !ad.on }]}>
				<span class="photo"><span class="shot"><Thumb photo={ad.photo} /></span>{#if sites}<span class="from"><ChannelMark channel={ad.site} size={18} /></span>{/if}</span>
				<span class="name"><strong>{ad.name}</strong><span class="quiet">{crm.campaign(ad.campaign)?.name ?? 'Sin campaña'}{ad.on ? '' : ', en pausa'}</span></span>
				<span class="end got"><b class="figures">{many.format(ad.seen)}</b><i>lo vieron</i></span>
				<span class="end got"><b class="figures">{got.people.length}</b><i>{got.people.length === 1 ? 'escribió' : 'escribieron'}</i></span>
				<span class="end got"><b class={['figures', { late: !got.people.length && ad.spent }]}>{got.people.length ? brief(Math.round(ad.spent / got.people.length)) : 'Nadie aún'}</b><i>por persona</i></span>
				<span class="end got"><b class="figures">{brief(got.won)}</b><i>vendido</i></span>
				<span class="end got"><b class="figures">{brief(ad.spent)}</b><i>gastado</i></span>
				<span class="daily"><input class="settings-input figures" inputmode="numeric" value={money(ad.daily)} disabled={!live} aria-label="Lo que gasta al día «{ad.name}»" onfocus={(event) => (event.currentTarget.value = String(ad.daily))} onblur={(event) => spend(ad, event.currentTarget)} onkeydown={(event) => event.key === 'Enter' && event.currentTarget.blur()} /><i>al día</i></span>
				<label class="switch" title={live ? (ad.on ? 'Pausar' : 'Encender') : `Abre primero la sesión de ${ad.site}`}><input type="checkbox" role="switch" checked={ad.on} disabled={!live} aria-label="«{ad.name}» encendido" onchange={(event) => crm.tune(ad.id, { on: event.currentTarget.checked })} /><span></span></label>
			</li>
		{/each}
	</ul>
</div>

<style>
	.box {
		container: anuncios / inline-size;
	}
	.row {
		display: grid;
		grid-template-columns: 3rem minmax(0, 1fr) 5rem 5.5rem 7rem 5.5rem 5.5rem 6.5rem 2.75rem;
		align-items: center;
		gap: 0.25rem 1rem;
		min-height: 4.75rem;
		padding: 0.75rem 1.25rem;
		font-size: 0.875rem;
		line-height: 1.25rem;

		&.head {
			min-height: 2.5rem;
			padding-block: 0.25rem;
			color: var(--color-muted);
			font-size: 0.75rem;
			font-weight: 500;
		}
	}
	li {
		border-top: 1px solid var(--color-line);
	}
	.end {
		text-align: right;
	}
	.photo {
		position: relative;
		transition: opacity 180ms var(--ease-fluid);
	}
	.shot {
		display: block;
		overflow: hidden;
		border-radius: var(--round-md);
	}
	.from {
		position: absolute;
		right: -4px;
		bottom: -4px;
		border: 2px solid var(--color-card);
		border-radius: 50%;
	}
	.name {
		display: grid;
		min-width: 0;
		line-height: 1.375rem;
	}
	strong {
		font-size: 0.9375rem;
		font-weight: 600;
	}
	.off .shot {
		opacity: 0.5;
	}
	.got {
		& b {
			font-weight: 600;
			white-space: nowrap;
		}
	}
	i {
		display: none;
		color: var(--color-muted);
		font-size: 0.75rem;
		font-style: normal;
		line-height: 1.125rem;
	}
	.daily input {
		width: 100%;
		height: 2.125rem;
		padding-inline: 0.625rem;
		text-align: right;
	}
	/* El interruptor, a mano: el de la librería va siempre con su renglón. */
	.switch {
		position: relative;
		display: grid;
		place-items: center;
		justify-self: end;
		cursor: pointer;

		& input {
			position: absolute;
			inset: -0.625rem;
			opacity: 0;
			cursor: inherit;
		}
		& span {
			position: relative;
			width: 2.5rem;
			height: 1.5rem;
			border-radius: 999px;
			background-color: color-mix(in oklab, var(--color-ink) 22%, transparent);
			transition: background-color 200ms var(--ease-fluid);

			&::after {
				content: '';
				position: absolute;
				top: 0.1875rem;
				left: 0.1875rem;
				width: 1.125rem;
				height: 1.125rem;
				border-radius: 50%;
				background-color: #fff;
				box-shadow: 0 1px 2px rgb(0 0 0 / 0.3);
				transition: translate 200ms var(--ease-fluid);
			}
		}
		& input:checked + span {
			background-color: light-dark(#247044, #3fa06f);

			&::after {
				translate: 1rem 0;
			}
		}
		& input:focus-visible + span {
			outline: 2px solid var(--color-ink);
			outline-offset: 2px;
		}
		&:has(:disabled) {
			opacity: 0.5;
			cursor: not-allowed;
		}
	}
	/* Donde no cabe la tabla: quién es y su interruptor, y debajo sus cifras de tres en tres. */
	@container anuncios (width < 58rem) {
		.row {
			grid-template-columns: 3rem repeat(3, minmax(0, 1fr)) 2.75rem;
			gap: 0.75rem;
			padding: 1rem;

			&.head {
				display: none;
			}
		}
		li:first-child {
			border-top: 0;
		}
		.name {
			grid-column: 2 / 5;
		}
		.switch {
			grid-area: 1 / 5;
		}
		.got,
		.daily {
			display: grid;
			grid-column: span 1;
			text-align: left;

			& i {
				display: block;
			}
		}
		/* Tres columnas parejas, que no siguen las de arriba. */
		.row:not(.head) {
			grid-template-columns: 3rem minmax(0, 1fr) minmax(0, 2fr) minmax(0, 2fr) 2.75rem;
		}
		.got:nth-child(3n) {
			grid-column: 1 / 3;
		}
		.got:nth-child(3n + 2),
		.daily {
			grid-column: 4 / 6;
		}
		.daily input {
			text-align: left;
		}
	}
</style>
