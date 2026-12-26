<script lang="ts">
	import { Button, Modal, Select, TextField, ToggleRow } from '@botzcore/ui';
	import { untrack } from 'svelte';
	import { agenda } from '../crm/agenda.svelte';
	import { crm } from '../crm/crm.svelte';
	import { moment, firstOf } from '../crm/said';
	import { rhythms, type Rhythm } from '../crm/types';
	import { shell } from './shell.svelte';
	import { shown } from './shown';

	// Una tarea programada de un bot: qué tiene que hacer y cuándo. Nueva, o la que se cambia.
	const pad = (one: number) => String(one).padStart(2, '0');
	const dayIn = (at: Date) => `${at.getFullYear()}-${pad(at.getMonth() + 1)}-${pad(at.getDate())}`;
	const timeIn = (at: Date) => `${pad(at.getHours())}:${pad(at.getMinutes())}`;
	const weekdays = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'].map((label, at) => ({ value: String((at + 1) % 7), label }));
	const spans = [1, 2, 4, 6, 12].map((hours) => ({ value: String(hours * 60), label: hours === 1 ? 'Cada hora' : `Cada ${hours} horas` }));
	const ideas = [
		{ label: 'Resumen del día', task: 'Resume los chats del día y dime quién se quedó sin respuesta.', rhythm: 'daily', time: '18:00' },
		{ label: 'Ventas quietas', task: 'Revisa las ventas que no se han movido en la semana y prepárame un mensaje para cada cliente.', rhythm: 'weekly', time: '09:00' },
		{ label: 'Chats sin responder', task: 'Avísame si hay clientes esperando respuesta.', rhythm: 'interval', time: '08:00' }
	] as const;

	const editing = $derived(crm.job(shell.job?.id));
	let bot = $state('');
	let task = $state('');
	let rhythm = $state<Rhythm>('once');
	let day = $state('');
	let time = $state('');
	let weekday = $state('1');
	let span = $state('120');
	let until = $state('');
	let notify = $state(true);
	let contact = $state<string>();
	let tried = $state(false);
	let busy = $state(false);
	let trouble = $state('');
	let field = $state<HTMLTextAreaElement>();
	const about = $derived(crm.contact(contact));

	$effect(() => {
		const asked = shell.job;
		if (!asked) return;
		untrack(() => {
			// A las nueve del día pedido, o de mañana; y si esa hora ya pasó, dentro de una.
			const nine = asked.day ? new Date(asked.day).setHours(9, 0, 0, 0) : new Date().setHours(33, 0, 0, 0);
			const tomorrow = new Date(nine > Date.now() ? nine : Math.ceil(Date.now() / 3_600_000 + 0.5) * 3_600_000);
			const at = editing && editing.at > Date.now() ? new Date(editing.at) : tomorrow;
			bot = editing?.bot ?? crm.data.bots.find((one) => one.id === asked.bot)?.id ?? crm.data.bots[0]?.id ?? '';
			contact = editing?.contact ?? asked.contact;
			task = editing?.task ?? (about ? `Pregúntale a ${firstOf(about.name)} ` : '');
			rhythm = editing?.rhythm ?? 'once';
			day = dayIn(at);
			time = timeIn(at);
			weekday = String(at.getDay());
			span = String(editing?.minutes ?? 120);
			until = editing?.until ? dayIn(new Date(editing.until)) : '';
			notify = editing?.notify ?? true;
			tried = busy = false;
			trouble = '';
		});
	});

	/** La primera vez que le toca, según lo que está puesto. */
	const first = $derived.by(() => {
		if (!time) return NaN;
		const at = new Date(`${rhythm === 'once' ? day : dayIn(new Date())}T${time}`);
		if (rhythm === 'interval') while (at.getTime() <= Date.now()) at.setMinutes(at.getMinutes() + Number(span));
		else if (rhythm !== 'once') while (at.getTime() <= Date.now() || (rhythm === 'weekly' && String(at.getDay()) !== weekday)) at.setDate(at.getDate() + 1);
		return at.getTime();
	});
	const end = $derived(until && rhythm !== 'once' ? new Date(`${until}T23:59`).getTime() : undefined);
	const wrong = $derived({
		task: task.trim() ? undefined : 'Dile qué tiene que hacer.',
		when: Number.isNaN(first) ? 'Pon una fecha y una hora.' : first <= Date.now() ? 'Esa hora ya pasó.' : undefined,
		until: end && end < first ? 'Termina antes de la primera vez.' : undefined
	});
	const shut = () => (shell.job = undefined);

	async function done(event: SubmitEvent) {
		event.preventDefault();
		tried = true;
		if (wrong.task || wrong.when || wrong.until || !bot || busy) return;
		const [who, at] = [bot, first];
		[busy, trouble] = [true, ''];
		try {
			await agenda.plan({ bot, task: task.trim(), rhythm, at: first, minutes: rhythm === 'interval' ? Number(span) : undefined, until: end, contact, notify }, editing?.id);
		} catch (why) {
			trouble = why instanceof Error ? why.message : 'No se pudo programar.';
			return;
		} finally {
			busy = false;
		}
		shell.tell(`${crm.nameOf(who)} lo hará: ${moment(at).replace(/^./, (one) => one.toLowerCase())}`);
		shut();
	}
