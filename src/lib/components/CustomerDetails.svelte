<script lang="ts">
	import ArrowRight from '@lucide/svelte/icons/arrow-right';
	import type { Customer as Profile } from '#lib/customers.ts';
	import { when } from '#lib/seen.svelte.ts';
	import { talkKey, talkPath } from '#lib/talk-path.ts';
	import BotFace from './BotFace.svelte';
	import Customer from './Customer.svelte';
	import Link from './Link.svelte';
	import Via from './Via.svelte';

	let { customer, heading = $bindable() }: { customer: Profile; heading?: HTMLHeadingElement } = $props();
	const { via, conversations } = $derived(customer);
	const date = new Intl.DateTimeFormat('es-CO', { dateStyle: 'medium' });
	const dateTime = new Intl.DateTimeFormat('es-CO', { dateStyle: 'medium', timeStyle: 'short' });
</script>

<div class="profile">
	<header class="identity">
		<Customer {via} size={56} />
		<div class="min-w-0">
			<h2 class="wrap-anywhere text-xl font-semibold" tabindex="-1" bind:this={heading}>{via.name}</h2>
			<p class="wrap-anywhere text-sm text-muted"><Via {via} />{via.handle ? ` · ${via.handle}` : ''}</p>
		</div>
	</header>

	<dl class="facts">
		<div>
			<dt>{customer.bots.length === 1 ? 'Le atiende' : 'Le atienden'}</dt>
			<dd class="tenders">
				{#each customer.bots as bot (bot.id)}
					<Link to={`bots/${bot.id}`} class="inline-flex min-w-0 items-center gap-1.5 hover:underline">
						<BotFace {bot} size={20} />
						<span class="wrap-anywhere">{bot.name}</span>
					</Link>
				{/each}
			</dd>
		</div>
		<div>
			<dt>Escribió por primera vez</dt>
			<dd><time datetime={new Date(customer.firstAt).toISOString()}>{date.format(customer.firstAt)}</time></dd>
		</div>
		<div>
			<dt>Su último mensaje</dt>
			<dd><time datetime={new Date(customer.last.at).toISOString()}>{dateTime.format(customer.last.at)}</time></dd>
		</div>
		<div>
			<dt>Mensajes</dt>
			<dd>{customer.received} recibidos{customer.sent === undefined ? '' : ` · ${customer.sent} enviados`}</dd>
		</div>
	</dl>

	<section class="history">
		<h3 class="text-base font-semibold">Conversaciones</h3>
		<ul>
			{#each conversations as { talk, bot, last, pending } (talkKey(talk))}
				<li>
					<div class="min-w-0">
						<p class="wrap-anywhere font-medium">{talk.via.name === via.name ? '' : `${talk.via.name} · `}{bot.name}{' · '}<time datetime={new Date(last.at).toISOString()}>{when(last.at)}</time></p>
						<p class="preview text-muted" title={last.text}>{last.text}</p>
						{#if pending}<span class="chip chip-warn mt-1">Por aprobar</span>{/if}
					</div>
					<Link to={talkPath(talk)} class="btn" aria-label={`Abrir en la bandeja la conversación con ${talk.via.name} que atiende ${bot.name}`}>Abrir en la bandeja <ArrowRight class="size-4" /></Link>
				</li>
			{/each}
		</ul>
	</section>
</div>

<style>
	.profile { max-width: 42rem; }

	.identity {
		display: flex;
		align-items: center;
		gap: 0.875rem;
		padding-block: 0.5rem 1.25rem;
	}

	.facts > div {
		display: flex;
		flex-wrap: wrap;
		justify-content: space-between;
		gap: 0.25rem 1rem;
		padding-block: 0.625rem;
		border-top: 1px solid var(--color-line);
	}

	dt {
		color: var(--color-muted);
		font-size: 0.875rem;
	}

	dd { min-width: 0; }

	.tenders {
		display: flex;
		flex-wrap: wrap;
		gap: 0.375rem 0.75rem;
	}

	.history { margin-top: 1.25rem; }
	.history h3 { margin-bottom: 0.5rem; }

	.history li {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: 0.625rem 1rem;
		padding-block: 0.75rem;
		border-top: 1px solid var(--color-line);
	}

	.history li > div { flex: 1 1 12rem; }

	.preview {
		overflow: hidden;
		display: -webkit-box;
		-webkit-box-orient: vertical;
		-webkit-line-clamp: 2;
		line-clamp: 2;
		overflow-wrap: anywhere;
	}
</style>
