<script lang="ts">
	import { ChatTabs, Input, Modal, Presence, ThreadMenu, type Tabbed } from '@botzcore/ui';
	import { appearance } from '@botzcore/ui/look';
	import Check from '@lucide/svelte/icons/check';
	import PanelRight from '@lucide/svelte/icons/panel-right';
	import BotFace from '#lib/components/BotFace.svelte';
	import Chat from '#lib/components/Chat.svelte';
	import FirstBot from '#lib/components/FirstBot.svelte';
	import Link from '#lib/components/Link.svelte';
	import Reach from '#lib/components/Reach.svelte';
	import { Actions } from '#lib/actions.svelte.ts';
	import { getGo } from '#lib/go.ts';
	import { getMain } from '#lib/main.svelte.ts';
	import { getReady } from '#lib/ready.svelte.ts';
	import { faceOf, getSeeing, titleOf } from '#lib/seen.svelte.ts';
	import LookSection from '../botzcore/bots/LookSection.svelte';
	import RulesSection from '../botzcore/bots/RulesSection.svelte';

	// Inicio abre de primeras la conversación con el bot principal, el que está a cargo de las ventas (main.svelte.ts):
	// lo dicho y la caja de escribir, y nada más. Se sigue su última conversación propia (no las que un plugin trae de un
	// canal, que se atienden en Conversaciones); sin ninguna, solo un saludo y la caja, y la conversación empieza con lo
	// primero que se le escribe. Sin ningún bot, se crea el primero; y recién creado, antes de nada, se ofrece
	// personalizarlo. Nada aquí es de muestra.
	// `beside`: al lado de la página de un plugin, en una columna estrecha, y no a página entera.
	let { beside = false }: { beside?: boolean } = $props();
	const go = getGo();
	const seeing = getSeeing();
	const ready = getReady();
	const main = getMain();
	const actions = new Actions(go);

	const bot = $derived(main.of(seeing.seen.bots));

	// El recién creado aquí, hasta que se deja de personalizar: se recuerda en este navegador, por si se recarga.
	const greeted = 'vendebot-plus-welcome';
	let welcoming = $state(localStorage.getItem(greeted) ?? undefined);
	let editing = $state<'look' | 'rules'>();
	let done = $state<Record<string, boolean>>({});
	function created(id: string) {
		welcoming = id;
		localStorage.setItem(greeted, id);
		// El primero queda a cargo de las ventas.
		void main.set(id).catch(() => undefined);
	}
	function begin() {
		welcoming = undefined;
		localStorage.removeItem(greeted);
	}
	const choices = $derived([
		{ id: 'look', label: 'Elegir su aspecto', act: () => ((editing = 'look'), (done.look = true)) },
		{ id: 'rules', label: 'Decirle qué vende y cómo atiende', act: () => ((editing = 'rules'), (done.rules = true)) },
		{ id: 'talk', label: done.look || done.rules ? 'Listo, empezar a conversar' : 'Ahora no, empezar a conversar', act: begin }
	]);
	const talks = $derived(bot ? seeing.talks(bot.id).filter((talk) => !talk.via) : []);

	// La que se empezó aquí, o la última en que se habló. Otro bot, otra conversación.
	let selected = $state<string>();
	/** Si se pidió una nueva: el saludo y la caja, hasta que se escriba. */
	let fresh = $state(false);
	$effect(() => {
		void bot?.id;
		selected = undefined;
		fresh = false;
	});
	const open = $derived(fresh ? undefined : (talks.find((talk) => talk.session === selected) ?? talks[0]));

	// Con el otro botón sobre la conversación, el menú de botzcore (ThreadMenu): leerla a todo el ancho que deja la
	// página, o en su medida cómoda. Es el mismo ajuste que en botzcore, y se recuerda igual.
	let whole = $state(appearance.valueOf('measure') === appearance.measures.whole);
	$effect(() => {
		const read = () => (whole = appearance.valueOf('measure') === appearance.measures.whole);
		addEventListener(appearance.changed, read);
		return () => removeEventListener(appearance.changed, read);
	});

	// Sus conversaciones, como pestañas. Terminar una la deja en la papelera de botzcore treinta días.
	const face = $derived(faceOf(bot ?? { id: '', look: null }));
	const tabs = $derived<Tabbed[]>(talks.map((talk) => ({ id: talk.session, title: titleOf(talk) })));
	let trouble = $state('');
	async function finish(session: string) {
		if (!bot) return;
		trouble = '';
		try {
			await go.talks.end(bot.id, session);
			if (selected === session) selected = undefined;
		} catch (wrong) {
			trouble = wrong instanceof Error ? wrong.message : 'No se pudo terminar la conversación.';
		}
	}

	const hour = new Date().getHours();
	const greeting = hour < 5 || hour >= 19 ? 'Buenas noches' : hour < 12 ? 'Buenos días' : 'Buenas tardes';

	// La primera vez, lo escrito empieza la conversación y se le dice.
	const presence = new Presence();
	$effect(() => presence.attend());
	let text = $state('');
	let sending = $state(false);
	let problem = $state('');
	async function first() {
		const said = text.trim();
		if (!said || sending || !bot) return;
		sending = true;
		problem = '';
		try {
			const session = await go.talks.begin(bot.id);
			selected = session;
			fresh = false;
			text = '';
			await go.talks.say(bot.id, session, said);
		} catch (wrong) {
			if (!selected) text = said;
			problem = wrong instanceof Error ? wrong.message : 'No se pudo enviar.';
		}
		sending = false;
	}
