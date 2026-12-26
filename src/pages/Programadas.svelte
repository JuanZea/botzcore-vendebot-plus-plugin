<script lang="ts">
	import { goto } from '$app/navigation';
	import { Blank, Button } from '@botzcore/ui';
	import Check from '@lucide/svelte/icons/check';
	import Plus from '@lucide/svelte/icons/plus';
	import { agenda } from '../crm/agenda.svelte';
	import { crm } from '../crm/crm.svelte';
	import { hour } from '../crm/said';
	import type { Job } from '../crm/types';
	import BusinessHead from '../ui/BusinessHead.svelte';
	import Face from '../ui/Face.svelte';
	import Jobs from '../ui/Jobs.svelte';
	import { shell } from '../ui/shell.svelte';
	import Week from '../ui/Week.svelte';

	// Lo que los bots hacen por su cuenta: qué toca cada día de la semana, y debajo, cada tarea con lo que se puede hacer con ella.
	type Turn = { id: string; at: number; job: Job; done: boolean };
	const jobs = $derived(crm.data.jobs ?? []);

	/** Las veces que le toca a una tarea entre dos momentos. Las de cada pocas horas cuentan una vez al día: dicen cada cuánto. */
	function turns(job: Job, from: number, to: number): number[] {
		if (job.done || job.paused || to <= job.at || (job.until && from > job.until)) return [];
		if (job.rhythm === 'once') return job.at >= from ? [job.at] : [];
		if (job.rhythm === 'interval') return [Math.max(job.at, from)];
		const at = new Date(job.at);
		while (at.getTime() < from) at.setDate(at.getDate() + (job.rhythm === 'weekly' ? 7 : 1));
		return at.getTime() < to && !(job.until && at.getTime() > job.until) ? [at.getTime()] : [];
	}
	const within = (from: number, to: number): Turn[] =>
		jobs
			.flatMap((job) => [
				...job.runs.filter((one) => one.at >= from && one.at < to).map((one) => ({ id: `${job.id}:${one.at}`, at: one.at, job, done: true })),
				...turns(job, from, to).map((at) => ({ id: `${job.id}:${at}`, at, job, done: false }))
			])
			.sort((a, b) => a.at - b.at);
	const open = ({ job, done }: Turn) => (done ? void goto(`/equipo?con=${job.bot}`) : (shell.job = { id: job.id }));
	const when = ({ job, at, done }: Turn) => (!done && job.rhythm === 'interval' ? `Cada ${(job.minutes ?? 60) === 60 ? 'hora' : `${(job.minutes ?? 60) / 60} h`}` : hour(at));
</script>

<div class="scroll">
	<div class="column">
		<BusinessHead area="bots">{#if crm.data.bots.length}<Button size="small" look="primary" icon={Plus} label="Programar una tarea" onclick={() => (shell.job = {})} />{/if}</BusinessHead>
		{#if !crm.data.bots.length}
			<Blank title="Primero hace falta un bot">
				Las tareas programadas las hacen tus bots: un resumen al final del día, un seguimiento cada lunes.
				{#snippet actions()}<Button look="primary" icon={Plus} label="Crear un bot" onclick={() => (shell.making = 'bot')} />{/snippet}
			</Blank>
		{:else}
			<Week {within} onadd={(day) => (shell.job = { day })} adds="Programar algo">
				{#snippet item(one)}
					{@const resting = !one.done && crm.bot(one.job.bot)?.paused}
					<button type="button" class={['turn', { done: one.done || resting }]} title={one.done ? 'Ver el resultado en su chat' : resting ? `${crm.nameOf(one.job.bot)} está en pausa` : 'Editar'} onclick={() => open(one)}>
						<span class="when"><Face who={one.job.bot} size={18} /><span class="figures">{when(one)}</span>{#if one.done}<Check size={14} strokeWidth={2.25} />{/if}</span>
						<span class="text">{one.job.task}</span>
					</button>
				{/snippet}
			</Week>
			<section>
				<Jobs />
				{#if agenda.works}
					<p class="quiet where">Son las mismas que ves en botzcore, en los trabajos de cada bot. Se hacen aunque Plus esté cerrado, si el equipo que guarda tus datos está encendido.</p>
				{:else if agenda.works === false}
					<p class="quiet where">botzcore todavía no acepta tareas programadas desde aquí: las lleva Plus, y se hacen mientras esté abierto en algún equipo.</p>
				{/if}
			</section>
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
		padding: 1rem 1.25rem 4rem;
	}
	section {
		margin-top: 1.5rem;
	}
	.where {
		margin-top: 0.75rem;
		text-wrap: pretty;
	}
	.turn {
		display: grid;
		gap: 0.25rem;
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
		&.done {
			color: var(--color-muted);
		}
	}
	.when {
		display: flex;
		align-items: center;
		gap: 0.375rem;
		font-size: 0.75rem;
		font-weight: 600;
		white-space: nowrap;
	}
	.text {
		display: -webkit-box;
		overflow: hidden;
		line-clamp: 3;
		-webkit-box-orient: vertical;
		-webkit-line-clamp: 3;
	}
	@container (width < 56rem) {
		.turn {
			margin-bottom: 0.25rem;
			font-size: 0.875rem;
			line-height: 1.25rem;
		}
	}
</style>
