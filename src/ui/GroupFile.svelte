<script lang="ts">
	import { ago } from '@botzcore/ui';
	import { crm } from '../crm/crm.svelte';
	import { date } from '../crm/said';
	import type { Contact } from '../crm/types';
	import Face from './Face.svelte';
	import PersonHead from './PersonHead.svelte';
	import TalkLink from './TalkLink.svelte';

	// Un grupo del canal: no es un cliente. Aquí se dice qué bots pueden preguntar en él, y si lo hacen sin pedir permiso.
	let { contact, onshut }: { contact: Contact; onshut: () => void } = $props();
	const asks = $derived(contact.group?.asks ?? []);
	const waiting = $derived((crm.data.asked ?? []).filter((one) => one.group === contact.id && Date.now() - one.at < 3 * 86_400_000));
	const flip = (id: string, on: boolean) => crm.letAsk(contact.id, { asks: on ? [...asks, id] : asks.filter((one) => one !== id) });
</script>

<PersonHead {contact} said="Grupo de {contact.channel}" {onshut} />

<div class="file-body">
	<TalkLink {contact} />

	<section class="file-part asks">
		<h3>Quién puede preguntar aquí</h3>
		<p class="quiet">Cuando a un bot le falte un dato para contestarle a un cliente, lo pregunta en este grupo y sigue con lo que le digan. Elige solo grupos de gente del negocio.</p>
		{#each crm.data.bots as bot (bot.id)}
			<label><Face who={bot.id} size={28} still /><span class="cut">{bot.name}</span><input type="checkbox" checked={asks.includes(bot.id)} onchange={(event) => flip(bot.id, event.currentTarget.checked)} /></label>
		{:else}<p class="quiet">Aún no tienes bots.</p>{/each}
		{#if asks.length}
			<label class="alone"><span><strong>Preguntar sin pedirme permiso</strong><span class="quiet">Si no lo marcas, ves cada pregunta antes de que salga.</span></span><input type="checkbox" checked={!!contact.group?.alone} onchange={(event) => crm.letAsk(contact.id, { alone: event.currentTarget.checked })} /></label>
		{/if}
	</section>

	{#if waiting.length}
		<section class="file-part">
			<h3>Preguntas abiertas</h3>
			<ul class="open-asks">
				{#each waiting as one (one.id)}
					<li><Face who={one.bot} size={20} still /><span>{crm.talkOf(contact.id)?.said.find((it) => it.id === one.said)?.text ?? 'Una pregunta'}<span class="quiet">{[crm.contact(one.contact)?.name && `Por ${crm.contact(one.contact)!.name}`, ago(one.at, Date.now())].filter(Boolean).join(', ')}</span></span></li>
				{/each}
			</ul>
		</section>
	{/if}
	<dl class="settings-facts"><div><dt>Aquí desde</dt><dd>{date(contact.since)}</dd></div></dl>
</div>

<style>
	.asks {
		display: grid;
		gap: 0.25rem;
		& > .quiet {
			margin-bottom: 0.5rem;
		}
		label {
			display: flex;
			align-items: center;
			gap: 0.75rem;
			min-height: 2.75rem;
			cursor: pointer;
		}
		label > span:not(.alone) {
			flex: 1;
			min-width: 0;
		}
		input {
			flex: none;
			width: 1.125rem;
			height: 1.125rem;
			accent-color: var(--color-ink);
		}
	}
	.alone {
		margin-top: 0.375rem;
		padding-top: 0.625rem;
		border-top: 1px solid var(--color-line);
		strong,
		.quiet {
			display: block;
		}
		strong {
			font-weight: 500;
		}
	}
	.open-asks {
		display: grid;
		gap: 0.75rem;
		li {
			display: flex;
			gap: 0.625rem;
			overflow-wrap: anywhere;
		}
		li > span:last-child {
			min-width: 0;
		}
		.quiet {
			display: block;
		}
	}
	dl {
		margin-top: 1.5rem;
	}
</style>
