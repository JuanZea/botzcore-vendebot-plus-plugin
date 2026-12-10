<script lang="ts">
	import X from '@lucide/svelte/icons/x';
	import BotFace from '#lib/components/BotFace.svelte';
	import Link from '#lib/components/Link.svelte';
	import { dayOf, when } from '#lib/seen.svelte.ts';
	import Customer from './Customer.svelte';
	import Via from './Via.svelte';
	import type { Bot, Talk } from '../../kit.ts';

	// El perfil de un cliente, junto a su conversación: quién es (su foto y su nombre, como los trae el canal), por
	// dónde escribe, quién le atiende y cuánto se ha hablado con él. Lo que se sabe de él es lo que el plugin del canal
	// dijo y lo que hay en la conversación: nada más se guarda de un cliente todavía.
	type Props = { talk: Talk; bot: Bot; onbot: () => void; onclose: () => void };
	let { talk, bot, onbot, onclose }: Props = $props();
	const via = $derived(talk.via!);

	const theirs = $derived(via.thread.filter((line) => line.from === 'customer'));
	const ours = $derived(via.thread.filter((line) => line.from !== 'customer'));
	const last = $derived(theirs.at(-1));
</script>

<aside class="panel" aria-label="Perfil de {via.name}">
	<div class="flex items-center justify-end px-3 pt-3">
		<button class="icon-btn" onclick={onclose} aria-label="Cerrar el panel" title="Cerrar"><X class="size-4" /></button>
	</div>

	<div class="who">
		<Customer {via} size={84} />
		<p class="name">{via.name}</p>
		<p class="how"><Via {via} />{via.handle ? ` · ${via.handle}` : ''}</p>
	</div>

	<dl class="facts">
		<div class="fact">
			<dt>Le atiende</dt>
			<dd>
				<button class="tender" onclick={onbot} title="Ver a {bot.name}">
					<BotFace {bot} size={20} />
					<span class="truncate">{bot.name}</span>
				</button>
			</dd>
		</div>
		<div class="fact">
			<dt>Escribió por primera vez</dt>
			<dd>{dayOf(talk.created)}</dd>
		</div>
		{#if last}
			<div class="fact">
				<dt>Su último mensaje</dt>
				<dd>{when(last.at)}</dd>
			</div>
		{/if}
		<div class="fact">
			<dt>Mensajes</dt>
			<dd>{theirs.length} suyos · {ours.length} enviados</dd>
		</div>
		{#if via.suggested}
			<div class="fact">
				<dt>Por contestar</dt>
				<dd>{bot.name} propone una respuesta</dd>
			</div>
		{/if}
	</dl>

	<div class="foot">
		<Link to={via.plugin} class="btn w-full justify-center">Abrir {via.label}</Link>
	</div>
</aside>

<style>
	.panel {
		display: flex;
		flex-direction: column;
		height: 100%;
		min-width: 0;
		min-height: 0;
		border-radius: var(--radius);
		background: var(--color-card);
		box-shadow: var(--paper);
		overflow: clip;
	}

	.who {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.375rem;
		padding: 0.25rem 1rem 1.25rem;
		text-align: center;
	}

	.name {
		max-width: 100%;
		margin-top: 0.375rem;
		overflow: hidden;
		font-size: 1.125rem;
		font-weight: 600;
		letter-spacing: -0.01em;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.how {
		color: var(--color-muted);
		font-size: 0.875rem;
	}

	/* Lo que se sabe de él: cada cosa, su nombre tenue y lo que es. */
	.facts {
		display: flex;
		flex: 1;
		flex-direction: column;
		min-height: 0;
		padding-inline: 0.75rem;
		overflow-y: auto;
	}

	.fact {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 0.75rem;
		min-height: 2.5rem;
		padding-block: 0.375rem;
		border-top: 1px solid var(--color-line);
	}

	dt {
		flex: none;
		color: var(--color-muted);
		font-size: 0.875rem;
	}

	dd {
		min-width: 0;
		overflow: hidden;
		text-align: right;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.tender {
		display: inline-flex;
		align-items: center;
		gap: 0.375rem;
		max-width: 100%;
		padding: 0.125rem 0.5rem 0.125rem 0.125rem;
		border-radius: 999px;
		cursor: pointer;
		transition: background-color 180ms var(--ease-fluid);
	}

	.tender:hover {
		background: color-mix(in oklab, var(--color-ink) 6%, transparent);
	}

	.foot {
		flex: none;
		padding: 0.75rem;
	}
</style>
