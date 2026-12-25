<script lang="ts">
	import { ago, Button } from '@botzcore/ui';
	import ChevronLeft from '@lucide/svelte/icons/chevron-left';
	import { crm, type Unopened } from '../crm/crm.svelte';
	import { hour } from '../crm/said';
	import { at } from '../shell/route.svelte';
	import ChannelMark from './ChannelMark.svelte';
	import Face from './Face.svelte';
	import { lens } from './lens';
	import { shell } from './shell.svelte';

	// Alguien que escribió y cuyo chat aún no se ha abierto, porque está en la agenda y puede no ser un cliente: se ve lo último que
	// dijo, que sale en la lista sin abrirlo. Desde aquí se trae, y entonces sí queda como leído.
	let { one }: { one: Unopened } = $props();
	const paused = $derived(crm.bot(one.bot)?.paused);
</script>

<section class="talking" data-channel={one.channel} aria-label="Chat sin abrir de {one.name}">
	<header>
		<a {@attach shell.phone.current ? lens : undefined} class={['back', shell.phone.current ? 'round' : 'tool']} href={at('/conversaciones')} aria-label="Volver a las conversaciones" onclick={(event) => shell.back(event)}><ChevronLeft size={shell.phone.current ? 24 : 18} strokeWidth={1.75} /></a>
		<div class={['person', { glass: shell.phone.current }]}>
			<Face who="cliente" name={one.name} size={shell.phone.current ? 36 : 40} />
			<span><strong class="cut">{one.name}</strong><span class="quiet cut">{one.channel}</span></span>
		</div>
	</header>
	<div class="wall">
		<div class="thread">
			<div class="lines" role="log" aria-label="Lo último que dijo">
				{#if one.at}<p class="day">{ago(one.at, crm.now)}</p>{/if}
				{#if one.said}<div class="run"><div class="line"><div class="bubble tail"><div class="words">{one.said}{#if one.at}<span class="meta figures"><time datetime={new Date(one.at).toISOString()}>{hour(one.at)}</time></span>{/if}</div></div></div></div>{/if}
			</div>
		</div>
		<div class="fetch">
			{#if one.group}
				<p>Es un grupo. Plus solo registra chats con una persona.</p>
			{:else if one.wanted}
				<p role="status"><ChannelMark channel={one.channel} size={18} /> Trayendo la conversación…</p>
			{:else}
				<p>{one.why || `Esto es lo que se ve sin abrir el chat. Al traerlo podrás leerlo entero y responder, y ${one.channel} lo marcará como leído.`}</p>
			{/if}
			{#if !one.wanted}
				<div class="does">
					<Button size="small" look="plain" label="No mostrarlo más" onclick={() => crm.ignore(one.bot, one.channel, one.name)} />
					{#if !one.group}<Button size="small" look="primary" label="Traer la conversación" disabled={paused} title={paused ? `${crm.nameOf(one.bot)} está en pausa` : undefined} onclick={() => crm.bring(one.bot, one.channel, one.name)} />{/if}
				</div>
			{/if}
		</div>
	</div>
</section>

<style>
	.person {
		cursor: default;
	}
	.fetch {
		display: grid;
		justify-items: center;
		gap: 0.75rem;
		margin: 0.25rem 0.75rem max(0.75rem, var(--gutter-foot, 0px));
		padding: 0.875rem 1rem;
		border-radius: 1.125rem;
		background-color: var(--color-card);
		box-shadow: 0 1px 2px rgb(0 0 0 / 0.08);
		font-size: 0.875rem;
		line-height: 1.25rem;
		text-align: center;
		text-wrap: pretty;

		& p {
			display: flex;
			align-items: center;
			gap: 0.5rem;
			max-width: 32rem;
		}
	}
	.does {
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		gap: 0.5rem;
	}
</style>
