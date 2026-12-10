<script lang="ts">
	import { tick } from 'svelte';
	import { Switch, type Mood } from '@botzcore/ui';
	import Check from '@lucide/svelte/icons/check';
	import LoaderCircle from '@lucide/svelte/icons/loader-circle';
	import { getGo } from '#lib/go.ts';
	import Link from '#lib/components/Link.svelte';
	import { efforts, getModels, known, ofCodex, usual } from '#lib/models.svelte.ts';
	import { getReady } from '#lib/ready.svelte.ts';
	import { harnessName } from '../../botzcore/providers/provided.ts';
	import type { Body, Bot, Effort } from '../../kit.ts';

	// Con qué responde un bot y cuánto piensa. Todo se lee igual, de izquierda a derecha, de lo más rápido a lo más a
	// fondo: el medidor, los modelos y el esfuerzo. La cara del panel actúa lo que se mira o se elige, el indicador de
	// cada control salta con el resorte de botzcore, y lo elegido se ve al instante y se guarda en botzcore (si no se
	// guarda, vuelve). La memoria larga (1M) de un modelo es un interruptor, no otro modelo.
	//
	// Antes que eso, con qué responde: uno de los cuerpos de su máquina (Claude Code o Codex, con una cuenta u otra),
	// donde hay más de uno. Codex responde con su propio modelo: de él solo se elige cuánto piensa.
	type Props = {
		bot: Bot;
		/** Lo que la cara del panel actúa ahora: nada, y vuelve a lo suyo. */
		onmood: (mood: Mood | undefined) => void;
	};
	let { bot, onmood }: Props = $props();
	const go = getGo();
	const models = getModels();
	const ready = getReady();

	// Los cuerpos de la máquina donde responde, y con cuál lo hace este bot: el que eligió, o el primero que haya.
	const bodies = $derived(ready.bodies ?? []);
	let body = $state<string>();
	$effect(() => {
		if (body === bot.body) body = undefined;
	});
	const answering = $derived(bodies.find((one) => one.id === (body ?? bot.body)) ?? bodies[0]);
	const codex = $derived(answering?.harness === 'codex');
	$effect(() => models.ask(answering?.id));
	// Los modelos de Codex, donde responde con él: los que su programa dice tener.
	const codexModels = $derived(codex ? models.codex(answering?.id) : []);
	// Cómo se llama cada uno aquí: por su programa, donde eso los distingue; si no, por el nombre que se le puso.
	const apart = $derived(new Set(bodies.map((one) => one.harness)).size === bodies.length);
	const called = (one: Body) => (apart ? harnessName[one.harness] : one.name);
	const signedIn = (one: Body) => one.version !== null && ['subscription', 'api', 'other'].includes(one.signed);

	// Lo elegido aquí, antes de que botzcore lo diga: se ve ya, y vuelve si no se guarda.
	let model = $state<string>();
	let effort = $state<Effort>();
	const chosenModel = $derived(model ?? bot.model);
	const chosenEffort = $derived(effort ?? (bot.effort as Effort));
	$effect(() => {
		if (model === bot.model) model = undefined;
		if (effort === bot.effort) effort = undefined;
	});

	/** El tipo de un modelo (`sonnet`, de `sonnet[1m]`), y si es el de memoria larga. */
	const kindOf = (alias: string) => alias.replace(/\[.*\]$/, '');
	const isLong = (alias: string) => /\[1m\]$/.test(alias);

	// Los tipos que hay, del más rápido al más capaz, cada uno con lo que es y si tiene memoria larga.
	const kinds = $derived.by(() => {
		const offered = new Set(models.of(answering?.id).filter((m) => !models.hidden.includes(m.alias) || m.alias === bot.model).map((m) => m.alias));
		offered.add(bot.model);
		const listed = [...known]
			.reverse()
			.filter((k) => offered.has(k.alias) || offered.has(`${k.alias}[1m]`))
			.map((k) => ({ alias: k.alias, name: k.name, summary: k.summary, base: offered.has(k.alias), long: offered.has(`${k.alias}[1m]`) }));
		// Uno que botzcore no conoce, tal como se llama.
		if (!known.some((k) => k.alias === kindOf(bot.model))) listed.push({ alias: bot.model, name: bot.model, summary: '', base: true, long: false });
		return listed;
	});
	const kind = $derived(kinds.find((k) => k.alias === kindOf(chosenModel)));

	/** Cuánto puede cada tipo, de 0 (el más rápido) a 1 (el más capaz). */
	const capable: Record<string, number> = { haiku: 0, sonnet: 0.45, opus: 0.75, fable: 1 };
	const thoughtful = (id: string) => Math.max(0, efforts.findIndex((one) => one.id === id)) / (efforts.length - 1);
	/** Dónde queda entre rápido (0) y a fondo (1): un poco más con memoria larga. */
	const depth = (alias: string, level: string) => (codex ? thoughtful(level) : Math.min(1, 0.62 * ((capable[kindOf(alias)] ?? 0.5) + (isLong(alias) ? 0.05 : 0)) + 0.38 * thoughtful(level)));
	const moodAt = (at: number): Mood => (at < 0.34 ? 'blazing' : at < 0.67 ? 'thinking' : 'straining');
	const wordAt = (at: number) => (at < 0.34 ? 'Rápido' : at < 0.67 ? 'Equilibrado' : 'A fondo');

	const now = $derived(depth(chosenModel, chosenEffort));
	// Lo que se está mirando, con el puntero o el teclado: adónde quedaría.
	let looking = $state<number>();
	function look(alias = chosenModel, level: string = chosenEffort) {
		looking = depth(alias, level);
		onmood(moodAt(looking));
	}
	function away() {
		looking = undefined;
		onmood(undefined);
	}

	// Qué se guardó, para su ✓; y qué no, para su sacudón.
	let saved = $state<'body' | 'model' | 'effort'>();
	let shaken = $state<'body' | 'model' | 'effort'>();
	let problem = $state('');
	let settling: ReturnType<typeof setTimeout> | undefined;

	async function keep(part: 'body' | 'model' | 'effort', doing: () => Promise<void>, undo: () => void) {
		problem = '';
		clearTimeout(settling);
		try {
			await doing();
			saved = part;
			onmood('happy');
			settling = setTimeout(() => {
				saved = undefined;
				onmood(looking === undefined ? undefined : moodAt(looking));
			}, 1400);
		} catch (wrong) {
			undo();
			problem = wrong instanceof Error ? wrong.message : 'botzcore no lo guardó.';
			shaken = undefined;
			await tick();
			shaken = part;
			onmood('sad');
			settling = setTimeout(() => onmood(undefined), 1400);
		}
	}

	function pickBody(one: Body) {
		if (one.id === answering?.id) return;
		const was = body;
		body = one.id;
		void keep(
			'body',
			async () => {
				await go.bots.body(bot.id, one.id);
				// Un modelo de Codex no es de Claude Code: al volver a él, toma el suyo de siempre.
				if (one.harness === 'claude' && ofCodex(bot.model)) await go.bots.model(bot.id, usual);
			},
			() => (body = was)
		);
	}

	function pickModel(alias: string) {
		if (alias === chosenModel) return;
		const was = model;
		model = alias;
		void keep('model', () => go.bots.model(bot.id, alias), () => (model = was));
	}
	/** Un tipo, con la memoria que tenga ahora donde ese tipo la tiene. */
	function pickKind(k: (typeof kinds)[number]) {
		const long = isLong(chosenModel) ? k.long : !k.base;
		pickModel(long ? `${k.alias}[1m]` : k.alias);
	}
	function pickEffort(id: Effort) {
		if (id === chosenEffort) return;
		const was = effort;
		effort = id;
		void keep('effort', () => go.bots.effort(bot.id, id), () => (effort = was));
	}

	// El indicador de cada control, sobre la opción elegida: se mide, y el resorte hace el resto (CSS).
	let bodyList = $state<HTMLElement>();
	let bodyThumb = $state({ x: 0, w: 0 });
	let kindList = $state<HTMLElement>();
	let effortList = $state<HTMLElement>();
	let kindThumb = $state({ x: 0, w: 0 });
	let effortThumb = $state({ x: 0, w: 0 });
	const thumbOf = (list: HTMLElement | undefined) => {
		const on = list?.querySelector<HTMLElement>('[aria-checked="true"]');
		return on ? { x: on.offsetLeft, w: on.offsetWidth } : { x: 0, w: 0 };
	};
	function measure() {
		bodyThumb = thumbOf(bodyList);
		kindThumb = thumbOf(kindList);
		effortThumb = thumbOf(effortList);
	}
	$effect(() => {
		void chosenModel;
		void chosenEffort;
		void kinds.length;
		void answering?.id;
		void bodies.length;
		void tick().then(measure);
	});
	// También cuando el control cambia de tamaño, o se muestra (las pestañas lo ocultan).
	$effect(() => {
		const lists = [bodyList, kindList, effortList].filter((one): one is HTMLElement => !!one);
		if (!lists.length) return;
		const watching = new ResizeObserver(measure);
		for (const list of lists) watching.observe(list);
		return () => watching.disconnect();
	});

	/** Con las flechas, como un grupo de opciones: se mueve y se elige. */
	function arrows<T>(event: KeyboardEvent, list: readonly T[], at: number, pick: (one: T) => void) {
		const step = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0;
		if (!step) return;
		event.preventDefault();
		pick(list[(at + step + list.length) % list.length]);
		const group = event.currentTarget as HTMLElement;
		void tick().then(() => group.querySelector<HTMLElement>('[aria-checked="true"]')?.focus());
	}
