<script lang="ts">
	import ArrowRight from '@lucide/svelte/icons/arrow-right';
	import Check from '@lucide/svelte/icons/check';
	import Link from '#lib/components/Link.svelte';
	import BotFace from '#lib/components/BotFace.svelte';
	import PageHeader from '#lib/components/PageHeader.svelte';
	import Reach from '#lib/components/Reach.svelte';
	import { modelOf } from '#lib/models.svelte.ts';
	import { getPlacing } from '#lib/places.svelte.ts';
	import { getPlugging } from '#lib/plugged.svelte.ts';
	import { getReady } from '#lib/ready.svelte.ts';
	import { getSeeing, lastAt, when } from '#lib/seen.svelte.ts';

	// Cómo va el negocio en que se está, con lo que hay de verdad: lo que falta para que un bot venda, cuánto se ha
	// hablado hoy, las últimas conversaciones y los bots. Nada aquí es de muestra.
	const seeing = getSeeing();
	const placing = getPlacing();
	const plugging = getPlugging();
	const ready = getReady();

	const bots = $derived(seeing.seen.bots);
	const talks = $derived(seeing.seen.talks);
	const botOf = (id: string) => seeing.bot(id);

	// Lo de hoy, contado de lo dicho.
	const today = new Date().setHours(0, 0, 0, 0);
	const said = $derived(talks.flatMap((talk) => talk.spoken).filter((one) => one.at >= today));
	const figures = $derived([
		{ label: 'Bots', value: bots.length },
		{ label: 'Conversaciones', value: talks.length },
		{ label: 'Mensajes hoy', value: said.filter((one) => one.by === 'person').length },
		{ label: 'Respuestas hoy', value: said.filter((one) => one.by === 'bot').length }
	]);

	// Lo que hace falta para que un bot venda, en orden: cada paso, con dónde se hace.
	const own = (rules: string) => rules.split('\n').some((line) => line.trim() && !line.startsWith('['));
	const first = $derived(bots[0]);
	const steps = $derived.by(() => {
		const all = [
			{ label: 'Conecta una cuenta de Claude', to: 'ajustes/proveedores', done: ready.answers === true },
			{ label: 'Crea tu primer bot', to: 'bots', done: bots.length > 0 },
			{ label: 'Dile cómo vende', to: first ? `bots/${first.id}/ajustes` : 'bots', done: bots.some((bot) => own(bot.rules)) }
		];
		if (plugging.paged('catalogo')) all.push({ label: 'Añade tus productos', to: 'catalogo', done: bots.some((bot) => bot.rules.includes('[Catálogo] Producto')) });
		all.push({ label: 'Pruébalo: escríbele como un cliente', to: first ? `bots/${first.id}` : 'bots', done: talks.some((talk) => talk.spoken.some((one) => one.by === 'bot')) });
		return all;
	});
	const pending = $derived(steps.filter((step) => !step.done).length);
	const next = $derived(steps.find((step) => !step.done));

	const recent = $derived(talks.filter((talk) => talk.spoken.length).slice(0, 5));
</script>

