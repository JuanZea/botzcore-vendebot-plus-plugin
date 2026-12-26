<script lang="ts">
	import BotWords from './BotWords.svelte';
	import { at } from '../shell/route.svelte';
	import { goto } from '$app/navigation';
	import { Button } from '@botzcore/ui';
	import { eased } from '@botzcore/ui/look';
	import CalendarPlus from '@lucide/svelte/icons/calendar-plus';
	import EllipsisVertical from '@lucide/svelte/icons/ellipsis-vertical';
	import MessageCircle from '@lucide/svelte/icons/message-circle';
	import Pause from '@lucide/svelte/icons/pause';
	import Pencil from '@lucide/svelte/icons/pencil';
	import Play from '@lucide/svelte/icons/play';
	import RotateCcw from '@lucide/svelte/icons/rotate-ccw';
	import Trash from '@lucide/svelte/icons/trash-2';
	import { slide } from 'svelte/transition';
	import { agenda } from '../crm/agenda.svelte';
	import { crm } from '../crm/crm.svelte';
	import { dayNamed, moment } from '../crm/said';
	import { rhythms, type Job } from '../crm/types';
	import Face from './Face.svelte';
	import type { Option } from './option';
	import Options from './Options.svelte';
	import { shell } from './shell.svelte';

	// Las tareas programadas: las de un bot, o las de todos. Primero la que toca antes; las que ya se hicieron, al final.
	let { bot }: { bot?: string } = $props();
	const mine = (one: Job) => !bot || one.bot === bot;
	const planned = $derived(crm.planned.filter(mine));
	const ended = $derived(crm.ended.filter(mine));

	let open = $state<string>();

	const often = (job: Job) => (job.rhythm === 'interval' ? `Cada ${(job.minutes ?? 60) === 60 ? 'hora' : `${(job.minutes ?? 60) / 60} horas`}` : rhythms.find((one) => one.value === job.rhythm)!.label);
	const said = (job: Job) => (crm.running(job.id) ? 'Haciéndose ahora' : job.done ? (job.runs.length ? `Hecha: ${moment(job.runs.at(-1)!.at)}` : job.trouble ? 'No se hizo' : 'Terminada') : job.paused ? 'En pausa' : moment(job.at));

	const optionsOf = (job: Job): Option[][] => !agenda.mine(job) ? (job.runs.length ? [[{ value: 'chat', label: `Ver en el chat con ${crm.nameOf(job.bot)}`, icon: MessageCircle }]] : []) : [
		[
			{ value: 'ya', label: 'Hacerla ahora', icon: Play },
			job.done ? { value: 'editar', label: 'Volver a programar', icon: RotateCcw } : { value: 'editar', label: 'Editar', icon: Pencil },
			...(job.done ? [] : [job.paused ? { value: 'seguir', label: 'Reanudar', icon: Play } : { value: 'parar', label: 'Pausar', icon: Pause }]),
			...(job.runs.length ? [{ value: 'chat', label: `Ver en el chat con ${crm.nameOf(job.bot)}`, icon: MessageCircle }] : [])
		],
		[{ value: 'quitar', label: 'Eliminar', icon: Trash, danger: true }]
	];
	async function onact(value: string, job: Job) {
		try {
			await act(value, job);
		} catch (why) {
			shell.tell(why instanceof Error ? why.message : 'No se pudo hacer.');
		}
	}
	async function act(value: string, job: Job) {
		if (value === 'ya') {
			await agenda.run(job.id);
			shell.tell(`${crm.nameOf(job.bot)} la está haciendo: te deja el resultado en su chat`);
		}
		if (value === 'editar') shell.job = { id: job.id };
		if (value === 'parar' || value === 'seguir') await agenda.hold(job.id, value === 'parar');
		if (value === 'chat') void goto(`/equipo?con=${job.bot}`);
		if (value === 'quitar') await agenda.drop(job.id);
	}
</script>

