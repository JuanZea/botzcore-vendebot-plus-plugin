<script lang="ts">
	import { Button, ToolButton } from '@botzcore/ui';
	import { eased } from '@botzcore/ui/look';
	import Bot from '@lucide/svelte/icons/bot';
	import Brain from '@lucide/svelte/icons/brain';
	import Gather from '@lucide/svelte/icons/list-restart';
	import Check from '@lucide/svelte/icons/check';
	import Clock from '@lucide/svelte/icons/clock-3';
	import Cards from '@lucide/svelte/icons/gallery-vertical-end';
	import List from '@lucide/svelte/icons/list';
	import Question from '@lucide/svelte/icons/message-circle-question-mark';
	import Stamp from '@lucide/svelte/icons/stamp';
	import Task from '@lucide/svelte/icons/circle-check';
	import X from '@lucide/svelte/icons/x';
	import { untrack } from 'svelte';
	import { slide } from 'svelte/transition';
	import { crm } from '../crm/crm.svelte';
	import { pending, type Pend } from '../crm/pending.svelte';
	import { heart } from '../shell/heart.svelte';
	import { at } from '../shell/route.svelte';
	import Deck from '../ui/Deck.svelte';
	import Face from '../ui/Face.svelte';
	import type { Option } from '../ui/option';
	import Options from '../ui/Options.svelte';
	import Noted from '../ui/Noted.svelte';
	import { near } from '../ui/near';
	import PendBack, { hasBack } from '../ui/PendBack.svelte';
	import PendSay from '../ui/PendSay.svelte';
	import Unsent from '../ui/Unsent.svelte';

	// Todo lo que espera a la persona, de todos sus bots, en un solo sitio. En tarjetas se resuelve de una en una, con un gesto; en lista se
	// ve todo a la vez y se elige por dónde empezar.
	const kept = 'vendebot-plus:pendientes';
	let view = $state<'tarjetas' | 'lista'>(localStorage.getItem(kept) === 'lista' ? 'lista' : 'tarjetas');
	$effect(() => localStorage.setItem(kept, view));

	const kinds = [
		{ value: 'pregunta', label: 'Preguntas', icon: Question },
		{ value: 'visto', label: 'Por aprobar', icon: Stamp },
		{ value: 'tarea', label: 'Tareas', icon: Task },
		{ value: 'memoria', label: 'Recuerdos', icon: Brain }
	] as const;
	let only = $state<string>('');
	const there = $derived(kinds.map((one) => ({ ...one, many: pending.items.filter((it) => it.kind === one.value).length })).filter((one) => one.many));
	/** El elegido, si aún tiene algo: al acabar con él se vuelve a verlos todos. En tarjetas van todos seguidos. */
	const picked = $derived(view === 'lista' && there.some((one) => one.value === only) ? only : '');
	const items = $derived(picked ? pending.items.filter((one) => one.kind === picked) : pending.items);
	let open = $state<string>();
	/** Cuántas filas se pintan: las que se ven y unas pocas más, y las siguientes al ir bajando. */
	let rows = $state(12);

	// Puede haber propuestas de antes, o hechas desde otro sitio.
	$effect(() => untrack(() => {
		if (!heart.chats) return;
		for (const one of crm.data.bots) void pending.recall(one.id);
	}));
	// Al entrar, y cuando a alguno se le pasa la fecha con la página abierta.
	$effect(() => {
		void pending.overdue;
		if (heart.chats) untrack(() => pending.refresh());
	});
	// Y si a alguna le falta qué es o para dónde va, se le pregunta al bot sin esperar a que se gire la tarjeta.
	$effect(() => {
		void [pending.unclear, pending.listing.size];
		if (heart.chats) untrack(() => pending.clear());
	});
	/** La línea de encima de cada pregunta: de quién es, qué y para dónde. */
	const lineOf = (one: Pend) => {
		const { hint, facts } = pending.front(one);
		return [hint, ...facts.filter(({ kind }) => kind === 'cosa' || kind === 'lugar').map(({ text }) => text)].filter(Boolean).join(' · ');
	};
	$effect(() => {
		const one = items.find((it) => it.id === open);
		untrack(() => pending.hint(one));
	});
	/** A quién se le puede pedir todo lo que tiene pendiente. */
	const asked = $derived.by<Option[]>(() => {
		const ready = crm.data.bots.filter((one) => !one.paused && !pending.listing.has(one.id));
		return [...ready.map((one) => ({ value: one.id, label: `Todo lo de ${one.name}`, icon: Bot })), ...(ready.length > 1 ? [{ value: 'todos', label: 'Todo lo de todos', icon: Cards }] : [])];
	});
	const yesOf = (one: Pend) => (one.kind === 'pregunta' ? 'Sí' : one.yes);
	const noOf = (one: Pend) => (one.kind === 'pregunta' ? 'No' : one.no);
</script>

