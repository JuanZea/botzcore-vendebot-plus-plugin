<script lang="ts">
	import { untrack } from 'svelte';
	import { Companion, Input, Presence, Thread } from '@botzcore/ui';
	import LoaderCircle from '@lucide/svelte/icons/loader-circle';
	import Inbox from '#lib/components/Inbox.svelte';
	import Link from '#lib/components/Link.svelte';
	import { getGo } from '#lib/go.ts';
	import { codexName, efforts, getModels, modelOf, ofCodex } from '#lib/models.svelte.ts';
	import { getReady } from '#lib/ready.svelte.ts';
	import { faceOf } from '#lib/seen.svelte.ts';
	import type { Bot, Effort, Talk } from '../../kit.ts';
	import { modelAs } from '../../botzcore/chat/models.ts';
	import Options from '../../botzcore/chat/Options.svelte';

	// Una conversación con un bot, como en botzcore: lo dicho (Thread), el bot sobre la caja (Companion), que actúa lo que
	// pasa (Presence), la caja de escribir (Input) y, bajo ella, con qué responde (ModelEffort). Las piezas son las de
	// botzcore (@botzcore/ui); lo dicho y la respuesta llegan del motor, por Vendebot.
	let { talk, bot }: { talk: Talk; bot: Bot } = $props();
	const go = getGo();
	const models = getModels();
	// Con qué cuerpo responde: el que eligió, o el primero que haya. Codex responde con su propio modelo, y de él solo
	// se elige cuánto piensa.
	const ready = getReady();
	const replier = $derived(ready.bodies?.find((one) => one.id === bot.body) ?? ready.bodies?.[0]);
	const codex = $derived(replier?.harness === 'codex');
	$effect(() => models.ask(replier?.id));
	// Los de Codex, con el que tiene puesto aunque no esté entre ellos; sin ninguno suyo, responde con su habitual.
	const codexModels = $derived.by(() => {
		const listed = models.codex(replier?.id).map(({ alias, name }) => ({ id: alias, name }));
		return listed.some((one) => one.id === bot.model) ? listed : [{ id: bot.model, name: ofCodex(bot.model) ? codexName(bot.model) : 'Codex' }, ...listed];
	});

	// Los de cada cuenta que hay, para saber con cuál responde si se le cambia de cuenta.
	$effect(() => {
		for (const one of ready.bodies ?? []) models.ask(one.id);
	});
	/** Pasa a responder como otra cuenta, como en botzcore: con el modelo que tiene, si esa cuenta lo ofrece, o con el habitual de su programa. */
	async function move(body: string) {
		const to = ready.bodies?.find((one) => one.id === body);
		const otherwise = to && models.told(body) ? modelAs(models.catalog(body, to.harness), to.harness, bot.model, models.hidden) : undefined;
		await go.bots.body(bot.id, body);
		if (otherwise && otherwise !== bot.model) await go.bots.model(bot.id, otherwise);
	}

	const face = $derived(faceOf(bot));
	const presence = new Presence();
	$effect(() => presence.attend());

	// Lo escrito es de cada conversación: al cambiar de una a otra empieza vacío.
	let text = $state('');
	let problem = $state('');
	$effect(() => {
		void talk.session;
		untrack(() => {
			text = '';
			problem = '';
		});
	});

	// Lo que la respuesta está haciendo, para el bot sobre la caja: pensando hasta sus primeras palabras, luego hablando.
	let answering = false;
	let stopped = false;
	$effect(() => {
		const reply = talk.replying;
		if (reply !== undefined) {
			answering = true;
			presence.at = reply ? 'talking' : 'thinking';
		} else if (answering) {
			answering = false;
			presence.ended(talk.why ? 'failed' : stopped ? 'stopped' : 'complete');
			stopped = false;
		}
	});

	const busy = $derived(talk.replying !== undefined);

	// Cuánto lleva contestando, dicho bajo la caja mientras lo hace: Codex entrega su respuesta entera, al terminar, y
	// hasta entonces no hay texto que la anuncie.
	let waited = $state(0);
	$effect(() => {
		if (!busy) return;
		const began = Date.now();
		waited = 0;
		const ticking = setInterval(() => (waited = Math.round((Date.now() - began) / 1000)), 1000);
		return () => clearInterval(ticking);
	});

	async function send() {
		const said = text.trim();
		if (!said || busy) return;
		text = '';
		problem = '';
		presence.sent();
		presence.at = 'waiting';
		try {
			await go.talks.say(talk.bot, talk.session, said);
		} catch (wrong) {
			text = said;
			problem = wrong instanceof Error ? wrong.message : 'No se pudo enviar.';
			presence.ended('failed');
		}
	}

	async function stop() {
		stopped = true;
		try {
			await go.talks.stop(talk.bot, talk.session);
		} catch (wrong) {
			problem = wrong instanceof Error ? wrong.message : 'No se pudo parar.';
		}
	}

	// Lo que impide que conteste es casi siempre que no hay con qué: se arregla en Ajustes.
	const unanswered = $derived(talk.why ?? problem);
	const settles = $derived(/cuerpo|sesión|instalado/i.test(unanswered));