{#snippet row(job: Job)}
	{@const about = crm.contact(job.contact)}
	{@const last = job.runs.at(-1)}
	{@const resting = !job.done && !job.paused && !!crm.bot(job.bot)?.paused}
	{@const seen = open === job.id}
	<li class={{ off: job.paused || job.done || resting }}>
		<div class="row">
			<div class="what">
				{#if !bot}<Face who={job.bot} size={32} />{/if}
				<div>
					<p class="task">{job.task}</p>
					{#if about || !bot}<p class="quiet">{#if !bot}{crm.nameOf(job.bot)}{/if}{#if about}{bot ? 'Con' : ', con'} <a class="lead-to" href={at(`/conversaciones?con=${about.id}`)}>{about.name}</a>{/if}</p>{/if}
				</div>
			</div>
			<p class="next"><strong class="figures">{said(job)}</strong></p>
			<p class="quiet often">{often(job)}{job.until ? `, hasta el ${dayNamed(job.until)}` : ''}</p>
			<div class="last">{#if last}<button type="button" class="lead-to quiet" aria-expanded={seen} onclick={() => (open = seen ? undefined : job.id)}>{seen ? 'Ocultar' : 'Ver resultado'}</button>{:else}<span class="quiet">Sin resultados</span>{/if}</div>
			<div class="menu">
				{#if optionsOf(job).length}<Options label="Opciones de la tarea" groups={optionsOf(job)} onact={(value) => onact(value, job)}>
					{#snippet trigger()}<EllipsisVertical size={16} strokeWidth={1.75} />{/snippet}
				</Options>{/if}
			</div>
		</div>
		{#if resting}<p class="quiet note">No se hará mientras {crm.nameOf(job.bot)} esté en pausa.</p>{/if}
		{#if !agenda.mine(job)}<p class="quiet note">La programó otra persona del negocio.</p>{/if}
		{#if job.trouble}<p class="note late">La última vez: {job.trouble}.</p>{/if}
		{#if job.missed}<p class="note late">Se saltó una vez ({moment(job.missed).toLowerCase()}): el CRM estaba cerrado, o {crm.nameOf(job.bot)}, en pausa.</p>{/if}
		{#if seen && last}<div class="result" transition:slide={eased(220)}><p class="quiet">{moment(last.at)}</p><BotWords text={last.text} /></div>{/if}
	</li>
{/snippet}
{#snippet table(name: string, jobs: Job[])}
	<section class={{ sheet: !bot }}>
		<div class="row head"><h2>{name} <span class="quiet figures">{jobs.length}</span></h2><span>{name === 'Terminadas' ? 'Cuándo' : 'Le toca'}</span><span>Se repite</span><span>Lo último</span><span></span></div>
		<ul>{#each jobs as job (job.id)}{@render row(job)}{/each}</ul>
	</section>
{/snippet}

<div class="jobs">
	{#if planned.length}
		{@render table(bot ? 'Programadas' : 'Todas las tareas', planned)}
	{:else}
		<p class="quiet none">Nada programado. Prueba con un resumen de los chats al final del día, o un seguimiento cada lunes.</p>
	{/if}
	{#if bot || !planned.length}<Button look="dashed" icon={CalendarPlus} label="Programar una tarea" onclick={() => (shell.job = { bot })} />{/if}
	{#if ended.length}{@render table('Terminadas', ended)}{/if}
</div>

<style>
	.jobs {
		display: grid;
		gap: 1rem;
		container-type: inline-size;
	}
	section {
		min-width: 0;
		overflow: hidden;
	}
	.row {
		display: grid;
		grid-template-columns: minmax(0, 1fr) 13rem 10rem 8rem 2.25rem;
		align-items: center;
		gap: 0.25rem 1rem;
		min-height: 3.75rem;
		padding: 0.625rem 0.75rem 0.625rem 1.25rem;
		font-size: 0.875rem;
		line-height: 1.25rem;
	}
	.head {
		min-height: 2.75rem;
		padding-block: 0.25rem;
		color: var(--color-muted);
		font-size: 0.75rem;
		font-weight: 500;
	}
	h2 {
		color: var(--color-ink);
		font-size: 0.9375rem;
		font-weight: 600;
	}
	li {
		border-top: 1px solid var(--color-line);
	}
	.what {
		display: flex;
		align-items: center;
		gap: 0.75rem;
		min-width: 0;
	}
	.task {
		font-weight: 500;
		text-wrap: pretty;
	}
	strong {
		font-weight: 600;
	}
	.off :is(.task, strong) {
		color: var(--color-muted);
	}
	.note,
	.result {
		padding: 0 1.25rem 0.75rem;
		font-size: 0.8125rem;
		line-height: 1.25rem;
	}
	.late {
		color: var(--color-problem);
	}
	.result {
		& p + p {
			max-width: 70ch;
			font-size: 0.875rem;
			line-height: 1.375rem;
			white-space: pre-line;
		}
	}
	section:not(.sheet) :is(.row, .note, .result) {
		padding-inline: 0;
	}
	section:not(.sheet) h2 {
		font-size: 0.875rem;
	}
	section.sheet .result {
		padding-left: 4rem;
	}
	/* Donde no cabe la tabla: la tarea, y debajo, cuándo y cada cuánto. */
	@container (width < 52rem) {
		.row {
			grid-template-columns: minmax(0, 1fr) auto;
			align-items: start;
			padding-inline: 1rem 0.5rem;
		}
		.head > span {
			display: none;
		}
		.what {
			align-items: flex-start;
		}
		.next,
		.often,
		.last {
			grid-column: 1;
		}
		.sheet :is(.next, .often, .last) {
			padding-left: 2.75rem;
		}
		.last:not(:has(button)) {
			display: none;
		}
		.menu {
			grid-row: 1;
			grid-column: 2;
		}
	}
	@media (width < 48rem) {
		.task {
			font-size: 1rem;
			line-height: 1.375rem;
		}
	}
</style>
