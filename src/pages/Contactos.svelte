<script lang="ts">
	import { ago, Blank, Button, SearchField } from '@botzcore/ui';
	import ArrowDown from '@lucide/svelte/icons/arrow-down';
	import ArrowUp from '@lucide/svelte/icons/arrow-up';
	import Plus from '@lucide/svelte/icons/plus';
	import { crm } from '../crm/crm.svelte';
	import { brief } from '../crm/said';
	import { isOpen } from '../crm/types';
	import Face from '../ui/Face.svelte';
	import { firstPage, near } from '../ui/near';
	import { plain } from '../ui/plain';
	import { shell } from '../ui/shell.svelte';

	type By = 'name' | 'open' | 'last';
	let asked = $state('');
	let by = $state<By>('last');
	let up = $state(false);

	// Ni los importes ni el orden cambian al escribir en el buscador.
	const ordered = $derived(
		crm.people
			.map((contact) => {
				const deals = crm.dealsOf(contact.id);
				const text = plain(`${contact.name} ${contact.company} ${contact.phone} ${contact.email} ${contact.channel}`);
				return { contact, text, open: deals.filter(isOpen).reduce((sum, one) => sum + one.amount, 0), last: crm.lastOf(contact) };
			})
			.sort((a, b) => (by === 'name' ? a.contact.name.localeCompare(b.contact.name, 'es') : a[by] - b[by]) * (up ? 1 : -1))
	);
	const rows = $derived.by(() => {
		const words = plain(asked).split(/\s+/).filter(Boolean);
		return words.length ? ordered.filter(({ text }) => words.every((word) => text.includes(word))) : ordered;
	});

	/** Cuántos se pintan: los demás, al ir llegando a ellos. */
	let shown = $state(firstPage(52));

	function sort(to: By) {
		if (by === to) up = !up;
		else ((by = to), (up = to === 'name'));
	}
	const order = (one: By) => (by === one ? (up ? 'ascending' : 'descending') : 'none');
</script>

{#snippet head(one: By, name: string)}
	<button type="button" onclick={() => sort(one)}>{name}<span class:off={by !== one}>{#if by === one && up}<ArrowUp size={12} />{:else}<ArrowDown size={12} />{/if}</span></button>
{/snippet}

<div class="scroll">
	<div class="column">
		<header>
			<h1 class="page-title">Contactos</h1>
			<div class="find"><SearchField bind:value={asked} label="Buscar contactos" placeholder="Nombre, empresa o teléfono" /></div>
			<span class="by-top"><Button look="primary" size="small" icon={Plus} label="Nueva venta" onclick={() => (shell.form = {})} /></span>
		</header>

		{#if rows.length}
			<div class="sheet list"><table>
				<thead>
					<tr>
						<th aria-sort={order('name')}>{@render head('name', 'Nombre')}</th>
						<th class="by">Escribe por</th>
						<th class="phone">Teléfono</th>
						<th class="end" aria-sort={order('open')}>{@render head('open', 'En juego')}</th>
						<th class="end last" aria-sort={order('last')}>{@render head('last', 'Último movimiento')}</th>
					</tr>
				</thead>
				<tbody>
					{#each rows.slice(0, shown) as { contact, open, last } (contact.id)}
						<tr class:current={shell.contact === contact.id}>
							<td>
								<div class="who">
									<Face who="cliente" of={contact.id} name={contact.name} size={32} />
									<div class="named">
										<button type="button" class="cut" onclick={() => shell.show({ contacto: contact.id })}>{contact.name}</button>
										<span class="quiet cut">{contact.company}</span>
									</div>
								</div>
							</td>
							<td class="by">{contact.channel}</td>
							<td class="phone figures">{contact.phone}</td>
							<td class="end figures" class:nothing={!open}>{open ? brief(open) : 'Nada'}</td>
							<td class="end last quiet">{ago(last, Date.now())}</td>
						</tr>
					{/each}
				</tbody>
			</table></div>
			{#if shown < rows.length}{#key shown}<div {@attach near(() => (shown += 24), 400)}></div>{/key}{/if}
		{:else}
			<Blank small title={asked.trim() ? `Nadie con «${asked.trim()}»` : 'Aún no hay contactos'}>
				{asked.trim() ? 'Prueba con la empresa o con menos letras.' : 'Aparecen aquí al crear una venta.'}
			</Blank>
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
		max-width: 76rem;
		margin-inline: auto;
		padding: 1rem 1.25rem 5rem;
	}
	header {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.5rem 1rem;
		margin-bottom: 0.75rem;
	}
	.find {
		flex: 1 1 12rem;
		max-width: 20rem;
		margin-left: auto;
	}
	.list {
		overflow: hidden;
		padding-inline: 0.5rem;
	}
	table {
		width: 100%;
		border-collapse: separate;
		border-spacing: 0;
		font-size: 0.875rem;
		table-layout: fixed;
	}
	th {
		height: 2.25rem;
		padding-inline: 0.5rem;
		color: var(--color-muted);
		font-size: 0.75rem;
		font-weight: 500;
		text-align: left;
		white-space: nowrap;

		& button {
			display: inline-flex;
			align-items: center;
			gap: 0.25rem;
			border-radius: var(--round-xs);
			cursor: pointer;

			&:hover {
				color: var(--color-ink);
			}
			&:focus-visible {
				outline: 2px solid var(--color-ink);
				outline-offset: 2px;
			}
		}
		& .off {
			opacity: 0;
		}
		& button:hover .off {
			opacity: 0.5;
		}
	}
	th:first-child {
		width: 38%;
	}
	td {
		height: 3.25rem;
		padding-inline: 0.5rem;
		border-top: 1px solid var(--color-line);
		transition: background-color 180ms var(--ease-fluid);
	}
	.end {
		text-align: right;
	}
	/* Su flecha va delante, para que el nombre acabe donde las cifras. */
	.end button {
		flex-direction: row-reverse;
	}
	.nothing {
		color: var(--color-muted);
	}
	tbody tr {
		position: relative;
		cursor: pointer;

		&:hover td {
			background-color: color-mix(in oklab, var(--color-ink) 4%, transparent);
		}
		&.current td {
			background-color: var(--color-line);
		}
	}
	.who {
		display: flex;
		align-items: center;
		gap: 0.75rem;
		min-width: 0;
	}
	.named {
		display: grid;
		min-width: 0;

		& button {
			font-weight: 500;
			text-align: left;
			cursor: pointer;
			outline: none;

			/* La fila entera abre la ficha. */
			&::after {
				content: '';
				position: absolute;
				inset: 0;
			}
			&:focus-visible::after {
				border-radius: var(--round-sm);
				outline: 2px solid var(--color-ink);
				outline-offset: -2px;
			}
		}
	}
	@container (width < 52rem) {
		.phone {
			display: none;
		}
	}
	@container (width < 40rem) {
		header {
			justify-content: space-between;
		}
		.find {
			order: 1;
			flex-basis: 100%;
			max-width: none;
		}
		.by,
		.last {
			display: none;
		}
		th:first-child {
			width: 68%;
		}
	}
	@media (width < 48rem) {
		td {
			height: 4.25rem;
		}
		table {
			font-size: 1rem;
		}
	}
</style>
