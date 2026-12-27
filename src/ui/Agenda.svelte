<script lang="ts">
	import { at as way } from '../shell/route.svelte';
	import { goto } from '$app/navigation';
	import { Button, Select } from '@botzcore/ui';
	import { eased } from '@botzcore/ui/look';
	import CalendarArrowUp from '@lucide/svelte/icons/calendar-arrow-up';
	import CalendarCheck from '@lucide/svelte/icons/calendar-check';
	import CalendarDays from '@lucide/svelte/icons/calendar-days';
	import EllipsisVertical from '@lucide/svelte/icons/ellipsis-vertical';
	import MessageCircle from '@lucide/svelte/icons/message-circle';
	import Plus from '@lucide/svelte/icons/plus';
	import Flame from '@lucide/svelte/icons/flame';
	import Trash2 from '@lucide/svelte/icons/trash-2';
	import { slide } from 'svelte/transition';
	import { crm } from '../crm/crm.svelte';
	import { daysTo, due } from '../crm/said';
	import { isOpen, placeOf, type Task } from '../crm/types';
	import MoodFace from './MoodFace.svelte';
	import Progress from './Progress.svelte';
	import Tick from './Tick.svelte';
	import type { Option } from './option';
	import Options from './Options.svelte';
	import { shell } from './shell.svelte';

	// Tus tareas, lo primero de Hoy: una sola lista que se lee de arriba abajo, con lo más urgente primero, y después lo de hoy y lo que
	// viene. Cada tarea es un renglón: qué hay que hacer, de quién es y por qué corre prisa, su cara, para cuándo, y su chat a mano.
	// Los grupos sin nada no salen. La que se hace se queda unos segundos, por si fue sin querer, y se va.
	const fits = 5;
	let leaving = $state<string[]>([]);
	const listed = $derived(crm.data.tasks.filter((one) => !one.done || leaving.includes(one.id)).sort((a, b) => crm.rushOf(b) - crm.rushOf(a) || a.due - b.due));
	const did = $derived(crm.data.tasks.filter((one) => one.done && one.doneAt && daysTo(one.doneAt) === 0).sort((a, b) => b.doneAt! - a.doneAt!));
	const stay = (id: string) => (leaving = leaving.filter((one) => one !== id));
	function finish(task: Task, done: boolean) {
		stay(task.id);
		if (done) leaving.push(task.id);
		crm.finish(task.id, done);
	}
	const left = (tasks: Task[]) => tasks.filter((one) => !one.done).length;
	const groups = $derived([
		{ id: 'past', name: 'Lo más urgente', tasks: listed.filter(crm.presses) },
		{ id: 'today', name: 'Hoy', tasks: listed.filter((one) => !crm.presses(one) && daysTo(one.due) === 0) },
		{ id: 'next', name: 'Próximas', tasks: listed.filter((one) => !crm.presses(one) && daysTo(one.due) > 0) }
	].filter((one) => one.tasks.length));
	/** Desde cuándo merece la pena decir qué le pasa al cliente: que esté contento no cambia nada. */
	const uneasy = 45;
	let whole = $state<string[]>([]);

	const at = (days: number) => new Date(new Date().setDate(new Date().getDate() + days)).setHours(17, 0, 0, 0);
	const iso = (day: Date) => `${day.getFullYear()}-${String(day.getMonth() + 1).padStart(2, '0')}-${String(day.getDate()).padStart(2, '0')}`;
	/** Cuando la tarea no es de ninguna venta. */
	const alone = '-';
	let text = $state('');
	let day = $state(iso(new Date()));
	let deal = $state(alone);
	const deals = $derived([{ value: alone, label: 'Sin venta' }, ...crm.data.deals.filter(isOpen).map((one) => ({ value: one.id, label: `${placeOf(crm.contact(one.contact))}: ${one.title}` }))]);

	function add(event: SubmitEvent) {
		event.preventDefault();
		if (!text.trim() || !day) return;
		crm.addTask(deal === alone ? '' : deal, text.trim(), new Date(`${day}T17:00`).getTime());
		text = '';
		deal = alone;
		day = iso(new Date());
	}

	const optionsOf = (task: Task): Option[][] => [
		crm.talks.some((one) => one.contact === crm.deal(task.deal)?.contact) ? [{ value: 'chat', label: 'Abrir su chat', icon: MessageCircle }] : [],
		[{ value: 'prisa', label: task.urgent ? 'Quitar de lo urgente' : 'Marcar como urgente', icon: Flame }],
		[
			...(daysTo(task.due) !== 0 ? [{ value: '0', label: 'Pasar a hoy', icon: CalendarCheck }] : []),
			...(daysTo(task.due) !== 1 ? [{ value: '1', label: 'Pasar a mañana', icon: CalendarArrowUp }] : []),
			{ value: '7', label: 'Pasar a dentro de una semana', icon: CalendarDays }
		],
		[{ value: 'fuera', label: 'Eliminar tarea', icon: Trash2, danger: true }]
	];
	const act = (task: Task, what: string) => (what === 'chat' ? void goto(`/conversaciones?con=${crm.deal(task.deal)!.contact}`) : what === 'prisa' ? crm.press(task.id) : what === 'fuera' ? crm.dropTask(task.id) : crm.delay(task.id, at(Number(what))));
