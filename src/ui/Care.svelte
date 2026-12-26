<script lang="ts">
	import { firstOf } from '../crm/said';
	import { crm } from '../crm/crm.svelte';
	import type { Bot, Link, Owner } from '../crm/types';
	import Face from './Face.svelte';

	// Lo único que hace falta decidir de un canal: de quién son los chats nuevos, y qué hace el bot con los que lleva.
	let { bot, link, name }: { bot: Bot; link: Link; /** Cómo se llama el canal. */ name: string } = $props();
	const id = $props.id();

	const mine = $derived(crm.newOnes(link.channel));
	/** La persona, este bot, y los otros que ya están en el canal. */
	const people = $derived<{ id: Owner; name: string }[]>([{ id: 'yo', name: 'Tú' }, ...crm.data.bots.filter((one) => one.id === bot.id || one.links?.some((it) => it.channel === link.channel && it.inside))]);
	const ways = [
		{ value: 'lee', label: 'Solo leer', about: 'Registra lo que llega. Contestas tú.' },
		{ value: 'prepara', label: 'Leer y preparar la respuesta', about: 'La escribe y espera tu visto bueno.' },
		{ value: 'responde', label: 'Leer y responder', about: 'Contesta sin preguntarte.' }
	] as const;
	const has = $derived(crm.data.talks.flatMap((talk) => (talk.who === bot.id ? (crm.contact(talk.contact) ?? []) : [])).filter((one) => one.channel === link.channel).map((one) => firstOf(one.name)));
	const some = $derived(new Intl.ListFormat('es').format(has.length > 3 ? [...has.slice(0, 2), `${has.length - 2} más`] : has));
</script>

<div class="care">
	<fieldset>
		<legend>¿De quién son los chats nuevos?</legend>
		<div class="people">
			{#each people as one (one.id)}
				<label><input type="radio" class="sr-only" name="{id}-de" value={one.id} checked={mine === one.id} onchange={() => crm.giveNew(link.channel, one.id)} /><Face who={one.id} size={22} still /><span class="cut">{one.name}</span></label>
			{/each}
		</div>
	</fieldset>
	<fieldset>
		<legend>¿Qué hace {bot.name} en {name}?</legend>
		{#each ways as way (way.value)}
			<label class="way">
				<input type="radio" name="{id}-hace" value={way.value} checked={crm.mannerOf(link) === way.value} onchange={() => crm.manage(bot.id, link.channel, way.value)} />
				<span><strong>{way.label}</strong><span class="quiet">{way.about}</span></span>
			</label>
		{/each}
	</fieldset>
	<p class="quiet">
		{#if bot.paused}{bot.name} está en pausa: ahora no lee ni contesta.
		{:else if !link.on}Los chats de {name} los llevas tú.
		{:else}{has.length ? `Ahora lleva ${some}.` : 'Ahora no lleva ningún chat.'} Solo contesta los suyos; para otro, te pide permiso. Cambias quién lleva cada uno dentro del chat.{/if}
	</p>
</div>

<style>
	.care {
		display: grid;
		gap: 1.25rem;
		width: 100%;

		& > p {
			font-size: 0.8125rem;
			line-height: 1.25rem;
			text-wrap: pretty;
		}
	}
	fieldset {
		display: grid;
		gap: 0.375rem;
		min-width: 0;
	}
	legend {
		padding-bottom: 0.5rem;
		font-size: 0.875rem;
		font-weight: 600;
	}
	.people {
		display: flex;
		flex-wrap: wrap;
		gap: 0.375rem;

		& label {
			display: flex;
			align-items: center;
			gap: 0.5rem;
			min-height: 2.5rem;
			max-width: 100%;
			padding: 0.25rem 0.875rem 0.25rem 0.5rem;
			border: 1px solid var(--color-line);
			border-radius: 999px;
			font-size: 0.875rem;
			font-weight: 500;
			cursor: pointer;
		}
	}
	.way {
		display: grid;
		grid-template-columns: auto minmax(0, 1fr);
		gap: 0.625rem;
		padding: 0.625rem 0.75rem;
		border: 1px solid var(--color-line);
		border-radius: var(--round-md);
		cursor: pointer;

		& > span {
			display: grid;
		}
		& strong {
			font-size: 0.875rem;
			font-weight: 500;
		}
		& .quiet {
			font-size: 0.8125rem;
			line-height: 1.125rem;
		}
		& input {
			width: 1rem;
			height: 1rem;
			margin-top: 0.1875rem;
			accent-color: var(--color-ink);
		}
	}
	label {
		transition:
			background-color 180ms var(--ease-fluid),
			border-color 180ms var(--ease-fluid);

		&:hover {
			background-color: color-mix(in oklab, var(--color-ink) 3%, transparent);
		}
		&:has(:checked) {
			border-color: var(--color-ink);
			background-color: color-mix(in oklab, var(--color-ink) 6%, transparent);
		}
		&:has(:focus-visible) {
			outline: 2px solid var(--color-ink);
			outline-offset: 2px;
		}
	}
</style>
