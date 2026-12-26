<script lang="ts">
	import { ago, Button, TextInput } from '@botzcore/ui';
	import List from '@lucide/svelte/icons/list-checks';
	import Plus from '@lucide/svelte/icons/plus';
	import X from '@lucide/svelte/icons/x';
	import { untrack } from 'svelte';
	import { crm } from '../crm/crm.svelte';
	import type { Bot, Link, Reads } from '../crm/types';
	import { plain } from './plain';

	// Por dónde empieza un bot en un canal, y qué chats puede abrir. Abrir uno lo marca como leído, y la cuenta puede ser la personal: por
	// eso no abre ninguno hasta que la persona lo diga aquí. Para elegir entre lo pendiente, se trae la lista sin abrir nada.
	let { bot, link, name, onclose }: { bot: Bot; link: Link; /** Cómo se llama el canal. */ name: string; /** Al terminar, o al dejarlo como estaba. */ onclose?: () => void } = $props();

	const had = untrack(() => link.reads);
	let what = $state<Reads['what']>(had?.what ?? 'nuevos');
	let chats = $state<string[]>([...(had?.chats ?? [])]);
	let typed = $state('');
	const id = $props.id();

	const ways = $derived([
		{ value: 'nuevos', label: 'Empezar desde ahora', about: link.channel === 'Zeller' ? 'Trae todo lo que llegue desde ahora, también lo que conteste la IA de Zeller.' : link.channel === 'WhatsApp' ? 'Abre lo que escriban desde ahora los números sin guardar y los clientes que ya están aquí. A quien tengas guardado en tu agenda no lo abre: te lo enseña para que decidas.' : `Abre todo lo que llegue desde ahora: en ${name} no se distingue a un cliente de alguien que conoces. Si es tu cuenta personal, elige mejor los chats.` },
		{ value: 'elegidos', label: 'Solo los chats que yo elija', about: `No abre ningún otro, ni siquiera si llega algo nuevo.${link.channel === 'Zeller' ? '' : ' Es lo mejor para una cuenta personal.'}` }
	] as const);
	const pending = $derived(link.pending?.chats ?? []);
	const has = (one: string) => chats.some((it) => plain(it) === plain(one));
	/** Los que se añadieron a mano, o de antes: los que no salen en la lista de pendientes. */
	const others = $derived(chats.filter((one) => !pending.some((it) => plain(it.name) === plain(one))));
	const every = $derived(pending.length > 0 && pending.every((one) => has(one.name)));

	const remove = (one: string) => (chats = chats.filter((it) => plain(it) !== plain(one)));
	function all() {
		if (every) for (const one of pending) remove(one.name);
		else for (const one of pending) if (!has(one.name)) chats.push(one.name);
	}
	function add() {
		const news = typed.split(/[\n,;]+/).map((one) => one.trim().replace(/\s+/g, ' ')).filter(Boolean);
		for (const one of news) if (!has(one)) chats.push(one);
		typed = '';
	}
	const nobody = $derived(what === 'elegidos' && !chats.length && !typed.trim());
	function start(event: SubmitEvent) {
		event.preventDefault();
		if (nobody) return;
		add();
		crm.reach(bot.id, link.channel, what, $state.snapshot(chats));
		onclose?.();
	}
</script>