</script>

<Modal open={!!shell.job} title={editing ? 'Editar la tarea programada' : 'Programar una tarea'} width="32rem" onclose={shut} initialFocusEl={() => field ?? null}>
	<form id="programar" onsubmit={done} novalidate>
		<TextField label="Qué quieres que haga" problem={tried ? wrong.task : undefined}>
			<textarea class="settings-input" bind:this={field} bind:value={task} rows="3" maxlength="2000" placeholder="Resume los chats del día y dime quién se quedó sin respuesta"></textarea>
		</TextField>
		{#if !editing && !about && !task}
			<div class="ideas" role="group" aria-label="Ideas">
				{#each ideas as idea (idea.label)}<Button size="small" look="bordered" label={idea.label} onclick={() => ((task = idea.task), (rhythm = idea.rhythm), (time = idea.time), (weekday = '1'))} />{/each}
			</div>
		{/if}
		<TextField label="Quién la hace" group>
			<Select bind:value={bot} options={crm.data.bots.map((one) => ({ value: one.id, label: one.name }))} label="Quién la hace" />
		</TextField>
		<TextField label="Cuándo" group problem={tried ? wrong.when : undefined} hint={Number.isNaN(first) || first <= Date.now() ? undefined : `${rhythm === 'once' ? 'Será' : 'La primera vez'}: ${moment(first)}`}>
			<div class="when">
				<Select bind:value={rhythm} options={rhythms} label="Cada cuánto" />
				{#if rhythm === 'once'}<input class="settings-input" type="date" aria-label="Día" min={dayIn(new Date())} bind:value={day} />{/if}
				{#if rhythm === 'weekly'}<Select bind:value={weekday} options={weekdays} label="Qué día" />{/if}
				{#if rhythm === 'interval'}<Select bind:value={span} options={spans} label="Cada cuántas horas" />{/if}
				<label class="at">{rhythm === 'interval' ? 'Desde las' : 'A las'}<input class="settings-input" type="time" bind:value={time} /></label>
			</div>
		</TextField>
		{#if rhythm !== 'once'}
			<TextField label="Hasta (opcional)" problem={tried ? wrong.until : undefined}><input class="settings-input until" type="date" min={dayIn(new Date())} bind:value={until} /></TextField>
		{/if}
		<ul class="settings-picks"><ToggleRow name="Avisarme cuando termine" bind:checked={notify} aside="El resultado queda en su chat, en Equipo." /></ul>
		<p class="quiet">{about ? `Es sobre ${about.name}. ` : ''}Puede leer los chats y las ventas, y preparar mensajes. Lo que sea para un cliente te lo propone antes en «Hoy».{#if agenda.works}{' '}Queda también en botzcore, y se hace aunque Plus esté cerrado.{/if}</p>
		{#if trouble}<p class="late" role="alert" {@attach shown}>{trouble}</p>{/if}
	</form>
	{#snippet ends()}
		<Button label="Cancelar" onclick={shut} />
		<Button type="submit" form="programar" look="primary" disabled={busy} label={busy ? 'Guardando…' : editing ? 'Guardar' : 'Programar'} />
	{/snippet}
</Modal>

<style>
	form {
		display: grid;
		gap: 1rem;
	}
	textarea {
		resize: vertical;
	}
	.ideas,
	.when {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.5rem;
	}
	.ideas {
		margin-top: -0.5rem;
	}
	.when input {
		width: auto;
	}
	.at {
		display: flex;
		align-items: center;
		gap: 0.5rem;
		font-size: 0.875rem;
	}
	.until {
		width: 11rem;
	}
</style>