<div class={['page', view]}>
	<header>
		<h1 class="page-title">Pendientes{#if pending.many}<span class="figures">{pending.many}</span>{/if}</h1>
		<span class="busy" role="status">{#if pending.listing.size}{#each [...pending.listing] as id (id)}<Face who={id} size={28} still={false} />{/each}Repasando…{/if}</span>
		{#if heart.speaksHome && asked.length}
			<Options label="Traer todos los pendientes" groups={[asked]} onact={(id) => (id === 'todos' ? crm.data.bots.filter((one) => !one.paused).forEach((one) => void pending.gather(one.id)) : void pending.gather(id))}>{#snippet trigger()}<Gather size={19} strokeWidth={2} />{/snippet}</Options>
		{/if}
		{#if pending.items.length}<ToolButton label={view === 'lista' ? 'Ver en tarjetas' : 'Ver en lista'} icon={view === 'lista' ? Cards : List} onclick={() => (view = view === 'lista' ? 'tarjetas' : 'lista')} />{/if}
	</header>

	<Unsent />
	{#if !items.length}
		<div class="none">
			<div class="faces">{#each crm.data.bots.slice(0, 5) as bot (bot.id)}<Face who={bot.id} size={56} />{/each}</div>
			<p class="part-title">Todo resuelto</p>
			{#if !crm.data.bots.length}<Button look="bordered" label="Crear un bot" href={at('/bots')} />{/if}
		</div>
	{:else if view === 'tarjetas'}
		<Deck {items} />
	{:else}
		{#if there.length > 1}
			<div class="kinds" role="group" aria-label="Qué se ve">
				{#each there as { value, label, icon: Icon, many } (value)}<button type="button" aria-pressed={picked === value} aria-label="{label}: {many}" title={label} onclick={() => (only = picked === value ? '' : value)}><Icon size={17} strokeWidth={2} /><span class="figures">{many}</span></button>{/each}
			</div>
		{/if}
		<ul class="sheet">
			{#each items.slice(0, rows) as one (one.id)}
				{@const on = open === one.id}
				{@const line = lineOf(one)}
				<li class={{ on }} out:slide={eased(240)}>
					<div class="row">
						<button type="button" class="what" aria-expanded={on} onclick={() => { open = on ? undefined : one.id; if (!on) pending.look(one); }}>
							<span title={one.bot ? crm.nameOf(one.bot) : 'Tú'}><Face who={one.bot ?? 'yo'} size={36} /></span>
							<div>{#if line || one.timing}<small class="cut">{#if one.timing}<b class={one.timing.state}>{one.timing.state === 'hoy' ? 'Para hoy' : 'Se pasó la fecha'}</b>{line ? ' · ' : ''}{/if}{line}</small>{/if}<strong>{one.ask}</strong></div>
						</button>
						{#if one.binary}
							<Noted class="act no" label={noOf(one)} note={pending.notes(one).no} onclick={() => pending.answer(one, 'no')}><X size={19} strokeWidth={2.25} /></Noted>
							<Noted class="act yes" label={yesOf(one)} note={pending.notes(one).yes} onclick={() => pending.answer(one, 'yes')}><Check size={19} strokeWidth={2.25} /></Noted>
						{:else}<Noted class="act" label="Luego" note={pending.notes(one).later} onclick={() => pending.later(one)}><Clock size={18} strokeWidth={2} /></Noted>{/if}
					</div>
					{#if on}
						<div class="whole" transition:slide={eased(220)}>
							{#if hasBack(one)}<PendBack {one} />{/if}
							{#if one.kind === 'pregunta'}<div class="say"><PendSay {one} onsay={(text) => pending.answer(one, text)} /></div>{/if}
						</div>
					{/if}
				</li>
			{/each}
			{#if rows < items.length}{#key rows}<li class="rest" aria-hidden="true" {@attach near(() => (rows += 12), 500)}></li>{/key}{/if}
		</ul>
	{/if}
</div>

<style>
	.page {
		display: flex;
		flex-direction: column;
		gap: 1rem;
		height: 100%;
		padding: 1.5rem 1.25rem 2rem;
		overflow-y: auto;

		&.tarjetas {
			overflow: hidden;
		}
		& > * {
			flex: none;
			width: min(100%, 42rem);
			margin-inline: auto;
		}
		& > :global(.deck) {
			flex: 1 1 0;
			width: min(100%, 26rem);
			min-height: 0;
		}
		& > :global(.deck.roomy) {
			width: min(100%, 32rem);
		}
	}
	/* El aviso de deshacer sale debajo de los botones, y no encima. */
	@media (width >= 48rem) and (height >= 40rem) {
		.page.tarjetas {
			padding-bottom: 4.25rem;
		}
	}
	@media (width < 48rem) {
		.page {
			gap: 0.75rem;
			/* Entre los botones y la barra cabe el aviso de deshacer, sin tapar nada. */
			padding: var(--plus-top) 1rem calc(var(--plus-foot) + 3.75rem);

			&.lista {
				padding-bottom: var(--plus-foot);
			}
			@media (height < 44rem) {
				padding-bottom: calc(var(--plus-foot) + 0.25rem);
			}
		}
	}
	/* Con el teclado abierto queda poco alto: es para la tarjeta y lo que se escribe. */
	@media (width < 48rem) and (height < 34rem) {
		.page.tarjetas {
			padding-bottom: 0.75rem;

			& header {
				display: none;
			}
		}
	}
	header {
		display: flex;
		align-items: center;
		gap: 0.375rem;
	}
	h1 {
		flex: 1;
	}
	.busy {
		display: flex;
		align-items: center;
		gap: 0.375rem;
		color: var(--color-muted);
		font-size: 0.875rem;
	}
	h1 span {
		margin-left: 0.625rem;
		color: var(--color-muted);
		font-weight: 500;
	}
	.kinds {
		display: flex;
		gap: 0.5rem;

		& button {
			display: flex;
			align-items: center;
			gap: 0.4375rem;
			height: 2.25rem;
			padding-inline: 0.875rem;
			border-radius: 999px;
			background-color: color-mix(in oklab, var(--color-ink) 6%, transparent);
			font-size: 0.875rem;
			font-weight: 500;
			cursor: pointer;

			&[aria-pressed='true'] {
				background-color: color-mix(in oklab, var(--accent) 24%, transparent);
			}
			&:focus-visible {
				outline: 2px solid var(--color-ink);
				outline-offset: 2px;
			}
		}
	}
	.none {
		display: grid;
		flex: 1;
		align-content: center;
		justify-items: center;
		gap: 1rem;
		padding-bottom: 3rem;

		& .faces {
			display: flex;
			gap: 0.375rem;
		}
	}
	.rest {
		height: 1px;
	}
	li + li:not(.rest) {
		border-top: 1px solid var(--color-line);
	}
	.row {
		display: flex;
		align-items: center;
		gap: 0.5rem;
		padding-right: 0.75rem;
	}
	.what {
		display: flex;
		flex: 1;
		align-items: center;
		gap: 0.875rem;
		min-width: 0;
		min-height: 4.25rem;
		padding: 0.625rem 0 0.625rem 1rem;
		text-align: left;
		cursor: pointer;
		outline-offset: -2px;

		& > span {
			flex: none;
		}
		& > div {
			min-width: 0;
		}
		& small {
			display: block;
			color: var(--color-muted);
			font-size: 0.8125rem;
			line-height: 1.125rem;
		}
		& b {
			color: var(--color-ink);
			font-weight: 600;

			&.tarde {
				color: var(--color-problem);
			}
		}
		& strong {
			display: -webkit-box;
			overflow: hidden;
			-webkit-box-orient: vertical;
			-webkit-line-clamp: 3;
			line-clamp: 3;
			font-size: 0.9375rem;
			font-weight: 500;
			line-height: 1.3125rem;
			overflow-wrap: anywhere;
		}
	}
	@media (width < 48rem) {
		.what strong {
			-webkit-line-clamp: 4;
			line-clamp: 4;
		}
		/* De quién es, qué y para dónde no caben en un renglón de teléfono. */
		.what small {
			display: -webkit-box;
			-webkit-box-orient: vertical;
			-webkit-line-clamp: 4;
			line-clamp: 4;
			white-space: normal;
		}
	}
	/* Abierta se lee entera. */
	.on .what small {
		display: block;
		white-space: normal;
	}
	.on .what strong {
		-webkit-line-clamp: unset;
		line-clamp: unset;
		font-weight: 600;
	}
	.row :global(.act) {
		display: grid;
		place-items: center;
		width: 2.75rem;
		height: 2.75rem;
		border-radius: 50%;
		background-color: color-mix(in oklab, var(--color-ink) 6%, transparent);
		cursor: pointer;
		transition: scale 140ms cubic-bezier(0.22, 1, 0.36, 1);
	}
	.row :global(.act:active) {
		scale: 0.9;
	}
	.row :global(.act:focus-visible) {
		outline: 2px solid var(--color-ink);
		outline-offset: 2px;
	}
	.row :global(.act.no) {
		background-color: color-mix(in oklab, var(--color-problem) 13%, transparent);
		color: var(--color-problem);
	}
	.row :global(.act.yes) {
		background-color: var(--accent);
		color: light-dark(#fff, var(--color-page));
	}
	.say {
		display: grid;
		gap: 0.75rem;
		padding: 0 1rem 1rem 4.125rem;
	}
	.say :global(.more) {
		justify-content: flex-start;
	}
	/* Debajo de la pregunta, a la altura de sus palabras. */
	.whole :global(.back) {
		min-height: 0;
		padding: 0 1rem 0.75rem 4.125rem;
	}
</style>