<div class="mx-auto flex max-w-5xl flex-col gap-5 p-4 md:p-6">
	<PageHeader title={placing.home ? 'Inicio' : placing.name} />

	{#if seeing.seen.standing !== 'open'}
		<Reach standing={seeing.seen.standing} />
	{:else}
		<!-- Lo que falta para vender, mientras falte algo. -->
		{#if pending && ready.answers !== undefined}
			<section class="card flex flex-col gap-1 p-4">
				<div class="mb-1 flex items-baseline justify-between">
					<h3 class="font-semibold">Para empezar a vender</h3>
					<span class="text-xs text-muted tabular-nums">{steps.length - pending} de {steps.length}</span>
				</div>
				<ol class="flex flex-col">
					{#each steps as step (step.label)}
						<li>
							<Link to={step.to} class={['flex min-h-[44px] items-center gap-2 rounded-[var(--round-md)] px-2 py-1.5 transition-colors hover:bg-[color-mix(in_oklab,var(--color-ink)_4%,transparent)] lg:min-h-0 lg:gap-3', step.done && 'text-muted']}>
								<span class={['grid size-5 shrink-0 place-items-center rounded-full', step.done ? 'bg-accent text-card' : 'shadow-[inset_0_0_0_1.5px_var(--color-line-strong)]']}>
									{#if step.done}<Check class="size-3.5" strokeWidth={3} />{/if}
								</span>
								<span class={['flex-1', step.done && 'line-through decoration-[var(--color-line-strong)]']}>{step.label}</span>
								{#if step === next}<span class="btn btn-primary h-7 shrink-0">Hacerlo <ArrowRight class="size-3.5" /></span>{/if}
							</Link>
						</li>
					{/each}
				</ol>
			</section>
		{/if}

		<!-- Lo de hoy, en cifras. -->
		<dl class="card grid grid-cols-2 sm:grid-cols-4">
			{#each figures as figure (figure.label)}
				<div class="flex flex-col gap-0.5 border-line px-4 py-3 even:border-l nth-[n+3]:border-t sm:not-first:border-l sm:nth-[n+3]:border-t-0">
					<dt class="text-xs text-muted">{figure.label}</dt>
					<dd class="text-xl font-semibold tracking-tight tabular-nums">{figure.value.toLocaleString('es-CO')}</dd>
				</div>
			{/each}
		</dl>

		<div class="grid grid-cols-1 gap-5 lg:grid-cols-2">
			<section class="card flex min-w-0 flex-col">
				<header class="flex flex-wrap items-center justify-between gap-x-2 px-4 pt-3 pb-2">
					<h3 class="font-semibold">Conversaciones recientes</h3>
					<Link to="conversaciones" class="text-xs text-muted hover:text-ink">Ver todas</Link>
				</header>
				<ul class="flex flex-col pb-1">
					{#each recent as talk (talk.bot + talk.session)}
						{@const bot = botOf(talk.bot)}
						{@const last = talk.spoken.at(-1)!}
						<li>
							<Link to={`bots/${talk.bot}/c/${talk.session}`} class="flex items-center gap-3 px-4 py-2 transition-colors hover:bg-[color-mix(in_oklab,var(--color-ink)_3%,transparent)]">
								{#if bot}<BotFace {bot} size={30} mood={talk.replying !== undefined ? 'talking' : 'idle'} />{/if}
								<span class="min-w-0 flex-1">
									<span class="flex justify-between gap-2">
										<span class="truncate font-medium">{bot?.name ?? 'Bot'}</span>
										<span class="shrink-0 text-xs text-muted">{when(lastAt(talk))}</span>
									</span>
									<span class="block truncate text-muted">{last.by === 'person' ? 'Tú: ' : ''}{last.text}</span>
								</span>
							</Link>
						</li>
					{:else}
						<li class="px-4 py-6 text-center text-muted">Aún no se ha hablado con ningún bot.</li>
					{/each}
				</ul>
			</section>

			<section class="card flex min-w-0 flex-col">
				<header class="flex flex-wrap items-center justify-between gap-x-2 px-4 pt-3 pb-2">
					<h3 class="font-semibold">Tus bots</h3>
					<Link to="bots" class="text-xs text-muted hover:text-ink">Ver todos</Link>
				</header>
				<ul class="flex flex-col pb-1">
					{#each bots as bot (bot.id)}
						{@const theirs = seeing.talks(bot.id)}
						<li>
							<Link to={`bots/${bot.id}`} class="flex items-center gap-3 px-4 py-2 transition-colors hover:bg-[color-mix(in_oklab,var(--color-ink)_3%,transparent)]">
								<BotFace {bot} size={30} mood={theirs.some((talk) => talk.replying !== undefined) ? 'talking' : 'idle'} />
								<span class="min-w-0 flex-1">
									<span class="block truncate font-medium">{bot.name}</span>
									<span class="block truncate text-xs text-muted">{modelOf(bot.model).name} · {theirs.length} {theirs.length === 1 ? 'conversación' : 'conversaciones'}</span>
								</span>
								{#if theirs[0]}<span class="shrink-0 text-xs text-muted">{when(lastAt(theirs[0]))}</span>{/if}
							</Link>
						</li>
					{:else}
						<li class="px-4 py-6 text-center text-muted">Aún no tienes bots.</li>
					{/each}
				</ul>
			</section>
		</div>
	{/if}
</div>
