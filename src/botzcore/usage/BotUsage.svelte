<script lang="ts">
	import { Meter } from '@botzcore/ui';
	import { getGo } from '#lib/go.ts';
	import Link from '#lib/components/Link.svelte';
	import { getSeeing, titleOf } from '#lib/seen.svelte.ts';
	import type { Bot, Talk } from '../../kit.ts';
	import { contextOf, cost, count, valid } from './usage.ts';

	let { bot, talk }: { bot: Bot; talk?: Talk } = $props();
	const go = getGo();
	const seeing = getSeeing();
	let loaded = $state.raw<{ bot: string; session: string; cost?: number; context?: ReturnType<typeof contextOf> }>();
	const shown = $derived(seeing.open && loaded?.bot === bot.id && loaded?.session === talk?.session ? loaded : undefined);
	const context = $derived(shown?.context);
	const busy = $derived(talk?.replying !== undefined);

	$effect(() => {
		const id = bot.id;
		const session = talk?.session;
		if (!seeing.open || !session || !talk?.read || busy) return;
		// Se vuelve a leer cuando termina una respuesta o el bot cambia de cuenta o modelo.
		void talk.spoken.at(-1)?.at;
		void bot.body;
		void bot.model;
		let active = true;
		let next: NonNullable<typeof loaded> = { bot: id, session };
		const show = (patch: Partial<typeof next>) => {
			if (!active) return;
			next = { ...next, ...patch };
			loaded = next;
		};
		void go.talks.cost(id, session).then(
			(value) => show({ cost: valid(value) && value > 0 ? value : undefined }),
			() => show({ cost: undefined })
		);
		void go.talks.context(id, session).then(
			(filled) => show({ context: contextOf(filled) }),
			() => show({ context: undefined })
		);
		return () => { active = false; };
	});
</script>

<section class="grid gap-2 border-b border-line pb-3 text-sm">
	<div class="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
		<h4 class="font-medium">Consumo</h4>
		<Link to="ajustes/consumo" class="text-xs text-muted underline">Ver todo</Link>
	</div>
	{#if talk && (shown?.cost !== undefined || context)}
		<p class="wrap-anywhere text-xs text-muted">{titleOf(talk)}{#if busy} · Antes de esta respuesta{/if}</p>
		<dl class="grid gap-2">
			{#if shown?.cost !== undefined}
				<div class="flex flex-wrap justify-between gap-x-3">
					<dt>Costo registrado</dt>
					<dd class="tabular-nums">{cost(shown.cost)}</dd>
				</div>
			{/if}
			{#if context}
				<div class="grid gap-1">
					<div class="flex flex-wrap justify-between gap-x-3">
						<dt>{context.fresh ? 'Contexto inicial' : 'Contexto'}</dt>
						<dd class="tabular-nums">
							{#if context.used !== undefined}
								{count(context.used)}{#if context.window} de {count(context.window)}{/if} tokens
							{:else if context.window}
								Hasta {count(context.window)} tokens
							{/if}
						</dd>
					</div>
					{#if context.used !== undefined && context.window}
						<Meter value={Math.min(1, context.used / context.window)} label="Contexto ocupado" toned />
					{/if}
				</div>
			{/if}
		</dl>
	{/if}
</section>