</script>

<section class={['sheet', { bare: !groups.length && !did.length }]} aria-labelledby="tus-tareas">
	<header>
		<h2 class="part-title" id="tus-tareas">Tus tareas</h2>
		{#if did.length}<Progress done={did.length} all={did.length + crm.soon.length} />{/if}
	</header>
	<form onsubmit={add}>
		<label class="new"><Plus size={18} strokeWidth={2} /><input aria-label="Tarea nueva" placeholder="Añadir una tarea" maxlength={140} autocomplete="off" bind:value={text} /></label>
		{#if text.trim()}
			<div class="how" transition:slide={eased(200)}>
				<input class="settings-input" type="date" aria-label="Para cuándo" bind:value={day} />
				<span class="which"><Select bind:value={deal} options={deals} label="De qué venta es" /></span>
				<Button type="submit" look="primary" label="Añadir" />
			</div>
		{/if}
	</form>
	{#each groups as { id, name, tasks } (id)}
		<div class={['group', id]} transition:slide={eased(220)}>
			<h3>{name}{#if left(tasks)}<span class="figures">{left(tasks)}</span>{/if}</h3>
			<ul>
				{#each whole.includes(id) ? tasks : tasks.slice(0, fits) as task (task.id)}
					{@const from = crm.deal(task.deal)}
					{@const who = crm.contact(from?.contact)}
					{@const mood = crm.moodOf(who?.id)}
					<li transition:slide={eased(220)}>
						<div class="row">
							<div class="what">
								<Tick checked={task.done} leaving={leaving.includes(task.id)} onchange={(done) => finish(task, done)} ongone={() => stay(task.id)}>{task.text}</Tick>
								{#if !task.done}
									<p class={['aside', { alone: !from }]}>
										{#if from}<button type="button" class="lead-to from" onclick={() => shell.show({ venta: from.id })}>{placeOf(who)}</button>{/if}
										{#if id !== 'today'}<span class={['by-row', { late: daysTo(task.due) < 0 }]}>{due(task.due)}</span>{/if}
										{#if mood && mood.level >= uneasy}<span class="why" title={mood.why}>{mood.name}: {mood.why.charAt(0).toLowerCase()}{mood.why.slice(1)}</span>{/if}
									</p>
								{/if}
							</div>
							{#if task.done}
								<button type="button" class="lead-to undo" onclick={() => finish(task, false)}>Deshacer</button>
							{:else}
								<span class="mood">{#if mood}<button type="button" title="{mood.name}. {mood.why}" onclick={() => shell.show({ contacto: who!.id })}><MoodFace level={mood.level} size={26} /><span class="figures">{mood.level} %</span></button>{/if}</span>
								<span class={['when', { late: daysTo(task.due) < 0 }]}>{due(task.due)}</span>
								<span class="chat">{#if who && crm.talks.some((one) => one.contact === who.id)}<a href={way(`/conversaciones?con=${who.id}`)} aria-label="Abrir el chat con {who.name}" title="Abrir el chat con {who.name}"><MessageCircle size={18} strokeWidth={1.75} /></a>{/if}</span>
								<Options label="Opciones de «{task.text}»" groups={optionsOf(task)} onact={(what) => act(task, what)}>{#snippet trigger()}<EllipsisVertical size={16} strokeWidth={1.75} />{/snippet}</Options>
							{/if}
						</div>
					</li>
				{/each}
			</ul>
			{#if tasks.length > fits && !whole.includes(id)}<button type="button" class="lead-to rest" onclick={() => whole.push(id)}>Ver {tasks.length - fits} más</button>{/if}
		</div>
	{/each}
	{#if did.length}
		<details>
			<summary>Hechas hoy <span class="figures">{did.length}</span></summary>
			<ul>{#each did as task (task.id)}<li class="did"><Tick checked onchange={() => finish(task, false)}>{task.text}</Tick></li>{/each}</ul>
		</details>
	{/if}
</section>

<style>
	/* Sin ninguna, solo queda dónde escribirla. */
	.bare form {
		border-bottom: 0;
	}
	.bare {
		padding-bottom: 0.375rem;
	}
	section {
		--side: 1.25rem;
		container-type: inline-size;
		padding-bottom: 0.5rem;
		overflow: hidden;
	}
	header {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 1rem;
		padding: 1.125rem var(--side) 0.375rem;
	}
	h2 {
		font-size: 1.125rem;
	}
	/* Escribir una es un renglón más, con el «+» donde las otras llevan su casilla. */
	form {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0 0.75rem;
		padding-inline: var(--side);
		border-bottom: 1px solid var(--color-line);
		transition: background-color 180ms var(--ease-fluid);

		&:focus-within {
			background-color: color-mix(in oklab, var(--color-ink) 4%, transparent);
		}
	}
	.new {
		display: flex;
		flex: 1 1 16rem;
		align-items: center;
		gap: 0.5rem;
		min-width: 0;
		color: var(--color-muted);
		cursor: text;

		& :global(svg) {
			flex: none;
			width: 1.5rem;
		}
		& input {
			flex: 1;
			min-width: 0;
			height: 3.25rem;
			background: none;
			color: var(--color-ink);
			font-size: 0.9375rem;
			outline: none;

			&::placeholder {
				color: var(--color-muted);
				opacity: 1;
			}
		}
	}
	.how {
		display: flex;
		gap: 0.5rem;

		& > input {
			width: 9.5rem;
		}
	}
	.which {
		width: 14rem;
		min-width: 0;
	}
	h3 {
		display: flex;
		gap: 0.5rem;
		padding: 1.125rem var(--side) 0.25rem;
		color: var(--color-muted);
		font-size: 0.8125rem;
		font-weight: 600;
		line-height: 1.25rem;
	}
	.past h3,
	.late {
		color: var(--color-problem);
	}
	.group li + li .row::before {
		content: '';
		position: absolute;
		inset: 0 var(--side) auto calc(var(--side) + 2rem);
		height: 1px;
		background-color: var(--color-line);
	}
	.row {
		position: relative;
		display: grid;
		grid-template-columns: minmax(0, 1fr) 4.75rem 8.5rem 2.25rem 2.25rem;
		align-items: center;
		gap: 0 0.5rem;
		min-height: 3.75rem;
		padding: 0.5rem calc(var(--side) - 0.5rem) 0.5rem var(--side);
		transition: background-color 180ms var(--ease-fluid);

		&:has(.undo) {
			grid-template-columns: minmax(0, 1fr) auto;
		}
	}
	@media (hover: hover) {
		.row:hover {
			background-color: color-mix(in oklab, var(--color-ink) 3.5%, transparent);
		}
	}
	.what {
		min-width: 0;
	}
	.aside {
		display: flex;
		gap: 0.75rem;
		min-width: 0;
		padding-left: 2rem;
		color: var(--color-muted);
		font-size: 0.8125rem;
		line-height: 1.25rem;
	}
	.by-row,
	.aside.alone {
		display: none;
	}
	.from {
		flex: none;
		max-width: 100%;
	}
	.why {
		overflow: hidden;
		min-width: 0;
		color: var(--color-ink);
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.mood button {
		display: flex;
		align-items: center;
		gap: 0.375rem;
		border-radius: 999px;
		font-size: 0.8125rem;
		font-weight: 500;
		white-space: nowrap;
		cursor: pointer;
	}
	.when {
		font-size: 0.875rem;
		white-space: nowrap;
	}
	.chat a {
		display: grid;
		place-items: center;
		width: 2.25rem;
		height: 2.25rem;
		border-radius: 50%;
		color: var(--color-muted);
		transition: background-color 180ms var(--ease-fluid);

		&:hover {
			background-color: color-mix(in oklab, var(--color-ink) 8%, transparent);
			color: var(--color-ink);
		}
	}
	:is(.mood button, .chat a):focus-visible {
		outline: 2px solid var(--color-ink);
		outline-offset: 2px;
	}
	.undo {
		margin-right: 0.5rem;
		font-size: 0.875rem;
	}
	.rest {
		margin: 0.5rem var(--side) 0.5rem calc(var(--side) + 2rem);
		font-size: 0.8125rem;
	}
	.empty {
		padding: 2rem var(--side) 1.5rem;
		text-align: center;
	}
	details {
		margin-top: 0.5rem;
		border-top: 1px solid var(--color-line);

		& ul {
			display: grid;
			gap: 0.625rem;
			padding: 0.25rem var(--side) 0.75rem;
		}
	}
	summary {
		padding: 0.75rem var(--side) 0.375rem;
		color: var(--color-muted);
		font-size: 0.8125rem;
		font-weight: 600;
		cursor: pointer;

		&:hover {
			color: var(--color-ink);
		}
		&:focus-visible {
			outline: 2px solid var(--color-ink);
			outline-offset: -2px;
		}
	}
	/* Sin sitio para las columnas: la cara queda a la derecha, y la fecha baja al renglón de abajo. */
	@container (width < 44rem) {
		section > * {
			--side: 1rem;
		}
		.row {
			grid-template-columns: minmax(0, 1fr) auto 2.25rem;
			align-items: start;
			padding-block: 0.75rem;
		}
		.mood {
			grid-area: 1 / 2;

			& button {
				flex-direction: column;
				gap: 0.125rem;
				min-width: 2.5rem;
				font-size: 0.75rem;
				line-height: 1rem;
			}
		}
		.row > :global(:last-child) {
			grid-area: 1 / 3;
		}
		:is(.when, .chat) {
			display: none;
		}
		.by-row {
			display: inline;
		}
		.aside.alone {
			display: flex;
		}
		.aside {
			flex-wrap: wrap;
			gap: 0 0.75rem;
			padding-left: 2.375rem;
			font-size: 0.875rem;
		}
		.why {
			display: -webkit-box;
			white-space: normal;
			-webkit-box-orient: vertical;
			-webkit-line-clamp: 2;
			line-clamp: 2;
		}
		.group li + li .row::before {
			left: calc(var(--side) + 2.375rem);
		}
		.new input {
			font-size: 1rem;
		}
		.how {
			flex-wrap: wrap;
			width: 100%;
			padding-bottom: 0.75rem;

			& > * {
				flex: 1 1 8rem;
			}
		}
	}
</style>