<form class="reach" onsubmit={start}>
	<fieldset>
		<legend>¿Por dónde empieza {bot.name}?</legend>
		<p class="quiet">{link.channel === 'Zeller' ? 'Leer aquí no marca nada como leído en Zeller. Si escribes desde Plus, tomas el chat y la IA de Zeller deja de contestarle.' : `Al abrir un chat, ${name} lo marca como leído.`}{had ? '' : ' Hasta que elijas, no abre ninguno.'}</p>
		{#each ways as way (way.value)}
			<label class="way">
				<input type="radio" name="{id}-que" value={way.value} bind:group={what} />
				<span><strong>{way.label}</strong><span class="quiet">{way.about}</span></span>
			</label>
		{/each}
	</fieldset>

	{#snippet picking()}
		{#if !link.pending}
			<div class="bring">
				<p class="quiet">Mira la lista de {name} y te dice quién tiene mensajes sin leer. No abre ningún chat.</p>
				<Button size="small" look="bordered" icon={List} label="Ver los pendientes" disabled={bot.paused} onclick={() => crm.list(bot.id, link.channel)} />
			</div>
		{:else}
			<div class="top">
				<p class="quiet">{pending.length ? `${pending.length === 1 ? 'Un chat' : `${pending.length} chats`} sin leer, vistos ${ago(link.pending.at, crm.now)}.` : 'No hay chats sin leer.'}</p>
				{#if pending.length > 1}<Button size="small" label={every ? 'Quitar todos' : 'Marcar todos'} onclick={all} />{/if}
				<Button size="small" label="Volver a mirar" disabled={bot.paused} onclick={() => crm.list(bot.id, link.channel)} />
			</div>
			{#if pending.length}
				<ul class="pending">
					{#each pending as one (one.name)}
						<li>
							<label>
								<input type="checkbox" checked={has(one.name)} onchange={(event) => (event.currentTarget.checked ? chats.push(one.name) : remove(one.name))} />
								<span class="cut">{one.name}</span>
								{#if one.when}<span class="quiet">{one.when}</span>{/if}
								<span class="unread figures" aria-label="{one.unread} sin leer">{one.unread}</span>
							</label>
						</li>
					{/each}
				</ul>
			{/if}
		{/if}
		{#if others.length}
			<ul class="others">
				{#each others as one (one)}
					<li><span class="cut">{one}</span><button type="button" aria-label="Quitar a {one}" onclick={() => remove(one)}><X size={14} strokeWidth={2} /></button></li>
				{/each}
			</ul>
		{/if}
		<div class="add">
			<TextInput label="Nombre o número de otro chat" inline bind:value={typed} placeholder="Añadir otro por su nombre o número" autocomplete="off" onkeydown={(event) => event.key === 'Enter' && typed.trim() && (event.preventDefault(), add())} />
			<Button size="small" look="bordered" icon={Plus} label="Añadir" disabled={!typed.trim()} onclick={add} />
		</div>
	{/snippet}
	{#if what === 'elegidos'}
		<fieldset>
			<legend>Qué chats abre</legend>
			{@render picking()}
		</fieldset>
	{:else}
		<details open={chats.length > 0 || !!link.pending}>
			<summary>Traer también algún chat de antes</summary>
			<div class="picking">{@render picking()}</div>
		</details>
	{/if}

	<div class="end">
		{#if onclose}<Button size="small" label="Cancelar" onclick={onclose} />{/if}
		<Button size={onclose ? 'small' : undefined} look="primary" type="submit" label={bot.paused ? 'Guardar' : had ? 'Guardar y leer' : 'Empezar a leer'} disabled={nobody} />
	</div>
	{#if bot.paused}<p class="quiet">{bot.name} está en pausa: no lee nada hasta que lo actives en sus ajustes.</p>{/if}
</form>

<style>
	.reach {
		display: grid;
		gap: 1.25rem;
		width: 100%;
		text-align: left;
	}
	fieldset {
		display: grid;
		gap: 0.5rem;
		min-width: 0;
	}
	.picking {
		display: grid;
		gap: 0.5rem;
		padding-top: 0.5rem;
	}
	summary {
		font-size: 0.875rem;
		font-weight: 500;
		cursor: pointer;
	}
	legend {
		padding-bottom: 0.25rem;
		font-size: 0.9375rem;
		font-weight: 600;
	}
	.way {
		display: grid;
		grid-template-columns: auto minmax(0, 1fr);
		gap: 0.75rem;
		padding: 0.75rem 0.875rem;
		border: 1px solid var(--color-line);
		border-radius: var(--round-lg);
		cursor: pointer;

		&:has(:checked) {
			border-color: var(--color-ink);
			background-color: color-mix(in oklab, var(--color-ink) 4%, transparent);
		}
		&:has(:focus-visible) {
			outline: 2px solid var(--color-ink);
			outline-offset: 2px;
		}
		& > span {
			display: grid;
			gap: 0.125rem;
			text-wrap: pretty;
		}
		& strong {
			font-size: 0.875rem;
			font-weight: 600;
		}
	}
	[type='radio'],
	[type='checkbox'] {
		flex: none;
		width: 1.125rem;
		height: 1.125rem;
		margin-top: 0.0625rem;
		accent-color: var(--accent, var(--color-ink));
		outline: none;
	}
	.bring {
		display: grid;
		justify-items: start;
		gap: 0.625rem;
	}
	.top {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.25rem;

		& p {
			flex: 1 1 8rem;
		}
	}
	.pending {
		max-height: 17rem;
		border: 1px solid var(--color-line);
		border-radius: var(--round-lg);
		overflow-y: auto;

		& li + li {
			border-top: 1px solid var(--color-line);
		}
		& label {
			display: flex;
			align-items: center;
			gap: 0.75rem;
			min-height: 2.75rem;
			padding-inline: 0.875rem;
			font-size: 0.875rem;
			cursor: pointer;

			&:hover {
				background-color: color-mix(in oklab, var(--color-ink) 4%, transparent);
			}
			&:has(:focus-visible) {
				outline: 2px solid var(--color-ink);
				outline-offset: -2px;
			}
		}
		& .cut {
			flex: 1;
			min-width: 0;
		}
	}
	.unread {
		min-width: 1.375rem;
		padding-inline: 0.375rem;
		border-radius: 999px;
		background-color: color-mix(in oklab, var(--color-ink) 9%, transparent);
		font-size: 0.75rem;
		font-weight: 600;
		line-height: 1.375rem;
		text-align: center;
	}
	.others {
		display: flex;
		flex-wrap: wrap;
		gap: 0.375rem;

		& li {
			display: flex;
			align-items: center;
			max-width: 100%;
			min-height: 2rem;
			padding-left: 0.75rem;
			border-radius: 999px;
			background-color: color-mix(in oklab, var(--color-ink) 8%, transparent);
			font-size: 0.875rem;
		}
		& button {
			display: grid;
			place-items: center;
			width: 2rem;
			height: 2rem;
			border-radius: 999px;
			cursor: pointer;

			&:focus-visible {
				outline: 2px solid var(--color-ink);
				outline-offset: -2px;
			}
		}
	}
	.add {
		display: flex;
		align-items: center;
		gap: 0.5rem;

		& :global(input) {
			flex: 1;
			min-width: 0;
		}
	}
	.end {
		display: flex;
		flex-wrap: wrap;
		justify-content: flex-end;
		gap: 0.5rem;
	}
</style>