</script>

{#if seeing.seen.standing !== 'open'}
	<div class="mx-auto max-w-3xl p-4 md:p-6"><Reach standing={seeing.seen.standing} /></div>
{:else if !main.known}
	<!-- Hasta saber cuál es el principal, nada: es un momento. -->
{:else if !bot}
	<FirstBot oncreated={created} />
{:else}
	<div class="home" class:whole class:beside>
		<!-- Sobre la conversación, sus conversaciones en pestañas, como en botzcore (ChatTabs de @botzcore/ui): pasar de una a otra, empezar una y terminar la que sobra. -->
		{#snippet tabbed()}
			<header class="top">
				<ChatTabs
					{tabs}
					current={open?.session}
					label="Conversaciones de {bot.name}"
					look={face.avatar}
					seed={face.seed}
					island
					shaded
					{trouble}
					onpick={(session) => {
						selected = session;
						fresh = false;
						trouble = '';
					}}
					onfresh={() => {
						fresh = true;
						trouble = '';
					}}
					onremove={finish}
				>
					{#snippet beside()}
						{#if open}<Link to={`bots/${bot.id}/c/${open.session}`} class="icon-btn" aria-label="Abrir en Bots, con sus detalles" title="Abrir en Bots"><PanelRight class="size-4" /></Link>{/if}
					{/snippet}
				</ChatTabs>
			</header>
		{/snippet}
		{#if open}
			{@render tabbed()}
			<div class="talk min-h-0 flex-1">
				<ThreadMenu>{#key open.session}<Chat talk={open} {bot} />{/key}</ThreadMenu>
			</div>
		{:else if welcoming === bot.id}
			<!-- Recién creado: antes de conversar, qué personalizar de él. Cada cosa se hace en lo de siempre, y se guarda de verdad. -->
			<div class="welcome">
				<div class="flex items-end gap-3">
					<BotFace {bot} size={36} />
					<p class="bubble wrap-anywhere">Hola, soy {bot.name}. Ya puedo atender, pero vendo mejor si me cuentas de tu negocio.</p>
				</div>
				<div class="bubble asked">
					<p class="font-semibold">¿Qué quieres ajustar primero?</p>
					<ul class="flex flex-col">
						{#each choices as choice, nth (choice.id)}
							<li>
								<button class="choice" onclick={choice.act}>
									<span class="letter">{#if done[choice.id]}<Check class="size-3.5" strokeWidth={3} />{:else}{'ABC'[nth]}{/if}</span>
									<span>{choice.label}</span>
								</button>
							</li>
						{/each}
					</ul>
				</div>
			</div>
			<Modal open={editing !== undefined} title={editing === 'look' ? `El aspecto de ${bot.name}` : `Cómo vende ${bot.name}`} width="44rem" onclose={() => (editing = undefined)}>
				{#if editing === 'look'}
					<LookSection {bot} onkeep={actions.look} />
				{:else if editing === 'rules'}
					<RulesSection {bot} onkeep={actions.rule} />
				{/if}
			</Modal>
		{:else}
			{#if talks.length}{@render tabbed()}{/if}
			<div class="hero">
				<BotFace {bot} size={64} />
				<h2 class="text-2xl font-semibold tracking-tight">{greeting}</h2>
				<p class="text-muted wrap-anywhere">Escríbele a {bot.name} como lo haría un cliente, para ver cómo vende.</p>
				<form
					class="mt-4 w-full"
					onsubmit={(event) => {
						event.preventDefault();
						void first();
					}}
				>
					<Input {presence} bind:text busy={sending} onsend={() => void first()} placeholder="Escríbele a {bot.name}…" />
				</form>
				{#if problem}<p class="text-sm text-problem" role="alert">{problem}</p>{/if}
				{#if ready.answers === false}
					<p class="text-xs text-muted">Aún no hay con qué responder. <Link to="ajustes/proveedores" class="underline">Conecta una cuenta</Link></p>
				{/if}
			</div>
		{/if}
	</div>
{/if}

<style>
	/* Una columna, centrada y no más ancha de lo que se lee bien: la conversación, o el saludo con la caja. */
	.home {
		display: flex;
		flex-direction: column;
		width: 100%;
		max-width: 50rem;
		height: 100%;
		min-height: 0;
		margin-inline: auto;
	}

	.top {
		padding: 0.5rem 0.75rem 0;
	}

	/*
	 * Lo dicho, aquí, más limpio que en el espacio del bot: lo de la persona en un globo lleno, a su lado; lo del bot en
	 * otro apenas dibujado, al suyo, no más ancho de lo que se lee bien; y nada entre ellos más que aire. Las piezas son
	 * las mismas (Chat, y Thread de botzcore): solo se visten distinto dentro de Inicio.
	 */
	.talk :global(.thread .list),
	.talk :global(.thread .turn) {
		gap: 1.25rem;
	}

	/* Sin la línea que parte una respuesta de la siguiente. */
	.talk :global(.thread .person::before) {
		background: none;
		animation: none;
	}

	.talk :global(.thread .person) {
		margin-block: 0.25rem;
	}

	.talk :global(.thread .person:not(.held) .said),
	.talk :global(.thread .sent .said) {
		max-width: min(100%, 34rem);
		--ground: var(--color-accent);
		background-color: var(--ground);
		box-shadow: none;
		color: var(--color-card);
		border-radius: calc(var(--radius) * 1.25);
	}

	.talk :global(.thread .bot > .answer),
	.talk :global(.thread .bot > .reply) {
		flex: 0 1 auto;
		max-width: min(100%, 40rem);
		padding: 0.75rem 0.875rem;
		border-radius: calc(var(--radius) * 1.25);
		background-color: color-mix(in oklab, var(--color-card) 55%, transparent);
		box-shadow: inset 0 0 0 1px var(--color-line);
	}

	/* Bajo la caja, solo con qué responde: quién responde ya se ve arriba. */
	.talk :global(.under > .text-muted) {
		visibility: hidden;
	}

	/* Con sitio a los lados, la hora y lo que se puede hacer con cada cosa dicha van fuera, al lado, y no bajo ella. */
	@media (width >= 64rem) {
		.home:not(.beside) .talk :global(.chat > .said) {
			--thread-side: 3.25rem;
		}

		.home:not(.beside) .talk :global(.chat > footer),
		.home:not(.beside) .top {
			padding-inline: 3.25rem;
		}
	}

	.welcome {
		display: flex;
		flex: 1;
		flex-direction: column;
		justify-content: center;
		gap: 0.75rem;
		width: 100%;
		max-width: 36rem;
		margin-inline: auto;
		padding: 1.5rem 0.75rem 12vh;
	}

	.bubble {
		padding: 0.75rem 1rem;
		border-radius: calc(var(--radius) * 1.25);
		background-color: color-mix(in oklab, var(--color-card) 55%, transparent);
		box-shadow: inset 0 0 0 1px var(--color-line);
		line-height: 1.6;
		text-wrap: pretty;
	}

	.asked {
		display: flex;
		flex-direction: column;
		gap: 0.5rem;
		margin-left: 3rem;
		padding: 1.125rem 0.75rem 0.75rem;
	}

	.asked > p {
		padding-inline: 0.5rem;
	}

	.choice {
		display: flex;
		align-items: center;
		gap: 0.75rem;
		width: 100%;
		min-height: 2.75rem;
		padding: 0.375rem 0.5rem;
		border-radius: var(--round-md);
		text-align: left;
		cursor: pointer;
		transition: background-color 180ms var(--ease-fluid);
	}

	.choice:hover {
		background-color: color-mix(in oklab, var(--color-ink) 5%, transparent);
	}

	.choice:focus-visible {
		outline: 2px solid var(--color-ink);
		outline-offset: -2px;
	}

	.letter {
		display: grid;
		place-items: center;
		width: 1.625rem;
		height: 1.625rem;
		flex: none;
		border-radius: var(--round-sm);
		box-shadow: inset 0 0 0 1px var(--color-line-strong);
		color: var(--color-muted);
		font-size: 0.75rem;
		font-weight: 600;
	}

	@media (width < 40rem) {
		.asked {
			margin-left: 0;
		}
	}

	.home.whole,
	.home.beside {
		max-width: none;
	}

	.talk :global(.thread-menu) {
		height: 100%;
	}

	.hero {
		display: flex;
		flex: 1;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 0.5rem;
		padding: 1.5rem 0.75rem 12vh;
		text-align: center;
	}
</style>