</script>

{#snippet head(title: string, part: 'body' | 'model' | 'effort')}
	<div class="head">
		<h4>{title}</h4>
		{#if saved === part}<span class="saved"><Check class="size-3.5" /> Guardado</span>{/if}
	</div>
{/snippet}

<div class="tuning">
	<!-- Dónde queda: una palabra, y un riel de rápido a fondo. Mirando una opción, adónde quedaría. -->
	<div class="meter" aria-live="polite">
		<div class="track" aria-hidden="true">
			<span class="fill" style:--at={now}></span>
			{#if looking !== undefined && Math.abs(looking - now) > 0.01}<span class="ghost" style:--at={now}></span>{/if}
			<span class="mark" style:--at={looking ?? now}></span>
		</div>
		<span class="word">{wordAt(looking ?? now)}</span>
	</div>

	{#if bodies.length > 1}
		<section>
			{@render head('Responde con', 'body')}
			<!-- svelte-ignore a11y_interactive_supports_focus -->
			<div
				bind:this={bodyList}
				class={['segments', shaken === 'body' && 'shake']}
				style:--n={bodies.length}
				role="radiogroup"
				aria-label="Con qué responde"
				onkeydown={(event) => arrows(event, bodies, bodies.indexOf(answering!), pickBody)}
			>
				<span class="thumb" style:--x="{bodyThumb.x}px" style:--w="{bodyThumb.w}px" aria-hidden="true"></span>
				{#each bodies as one (one.id)}
					{@const on = one === answering}
					<button type="button" role="radio" aria-checked={on} tabindex={on ? 0 : -1} class={['segment', on && 'on']} title="{one.name} · {harnessName[one.harness]}" onclick={() => pickBody(one)}>{called(one)}</button>
				{/each}
			</div>
			{#if answering && !signedIn(answering)}
				<p class="aside">Sin sesión iniciada. <Link to="ajustes/proveedores" class="underline">Iniciarla</Link></p>
			{/if}
		</section>
	{/if}

	{#if codex}
		{#if !models.told(answering?.id)}
			<section>
				{@render head('Modelo', 'model')}
				<p class="pick asking" role="status"><LoaderCircle class="size-3.5 shrink-0" /> Preguntando a Codex por sus modelos…</p>
			</section>
		{:else if codexModels.length}
			<section>
				{@render head('Modelo', 'model')}
				<!-- Muchos y de nombre largo: una lista que se despliega, y no casillas. «El habitual» es el que Codex tenga puesto. -->
				<select class={['pick', shaken === 'model' && 'shake']} aria-label="Modelo de Codex" value={ofCodex(chosenModel) ? chosenModel : ''} onchange={(event) => pickModel(event.currentTarget.value || usual)}>
					<option value="">El habitual de Codex</option>
					{#each codexModels as one (one.alias)}<option value={one.alias}>{one.name}</option>{/each}
					{#if ofCodex(chosenModel) && !codexModels.some((one) => one.alias === chosenModel)}<option value={chosenModel}>{chosenModel}</option>{/if}
				</select>
			</section>
		{:else}
			<p class="aside">Codex responde con su propio modelo.</p>
		{/if}
	{:else}
	<section>
		{@render head('Modelo', 'model')}
		<!-- svelte-ignore a11y_interactive_supports_focus -->
		<div
			bind:this={kindList}
			class={['segments', shaken === 'model' && 'shake']}
			style:--n={kinds.length}
			role="radiogroup"
			aria-label="Modelo, del más rápido al más capaz"
			onkeydown={(event) => arrows(event, kinds, kinds.indexOf(kind!), pickKind)}
			onmouseleave={away}
			onfocusout={away}
		>
			<span class="thumb" style:--x="{kindThumb.x}px" style:--w="{kindThumb.w}px" aria-hidden="true"></span>
			{#each kinds as k (k.alias)}
				{@const on = k === kind}
				<button
					type="button"
					role="radio"
					aria-checked={on}
					tabindex={on ? 0 : -1}
					class={['segment', on && 'on']}
					title={k.summary}
					onclick={() => pickKind(k)}
					onmouseenter={() => look(isLong(chosenModel) && k.long ? `${k.alias}[1m]` : k.alias)}
					onfocus={() => look(k.alias)}>{k.name}</button
				>
			{/each}
		</div>
		{#if kind?.long && kind.base}
			<!-- La memoria larga del tipo elegido, donde la tiene: recuerda más de la conversación. -->
			<div class="long" title="Recuerda conversaciones mucho más largas (1M tokens)">
				<Switch checked={isLong(chosenModel)} onchange={(on) => pickModel(on ? `${kind.alias}[1m]` : kind.alias)}>Memoria larga</Switch>
			</div>
		{/if}
	</section>
	{/if}

	<section>
		{@render head('Esfuerzo', 'effort')}
		<!-- svelte-ignore a11y_interactive_supports_focus -->
		<div
			bind:this={effortList}
			class={['segments', shaken === 'effort' && 'shake']}
			style:--n={efforts.length}
			role="radiogroup"
			aria-label="Cuánto piensa antes de contestar"
			onkeydown={(event) => arrows(event, efforts, efforts.findIndex((e) => e.id === chosenEffort), (e) => pickEffort(e.id))}
			onmouseleave={away}
			onfocusout={away}
		>
			<span class="thumb" style:--x="{effortThumb.x}px" style:--w="{effortThumb.w}px" aria-hidden="true"></span>
			{#each efforts as e (e.id)}
				{@const on = e.id === chosenEffort}
				<button
					type="button"
					role="radio"
					aria-checked={on}
					tabindex={on ? 0 : -1}
					class={['segment', on && 'on']}
					onclick={() => pickEffort(e.id)}
					onmouseenter={() => look(chosenModel, e.id)}
					onfocus={() => look(chosenModel, e.id)}>{e.name}</button
				>
			{/each}
		</div>
	</section>

	{#if problem}<p class="problem" role="alert">{problem}</p>{/if}
</div>

<style>
	.tuning {
		display: flex;
		flex-direction: column;
		gap: 1rem;
	}

	.head {
		display: flex;
		align-items: center;
		justify-content: space-between;
		min-height: 1.25rem;
		margin-bottom: 0.375rem;
	}

	h4 {
		color: var(--color-muted);
		font-size: 0.75rem;
		font-weight: 500;
	}

	/* Lo guardado se dice un momento, y se va. */
	.saved {
		display: inline-flex;
		align-items: center;
		gap: 0.25rem;
		color: var(--color-good);
		font-size: 0.75rem;
		animation: said 1400ms var(--ease-fluid) both;
	}

	@keyframes said {
		0% {
			opacity: 0;
			translate: 0 0.25rem;
			filter: blur(2px);
		}
		14%,
		78% {
			opacity: 1;
			translate: 0 0;
			filter: blur(0);
		}
		100% {
			opacity: 0;
		}
	}

	/* El medidor: un riel con lo que tiene relleno, una marca que salta con resorte, y su palabra. */
	.meter {
		display: flex;
		align-items: center;
		gap: 0.75rem;
		padding: 0.625rem 0.75rem;
		border-radius: calc(var(--radius) - 0.25rem);
		background: color-mix(in oklab, var(--color-ink) 4%, transparent);
	}

	.track {
		position: relative;
		flex: 1;
		height: 0.375rem;
		margin: 0 0.375rem;
		border-radius: 999px;
		background: color-mix(in oklab, var(--color-ink) 9%, transparent);
	}

	.word {
		flex: none;
		min-width: 5.5rem;
		font-size: 0.8125rem;
		font-weight: 600;
		text-align: right;
	}

	.fill {
		position: absolute;
		inset: 0 auto 0 0;
		width: calc(var(--at) * 100%);
		border-radius: inherit;
		background: color-mix(in oklab, var(--color-good) 55%, transparent);
		transition: width 620ms var(--ease-spring);
	}

	.ghost,
	.mark {
		position: absolute;
		top: 50%;
		left: calc(var(--at) * 100%);
		translate: -50% -50%;
		border-radius: 999px;
	}

	/* Donde está ahora, mientras se mira otra opción: un hueco, sin peso. */
	.ghost {
		width: 0.75rem;
		height: 0.75rem;
		box-shadow: inset 0 0 0 1.5px var(--color-line-strong);
	}

	.mark {
		width: 0.875rem;
		height: 0.875rem;
		background: var(--color-card);
		box-shadow:
			inset 0 0 0 1.5px var(--color-good),
			0 1px 3px rgb(0 0 0 / 0.25);
		transition: left 620ms var(--ease-spring);
	}

	/* Cada control: opciones en fila, de la más rápida a la más a fondo, y un indicador que salta con resorte. */
	.segments {
		position: relative;
		isolation: isolate;
		display: grid;
		grid-template-columns: repeat(var(--n), minmax(0, 1fr));
		padding: 0.1875rem;
		border-radius: calc(var(--radius) - 0.25rem);
		box-shadow: inset 0 0 0 1px var(--color-line);
	}

	.thumb {
		position: absolute;
		top: 0.1875rem;
		bottom: 0.1875rem;
		left: 0;
		z-index: -1;
		width: var(--w);
		translate: var(--x) 0;
		border-radius: calc(var(--radius) - 0.5rem);
		background: var(--color-card);
		box-shadow:
			inset 0 0 0 1px var(--color-line-strong),
			0 1px 2px rgb(0 0 0 / 0.12),
			0 4px 10px -6px rgb(0 0 0 / 0.35);
		transition:
			translate 560ms var(--ease-spring),
			width 320ms var(--ease-fluid);
	}

	.segment {
		min-width: 0;
		padding: 0.375rem 0.125rem;
		overflow: hidden;
		border-radius: calc(var(--radius) - 0.5rem);
		color: var(--color-muted);
		font-size: 0.8125rem;
		text-align: center;
		text-overflow: ellipsis;
		white-space: nowrap;
		cursor: pointer;
		outline-offset: -2px;
		transition: color 180ms var(--ease-fluid);
	}

	.segment:hover,
	.on {
		color: var(--color-ink);
	}

	.on {
		font-weight: 500;
	}

	.segment:focus-visible {
		outline: 2px solid var(--color-ink);
	}

	.long {
		margin-top: 0.5rem;
		font-size: 0.8125rem;
	}

	/* Donde se elige entre muchos: como las casillas, pero desplegable. */
	.pick {
		width: 100%;
		height: 2.25rem;
		padding-inline: 0.75rem;
		border-radius: var(--round-md);
		background-color: color-mix(in oklab, var(--color-ink) 4%, transparent);
		box-shadow: inset 0 0 0 1px var(--color-line);
		color: var(--color-ink);
		font-size: 0.875rem;
		font-weight: 500;
		cursor: pointer;
		transition: box-shadow 180ms var(--ease-fluid);
	}

	/* Mientras se le pregunta a su programa qué modelos tiene. */
	.pick.asking {
		display: flex;
		align-items: center;
		gap: 0.5rem;
		color: var(--color-muted);
		font-weight: 400;
		cursor: progress;
	}

	.pick.asking :global(svg) {
		animation: turning 0.9s linear infinite;
	}

	@keyframes turning {
		to {
			rotate: 1turn;
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.pick.asking :global(svg) {
			animation: none;
		}
	}

	.pick:hover,
	.pick:focus-visible {
		outline: none;
		box-shadow: inset 0 0 0 1px var(--color-line-strong);
	}

	/* Lo que se dice de paso bajo un control: pequeño y tenue. */
	.aside {
		margin-top: 0.375rem;
		color: var(--color-muted);
		font-size: 0.8125rem;
	}

	/* Un nombre largo (el de un cuerpo) se corta en su casilla, y no la ensancha. */
	.segment {
		min-width: 0;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	/* Lo que botzcore no guardó vuelve con un sacudón: que se vea que no quedó. */
	.shake {
		animation: shake 420ms var(--ease-fluid);
	}

	@keyframes shake {
		20% {
			translate: -4px 0;
		}
		40% {
			translate: 4px 0;
		}
		60% {
			translate: -2px 0;
		}
		80% {
			translate: 2px 0;
		}
	}

	.problem {
		color: var(--color-problem);
		font-size: 0.8125rem;
	}

	@media (prefers-reduced-motion: reduce) {
		.thumb,
		.fill,
		.mark {
			transition-duration: 1ms;
		}

		.shake,
		.saved {
			animation: none;
		}
	}
</style>