</script>

<!-- La de un canal (lo que un cliente escribe por WhatsApp) se lee y se contesta como en una bandeja de entrada. -->
{#if talk.via}
<Inbox {talk} {bot} />
{:else}
<div class="chat">
	<section class="said">
		{#if !talk.read}
			<p class="m-auto text-muted">Trayendo la conversación…</p>
		{:else}
			<Thread messages={talk.spoken} replying={talk.replying} {presence}>
				{#snippet empty()}Escríbele a {bot.name} como lo haría un cliente, para ver cómo vende.{/snippet}
			</Thread>
		{/if}
	</section>
	<footer>
		<form
			onsubmit={(event) => {
				event.preventDefault();
				if (busy) void stop();
				else void send();
			}}
		>
			<Companion {presence} look={face.avatar} seed={face.seed} />
			<Input {presence} bind:text {busy} onsend={() => void send()} placeholder="Escríbele como un cliente…" />
		</form>
		<!-- Lo que no se pudo, bajo la caja, como el error de un campo: sobre ella está el bot, que se pasea por su canto. -->
		{#if unanswered}
			<p class="wrong" role="alert">
				{unanswered}
				{#if settles}<Link to="ajustes/proveedores" class="underline">Ir a Ajustes</Link>{/if}
			</p>
		{/if}
		<div class="under">
			{#if busy}
				<span class="status" role="status">
					<LoaderCircle class="size-3.5 shrink-0" />
					<span class="truncate">{talk.replying ? 'Escribiendo' : codex ? 'Codex está respondiendo' : 'Pensando'}</span>
					{#if waited >= 3}<span class="tabular-nums text-muted" aria-hidden="true">{waited} s</span>{/if}
				</span>
			{:else}
				<span class="truncate text-xs text-muted">Responde {bot.name}</span>
			{/if}
			<!-- Con qué responde, cuánto piensa y como qué cuenta: el mismo control que en botzcore (botzcore/chat/Options.svelte). -->
			<Options
				model={bot.model}
				catalog={models.catalog(replier?.id, replier?.harness ?? 'claude')}
				bodies={ready.bodies ?? []}
				body={replier}
				hidden={models.hidden}
				effort={bot.effort}
				onchoose={(model) => go.bots.model(bot.id, model)}
				onthink={(effort) => go.bots.effort(bot.id, effort as Effort)}
				onhide={(hidden) => models.hide(hidden)}
				onbody={move}
			/>
		</div>
	</footer>
</div>
{/if}

<style>
	.chat {
		display: grid;
		grid-template: minmax(0, 1fr) auto / minmax(0, 1fr);
		height: 100%;
		min-height: 0;
	}

	/* Lo dicho ocupa lo que hay sobre la caja y se desplaza dentro, con sitio al final para el bot sobre la caja. */
	.said {
		display: flex;
		flex-direction: column;
		min-height: 0;
		--thread-end: 3.5rem;
		--thread-side: 0.75rem;
	}

	.said :global(.thread) {
		flex: 1;
	}

	footer {
		padding: 0 0.75rem 0.5rem;
	}

	.under {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 0.75rem;
		min-height: 1.75rem;
		padding: 0.25rem 0.5rem 0;
	}

	/* Que está contestando, y cuánto lleva: a la vista, mientras no hay texto que lo diga. */
	.status {
		display: flex;
		align-items: center;
		gap: 0.375rem;
		min-width: 0;
		color: var(--color-ink);
		font-size: 0.75rem;
		font-weight: 500;
	}

	.status :global(svg) {
		animation: turning 0.9s linear infinite;
	}

	@keyframes turning {
		to {
			rotate: 1turn;
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.status :global(svg) {
			animation: none;
		}
	}

	.wrong {
		padding: 0.5rem 0.5rem 0.125rem;
		color: var(--color-problem);
		font-size: 0.875rem;
		line-height: 1.4;
		text-wrap: pretty;
		overflow-wrap: anywhere;
	}
</style>
